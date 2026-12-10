import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AnnouncementListPage } from './AnnouncementListPage';
import { apiFetch } from '../../services/api';

let currentPermissions = ['announcements.create'];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('AnnouncementListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['announcements.create'];
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/announcements') {
        return [
          {
            id: 3,
            title: 'VPN Maintenance',
            content: 'Downtime Sunday 02:00 UTC.',
            priority: 'URGENT',
            target_audience: 'ALL',
            status: 'PUBLISHED',
            author_name: 'Admin',
            created_at: '2026-01-01T00:00:00Z',
          },
        ];
      }
      return {};
    });
  });

  it('publishes and deletes announcements when authorized', async () => {
    const user = userEvent.setup();
    render(<AnnouncementListPage />);

    expect(await screen.findByText('VPN Maintenance')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Announcement/i }));
    await user.type(screen.getByLabelText('Title'), 'SSO Upgrade');
    await user.type(screen.getByLabelText('Content'), 'Scheduled rollout tonight.');
    await user.click(screen.getByRole('button', { name: 'Publish' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/announcements',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    await user.click(screen.getByRole('button', { name: 'Delete announcement 3' }));
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/announcements/3',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });
  });
});
