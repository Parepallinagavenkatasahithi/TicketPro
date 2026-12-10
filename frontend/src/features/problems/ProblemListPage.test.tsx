import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProblemListPage } from './ProblemListPage';
import { apiFetch } from '../../services/api';

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('ProblemListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/problems')) {
        return [
          {
            id: 5,
            problem_number: 'PRB-2026-1001',
            title: 'DB Pool Exhaustion',
            description: 'Timeout spikes',
            root_cause: '',
            workaround: '',
            status: 'INVESTIGATING',
            impact: 'HIGH',
            owner_name: 'Marcus',
          },
        ];
      }
      return {};
    });
  });

  it('searches known errors and updates RCA/workaround via modal', async () => {
    const user = userEvent.setup();
    render(<ProblemListPage />);

    expect(await screen.findByText('PRB-2026-1001')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search known errors'), 'pool');
    await user.click(screen.getByRole('button', { name: 'Search Known Errors' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/problems/known-errors?q=pool');
    });

    await user.click(screen.getByRole('button', { name: 'Edit RCA for PRB-2026-1001' }));
    await user.type(screen.getByLabelText('Root Cause'), 'Missing pgbouncer timeout');
    await user.click(screen.getByRole('button', { name: 'Save RCA' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/problems/5',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({
            root_cause: 'Missing pgbouncer timeout',
            workaround: '',
            status: 'INVESTIGATING',
          }),
        }),
      );
    });
  });
});
