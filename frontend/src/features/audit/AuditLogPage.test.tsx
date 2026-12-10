import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuditLogPage } from './AuditLogPage';
import { apiFetch } from '../../services/api';

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('AuditLogPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockResolvedValue([
      {
        id: 101,
        actor_name: 'Admin User',
        action: 'LOGIN_SUCCESS',
        resource_type: 'USER',
        resource_id: '1',
        ip_address: '10.0.0.5',
        created_at: '2026-12-01T12:00:00Z',
      },
    ]);
  });

  it('loads logs with pagination and filters by resource_type and action', async () => {
    const user = userEvent.setup();
    render(<AuditLogPage />);

    expect(await screen.findByText('LOGIN_SUCCESS')).toBeInTheDocument();
    expect(mockApiFetch).toHaveBeenCalledWith('/audit?skip=0&limit=25');

    await user.selectOptions(screen.getByLabelText('Resource Type'), 'TICKET');
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/audit?skip=0&limit=25&resource_type=TICKET');
    });

    await user.type(screen.getByLabelText('Action'), 'TICKET_UPDATED');
    await user.click(screen.getByRole('button', { name: 'Apply Filters' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/audit?skip=0&limit=25&resource_type=TICKET&action=TICKET_UPDATED'
      );
    });
  });

  it('shows inline error alert if audit fetch fails', async () => {
    mockApiFetch.mockRejectedValueOnce(new Error('Audit service unavailable'));
    render(<AuditLogPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Audit service unavailable');
  });
});
