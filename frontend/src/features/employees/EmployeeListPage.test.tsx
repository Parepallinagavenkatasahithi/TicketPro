import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmployeeListPage } from './EmployeeListPage';
import { apiFetch } from '../../services/api';

let currentPermissions = ['employee.view', 'employee.manage'];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

const sampleUsers = [
  {
    id: 1,
    employee_id: 'EMP-1001',
    email: 'jane@ticketpro.com',
    full_name: 'Jane Doe',
    job_title: 'Support Engineer',
    role_id: 3,
    role_name: 'AGENT',
    department_id: 1,
    department_name: 'IT Support',
    is_active: true,
    is_verified: true,
    created_at: '2026-01-01T00:00:00Z',
  },
];

describe('EmployeeListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['employee.view', 'employee.manage'];
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/users') && endpoint.indexOf('/users/') === -1) {
        return sampleUsers;
      }
      if (endpoint === '/departments') {
        return [{ id: 1, name: 'IT Support' }];
      }
      return {};
    });
  });

  it('allows admins to create and deactivate employees', async () => {
    const user = userEvent.setup();
    render(<EmployeeListPage />);

    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Employee/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Work Email'), 'new.user@ticketpro.com');
    await user.type(screen.getByLabelText('Initial Password'), 'StrongPass123!');
    await user.type(screen.getByLabelText('Full Name'), 'New User');
    await user.click(screen.getByRole('button', { name: 'Create Employee' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/users',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            email: 'new.user@ticketpro.com',
            password: 'StrongPass123!',
            full_name: 'New User',
            job_title: null,
            role_name: 'EMPLOYEE',
            department_id: null,
          }),
        }),
      );
    });

    await user.click(screen.getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/users/1',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ is_active: false }),
        }),
      );
    });
  });

  it('hides employee management controls for non-admin roles', async () => {
    currentPermissions = ['employee.view'];
    render(<EmployeeListPage />);

    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Employee/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });
});
