import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { TicketDetailPage } from './TicketDetailPage';

const mockApiFetch = vi.fn();

vi.mock('../../services/api', () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  api: {
    downloadAttachment: vi.fn(),
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 5, role_name: 'EMPLOYEE', full_name: 'Test Employee' },
    hasPermission: (perm: string) => ['ticket.create', 'ticket.view', 'ticket.comment'].includes(perm),
  }),
}));

describe('TicketDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders ticket details for EMPLOYEE without calling /users?role=AGENT', async () => {
    mockApiFetch.mockResolvedValueOnce({
      id: 1,
      ticket_number: 'TKT-2026-1001',
      title: 'Laptop dock display issue',
      description: 'External monitor flickers',
      category_id: 1,
      category_name: 'Hardware',
      priority: 'HIGH',
      status: 'OPEN',
      requester_id: 5,
      requester_name: 'Test Employee',
      requester_email: 'emp@ticketpro.internal',
      department_id: 1,
      department_name: 'IT',
      first_response_breached: false,
      resolution_breached: false,
      is_overdue: false,
      contact_method: 'EMAIL',
      created_at: '2026-09-07T10:00:00Z',
      updated_at: '2026-09-07T10:00:00Z',
      comments: [],
      attachments: [],
      history: [],
    });

    render(
      <MemoryRouter initialEntries={['/tickets/1']}>
        <Routes>
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Laptop dock display issue')).toBeInTheDocument();
    });

    expect(mockApiFetch).toHaveBeenCalledTimes(1);
    expect(mockApiFetch).toHaveBeenCalledWith('/tickets/1');
  });
});
