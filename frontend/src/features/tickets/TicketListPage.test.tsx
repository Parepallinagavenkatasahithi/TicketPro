import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TicketListPage } from './TicketListPage';

const mockApiFetch = vi.fn();

vi.mock('../../services/api', () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 5, role_name: 'EMPLOYEE' },
    hasPermission: () => false,
  }),
}));

describe('TicketListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url.startsWith('/tickets/categories')) return [];
      if (url.startsWith('/departments')) return [];
      if (url.startsWith('/tickets')) {
        return [
          {
            id: 1,
            ticket_number: 'TKT-2026-1001',
            title: 'VPN drops on wake',
            description: 'Reconnect required',
            category_id: 1,
            priority: 'HIGH',
            status: 'OPEN',
            requester_id: 5,
            requester_name: 'Employee One',
            department_id: 1,
            department_name: 'IT',
            first_response_breached: false,
            resolution_breached: false,
            is_overdue: true,
            contact_method: 'PORTAL',
            created_at: '2026-09-01T10:00:00Z',
            updated_at: '2026-09-01T10:00:00Z',
          },
        ];
      }
      return [];
    });
  });

  it('skips /users?role=AGENT for EMPLOYEE and applies overdue filter param', async () => {
    render(
      <MemoryRouter>
        <TicketListPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('TKT-2026-1001')).toBeInTheDocument();
    });

    const calledUrls = mockApiFetch.mock.calls.map((c) => c[0] as string);
    expect(calledUrls.some((u) => u.includes('/users?role=AGENT'))).toBe(false);
    expect(calledUrls.some((u) => u.includes('skip=0&limit=20'))).toBe(true);

    fireEvent.click(screen.getByLabelText('Overdue SLA only'));

    await waitFor(() => {
      const urlsAfter = mockApiFetch.mock.calls.map((c) => c[0] as string);
      expect(urlsAfter.some((u) => u.includes('is_overdue=true'))).toBe(true);
    });
  });
});
