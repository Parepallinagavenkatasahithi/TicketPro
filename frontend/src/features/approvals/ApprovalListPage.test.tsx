import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApprovalListPage } from './ApprovalListPage';
import { apiFetch } from '../../services/api';

let currentUser = { id: 7, role_name: 'MANAGER', full_name: 'Manager Approver' };

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: currentUser,
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('ApprovalListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentUser = { id: 7, role_name: 'MANAGER', full_name: 'Manager Approver' };
  });

  it('shows decision controls only for authorized approver and submits rationale modal', async () => {
    const user = userEvent.setup();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/approvals') {
        return [
          {
            id: 1,
            ticket_id: 22,
            ticket_number: 'TKT-2026-2201',
            requester_id: 5,
            requester_name: 'Alice',
            title: 'Production DB Access',
            rationale: 'Incident debugging',
            status: 'PENDING',
            created_at: '2026-01-01T00:00:00Z',
            steps: [
              {
                id: 11,
                step_number: 1,
                approver_id: 7,
                approver_name: 'Manager Approver',
                status: 'PENDING',
              },
              {
                id: 12,
                step_number: 2,
                approver_id: 99,
                approver_name: 'CISO',
                status: 'PENDING',
              },
            ],
          },
        ];
      }
      return {};
    });

    render(<ApprovalListPage />);

    expect(await screen.findByText('Production DB Access')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject step 1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject step 2' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reject step 1' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Decision Rationale/i), 'Missing ticket justification');
    await user.click(screen.getByRole('button', { name: 'Confirm Rejection' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/approvals/steps/11/decide',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({
            decision: 'REJECTED',
            notes: 'Missing ticket justification',
          }),
        }),
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent('marked as REJECTED');
  });

  it('displays inline error alert instead of window.alert on failure', async () => {
    const user = userEvent.setup();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/approvals') {
        return [
          {
            id: 1,
            ticket_id: 22,
            ticket_number: 'TKT-2026-2201',
            requester_id: 5,
            requester_name: 'Alice',
            title: 'Production DB Access',
            status: 'PENDING',
            created_at: '2026-01-01T00:00:00Z',
            steps: [
              {
                id: 11,
                step_number: 1,
                approver_id: 7,
                approver_name: 'Manager Approver',
                status: 'PENDING',
              },
            ],
          },
        ];
      }
      throw new Error('Workflow already finalized');
    });

    render(<ApprovalListPage />);
    await user.click(await screen.findByRole('button', { name: 'Approve step 1' }));
    await user.click(screen.getByRole('button', { name: 'Confirm Approval' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Workflow already finalized');
  });
});
