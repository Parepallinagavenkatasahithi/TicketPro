import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChangeRequestListPage } from './ChangeRequestListPage';
import { apiFetch } from '../../services/api';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => perm === 'approvals.manage',
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('ChangeRequestListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/change-requests') {
        return [
          {
            id: 10,
            change_number: 'CHG-2026-1001',
            title: 'Upgrade Core DB',
            category: 'INFRASTRUCTURE',
            risk_level: 'HIGH',
            status: 'SUBMITTED',
            requester_name: 'Alice',
          },
        ];
      }
      return {};
    });
  });

  it('submits change request and executes CAB approval transition', async () => {
    const user = userEvent.setup();
    render(<ChangeRequestListPage />);

    expect(await screen.findByText('CHG-2026-1001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Approve CHG-2026-1001' }));
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/change-requests/10/status',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ status: 'APPROVED' }),
        }),
      );
    });

    await user.click(screen.getByRole('button', { name: /New Change Request/i }));
    await user.type(screen.getByLabelText('Title'), 'Rotate TLS Certs');
    await user.type(screen.getByLabelText('Technical Description'), 'Update wildcard certs');
    await user.type(screen.getByLabelText('Reason for Change'), 'Annual renewal');
    await user.type(screen.getByLabelText('Impact Analysis'), 'Zero downtime');
    await user.type(screen.getByLabelText('Rollback Plan'), 'Restore previous cert');
    await user.click(screen.getByRole('button', { name: 'Submit Change' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/change-requests',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
