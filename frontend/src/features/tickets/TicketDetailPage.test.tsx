import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { TicketDetailPage } from './TicketDetailPage';

const mockApiFetch = vi.fn();
let currentRole = 'EMPLOYEE';
let currentPermissions = ['ticket.create', 'ticket.view', 'ticket.comment'];

vi.mock('../../services/api', () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  api: {
    downloadAttachment: vi.fn(),
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 5, role_name: currentRole, full_name: 'Test User' },
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

const sampleTicket = {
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
};

describe('TicketDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentRole = 'EMPLOYEE';
    currentPermissions = ['ticket.create', 'ticket.view', 'ticket.comment'];
  });

  it('renders ticket details for EMPLOYEE without calling /users?role=AGENT', async () => {
    mockApiFetch.mockResolvedValueOnce(sampleTicket);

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

  it('allows staff to update priority inline and upload attachments', async () => {
    currentRole = 'AGENT';
    currentPermissions = ['ticket.view', 'ticket.edit', 'ticket.assign', 'ticket.comment'];
    const user = userEvent.setup();

    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/tickets/1') return sampleTicket;
      if (endpoint === '/users?role=AGENT') return [];
      if (endpoint === '/tickets/1/priority') return { ...sampleTicket, priority: 'CRITICAL' };
      return {};
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 9, file_name: 'diag.log' }),
    } as Response);

    render(
      <MemoryRouter initialEntries={['/tickets/1']}>
        <Routes>
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    const prioritySelect = await screen.findByLabelText('Ticket Priority');
    await user.selectOptions(prioritySelect, 'CRITICAL');

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/tickets/1/priority',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ priority: 'CRITICAL' }),
        }),
      );
    });

    await user.click(screen.getByRole('button', { name: /Attachments \(0\)/i }));
    const fileInput = screen.getByLabelText('Upload attachment');
    const file = new File(['error trace'], 'diag.log', { type: 'text/plain' });
    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/v1/tickets/1/attachments',
        expect.objectContaining({ method: 'POST' }),
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Uploaded "diag.log".');
    fetchSpy.mockRestore();
  });
});
