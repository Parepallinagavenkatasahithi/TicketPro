import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmailTemplatesPage } from './EmailTemplatesPage';
import { api, apiFetch } from '../../services/api';

let currentPermissions = ['settings.manage'];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
  api: {
    getEmailTemplates: vi.fn(),
  },
}));

const mockApiFetch = vi.mocked(apiFetch);
const mockGetTemplates = vi.mocked(api.getEmailTemplates);

describe('EmailTemplatesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['settings.manage'];
    mockGetTemplates.mockResolvedValue([
      {
        id: 7,
        name: 'Ticket Assigned',
        event_trigger: 'TICKET_ASSIGNED',
        subject_template: '[{{ ticket_number }}] Assigned to you',
        body_template: '<p>Hi {{ recipient_name }}</p>',
        is_active: true,
        created_at: '',
        updated_at: '',
      },
    ]);
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/email-templates/7/preview') {
        return {
          subject: '[TKT-1001] Assigned to you',
          body: '<p>Hi Alex Morgan</p>',
        };
      }
      return { id: 8 };
    });
  });

  it('previews template output and creates templates when authorized', async () => {
    const user = userEvent.setup();
    render(<EmailTemplatesPage />);

    expect(await screen.findByText('Ticket Assigned')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Preview/i }));
    await user.click(screen.getByRole('button', { name: 'Render Preview' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/email-templates/7/preview',
        expect.objectContaining({ method: 'POST' })
      );
    });
    expect(await screen.findByText('[TKT-1001] Assigned to you')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close modal' }));
    await user.click(screen.getByRole('button', { name: /New Template/i }));
    await user.type(screen.getByLabelText('Template Name'), 'SLA Warning');
    await user.type(screen.getByLabelText('Subject Template'), 'SLA Breach Risk');
    await user.type(screen.getByLabelText('Body Template'), '<p>Warning</p>');
    await user.click(screen.getByRole('button', { name: 'Create Template' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/email-templates',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('hides New Template button without settings.manage permission', async () => {
    currentPermissions = [];
    render(<EmailTemplatesPage />);

    expect(await screen.findByText('Ticket Assigned')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Template/i })).not.toBeInTheDocument();
  });
});
