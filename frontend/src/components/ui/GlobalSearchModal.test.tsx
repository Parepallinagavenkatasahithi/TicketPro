import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { GlobalSearchModal } from './GlobalSearchModal';
import { apiFetch } from '../../services/api';

const mockNavigate = vi.fn();
let currentPermissions: string[] = ['ticket.view', 'kb.view'];

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('GlobalSearchModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['ticket.view', 'kb.view'];
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/tickets')) {
        return [{ id: 7, ticket_number: 'TKT-700', title: 'VPN Timeout', status: 'OPEN' }];
      }
      if (endpoint.startsWith('/users')) {
        return [{ id: 2, full_name: 'Bob Agent', employee_id: 'EMP-2', job_title: 'SRE', role_name: 'AGENT' }];
      }
      if (endpoint.startsWith('/knowledge-base')) {
        return [{ id: 3, slug: 'vpn-guide', title: 'VPN Guide', view_count: 10 }];
      }
      return [];
    });
  });

  it('skips /users query for EMPLOYEE and exposes dialog semantics', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <GlobalSearchModal isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Search tickets, employees, and knowledge base'),
      'VPN',
    );

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/tickets?search=VPN&limit=5', expect.any(Object));
      expect(mockApiFetch).toHaveBeenCalledWith('/knowledge-base?search=VPN&limit=3', expect.any(Object));
    });

    expect(mockApiFetch).not.toHaveBeenCalledWith(
      expect.stringContaining('/users'),
      expect.anything(),
    );
    expect(await screen.findByText('VPN Timeout')).toBeInTheDocument();
  });

  it('includes /users search when user holds employee.view permission', async () => {
    currentPermissions = ['ticket.view', 'kb.view', 'employee.view'];
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <GlobalSearchModal isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>,
    );

    await user.type(
      screen.getByLabelText('Search tickets, employees, and knowledge base'),
      'Bob',
    );

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/users?search=Bob', expect.any(Object));
    });
    expect(await screen.findByText('Bob Agent')).toBeInTheDocument();
  });
});
