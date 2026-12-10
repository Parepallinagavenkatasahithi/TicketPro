import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OnCallPage } from './OnCallPage';
import { apiFetch } from '../../services/api';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => perm === 'settings.manage',
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('OnCallPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/on-call') {
        return [
          {
            id: 1,
            name: 'Core SRE Primary',
            department_name: 'Engineering',
            rotation_type: 'WEEKLY',
            is_active: true,
            shifts: [],
          },
        ];
      }
      if (endpoint === '/on-call/active') {
        return [{ id: 9, rotation_id: 1, user_id: 2, primary_user_name: 'David Kim' }];
      }
      if (endpoint === '/users?role=AGENT') {
        return [{ id: 2, full_name: 'David Kim' }];
      }
      return {};
    });
  });

  it('displays active responders and schedules new shift cleanly', async () => {
    const user = userEvent.setup();
    render(<OnCallPage />);

    expect(await screen.findByText('David Kim')).toBeInTheDocument();
    expect(screen.getByText('Core SRE Primary')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Schedule Shift/i }));
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/users?role=AGENT');
    });

    await user.type(screen.getByLabelText('Start Time'), '2026-12-15T09:00');
    await user.type(screen.getByLabelText('End Time'), '2026-12-16T09:00');
    await user.click(screen.getByRole('button', { name: 'Save Shift' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/on-call/shifts',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
