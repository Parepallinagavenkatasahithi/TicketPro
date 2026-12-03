import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KBPage } from './KBPage';
import { apiFetch } from '../../services/api';

let currentPermissions = ['kb.view', 'kb.manage'];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

const sampleArticle = {
  id: 1,
  title: 'VPN Troubleshooting Guide',
  slug: 'vpn-troubleshooting-guide',
  category_name: 'Network',
  content: 'Restart the VPN client and check MFA prompt.',
  author_id: 2,
  author_name: 'Support Team',
  status: 'PUBLISHED',
  view_count: 15,
  helpful_count: 3,
  unhelpful_count: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('KBPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['kb.view', 'kb.manage'];
    mockApiFetch.mockImplementation(async (endpoint: string, options?: RequestInit) => {
      if (endpoint.startsWith('/knowledge-base') && !options?.method) {
        return [sampleArticle];
      }
      if (endpoint === '/knowledge-base/1/feedback' && options?.method === 'POST') {
        return { ...sampleArticle, helpful_count: 4 };
      }
      if (endpoint === '/knowledge-base' && options?.method === 'POST') {
        return { ...sampleArticle, id: 2, title: 'Printer Setup' };
      }
      return {};
    });
  });

  it('allows staff to publish articles and users to submit helpful feedback', async () => {
    const user = userEvent.setup();
    render(<KBPage />);

    expect(await screen.findByText('VPN Troubleshooting Guide')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Article/i }));
    await user.type(screen.getByLabelText('Title'), 'Printer Setup');
    await user.type(screen.getByLabelText('Article Content'), 'Connect to corp printer queue.');
    await user.click(screen.getByRole('button', { name: 'Publish Article' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/knowledge-base',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            title: 'Printer Setup',
            content: 'Connect to corp printer queue.',
            tags: null,
            status: 'PUBLISHED',
          }),
        }),
      );
    });

    await user.click(screen.getByText('VPN Troubleshooting Guide'));
    await user.click(screen.getByRole('button', { name: /Yes \(3\)/i }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/knowledge-base/1/feedback',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ is_helpful: true }),
        }),
      );
    });
    expect(await screen.findByText(/Yes \(4\)/)).toBeInTheDocument();
  });

  it('hides authoring and delete actions for employees without kb.manage', async () => {
    currentPermissions = ['kb.view'];
    const user = userEvent.setup();
    render(<KBPage />);

    await screen.findByText('VPN Troubleshooting Guide');
    expect(screen.queryByRole('button', { name: /New Article/i })).not.toBeInTheDocument();

    await user.click(screen.getByText('VPN Troubleshooting Guide'));
    expect(screen.queryByRole('button', { name: /Delete Article/i })).not.toBeInTheDocument();
  });
});
