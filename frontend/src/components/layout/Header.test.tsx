import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Header } from './Header';
import { apiFetch } from '../../services/api';

const mockUser = {
  id: 1,
  email: 'agent@ticketpro.com',
  full_name: 'Agent User',
  role_name: 'AGENT',
};
const mockLogout = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    logout: mockLogout,
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('Header', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string, options?: RequestInit) => {
      if (endpoint === '/notifications?limit=10') {
        return [
          {
            id: 101,
            title: 'SLA Warning',
            message: 'Ticket TKT-1001 is nearing SLA breach',
            is_read: false,
            created_at: new Date().toISOString(),
          },
          {
            id: 102,
            title: 'Assigned',
            message: 'Ticket TKT-1002 assigned to you',
            is_read: true,
            created_at: new Date().toISOString(),
          },
        ];
      }
      if (endpoint === '/notifications/101/read' && options?.method === 'PUT') {
        return { ok: true };
      }
      if (endpoint === '/notifications/read-all' && options?.method === 'PUT') {
        return { ok: true };
      }
      return [];
    });
  });

  it('exposes accessible controls and marks individual notifications as read', async () => {
    const user = userEvent.setup();
    render(<Header onToggleSidebar={vi.fn()} onOpenSearch={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Toggle navigation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open user menu' })).toBeInTheDocument();

    const bellButton = screen.getByRole('button', { name: 'Open notifications' });
    expect(bellButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(bellButton);
    expect(bellButton).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('SLA Warning')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark notification 101 as read' }));
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/notifications/101/read',
        expect.objectContaining({ method: 'PUT' }),
      );
    });
    expect(screen.queryByRole('button', { name: 'Mark notification 101 as read' })).not.toBeInTheDocument();
  });
});
