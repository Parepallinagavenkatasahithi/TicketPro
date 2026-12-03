import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CreateTicketModal } from './CreateTicketModal';
import { apiFetch } from '../../services/api';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('CreateTicketModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/tickets/categories') {
        return [{ id: 1, name: 'Network' }];
      }
      if (endpoint === '/tickets') {
        return { id: 88 };
      }
      return {};
    });
  });

  it('closes on Escape key and submits ticket form via accessible dialog controls', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <CreateTicketModal isOpen={true} onClose={onClose} />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText(/Subject \/ Title/i), 'VPN timeout on login');
    await user.type(screen.getByLabelText(/Issue Description/i), 'Client disconnects after 2FA.');
    await user.click(screen.getByRole('button', { name: 'Submit Ticket' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/tickets',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            title: 'VPN timeout on login',
            description: 'Client disconnects after 2FA.',
            category_id: 1,
            priority: 'MEDIUM',
            contact_method: 'EMAIL',
          }),
        }),
      );
      expect(mockNavigate).toHaveBeenCalledWith('/tickets/88');
    });
  });
});
