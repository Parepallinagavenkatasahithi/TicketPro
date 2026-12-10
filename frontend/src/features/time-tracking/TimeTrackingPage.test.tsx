import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TimeTrackingPage } from './TimeTrackingPage';
import { apiFetch } from '../../services/api';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => perm === 'ticket.edit',
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('TimeTrackingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/tickets?limit=25') {
        return [{ id: 12, ticket_number: 'TKT-2026-12', title: 'DNS Latency' }];
      }
      if (endpoint === '/time-tracking/tickets/12') {
        return [
          {
            id: 1,
            ticket_id: 12,
            ticket_number: 'TKT-2026-12',
            user_name: 'Alex',
            activity_type: 'RESEARCH',
            hours_spent: 2.5,
            description: 'Packet capture analysis',
          },
        ];
      }
      if (endpoint === '/time-tracking/tickets/12/summary') {
        return {
          ticket_id: 12,
          total_hours: 2.5,
          entry_count: 1,
          by_activity: { RESEARCH: 2.5 },
        };
      }
      return {};
    });
  });

  it('loads ticket effort summary and submits new time entry', async () => {
    const user = userEvent.setup();
    render(<TimeTrackingPage />);

    expect((await screen.findAllByText('2.5 hrs')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('RESEARCH: 2.5h')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Log Time/i }));
    await user.clear(screen.getByLabelText('Hours Spent'));
    await user.type(screen.getByLabelText('Hours Spent'), '1.5');
    await user.type(screen.getByLabelText('Work Description'), 'Patched CoreDNS config');
    await user.click(screen.getByRole('button', { name: 'Save Time Entry' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/time-tracking',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            ticket_id: 12,
            hours_spent: 1.5,
            activity_type: 'RESEARCH',
            description: 'Patched CoreDNS config',
          }),
        }),
      );
    });
  });
});
