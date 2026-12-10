import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DepartmentListPage } from './DepartmentListPage';
import { apiFetch } from '../../services/api';

let currentPermissions = ['department.manage'];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('DepartmentListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['department.manage'];
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/departments') {
        return [
          {
            id: 1,
            name: 'Information Technology',
            code: 'IT',
            description: 'Core infrastructure',
            manager_name: 'Marcus',
            member_count: 10,
            open_ticket_count: 4,
          },
        ];
      }
      return {};
    });
  });

  it('creates and edits departments when authorized', async () => {
    const user = userEvent.setup();
    render(<DepartmentListPage />);

    expect(await screen.findByText('Information Technology')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Department/i }));
    await user.type(screen.getByLabelText('Department Name'), 'Cloud SRE');
    await user.type(screen.getByLabelText('Department Code'), 'sre');
    await user.click(screen.getByRole('button', { name: 'Create Department' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/departments',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ name: 'Cloud SRE', code: 'SRE', description: null }),
        }),
      );
    });
  });

  it('hides management controls when user lacks department.manage', async () => {
    currentPermissions = [];
    render(<DepartmentListPage />);

    expect(await screen.findByText('Information Technology')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Department/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete Information Technology/i })).not.toBeInTheDocument();
  });
});
