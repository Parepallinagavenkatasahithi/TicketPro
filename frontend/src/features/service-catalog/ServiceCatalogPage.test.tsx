import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ServiceCatalogPage } from './ServiceCatalogPage';
import { apiFetch } from '../../services/api';

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('ServiceCatalogPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/service-catalog/categories') {
        return [
          { id: 1, name: 'Hardware' },
          { id: 2, name: 'Software' },
        ];
      }
      if (endpoint === '/service-catalog/items') {
        return [
          {
            id: 10,
            category_id: 1,
            category_name: 'Hardware',
            name: 'MacBook Pro 16',
            short_description: 'Developer laptop',
            estimated_fulfillment_hours: 48,
            requires_approval: true,
          },
          {
            id: 11,
            category_id: 2,
            category_name: 'Software',
            name: 'JetBrains License',
            short_description: 'IDE subscription',
            estimated_fulfillment_hours: 4,
            requires_approval: false,
          },
        ];
      }
      if (endpoint === '/service-catalog/items/10/request') {
        return { ticket_id: 501, ticket_number: 'TKT-2026-501', approval_required: true };
      }
      return {};
    });
  });

  it('filters by category and submits fulfillment request', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ServiceCatalogPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('MacBook Pro 16')).toBeInTheDocument();
    expect(screen.getByText('JetBrains License')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hardware' }));
    expect(screen.getByText('MacBook Pro 16')).toBeInTheDocument();
    expect(screen.queryByText('JetBrains License')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Request Service/i }));
    await user.type(screen.getByLabelText(/Business Justification/i), 'New hire laptop');
    await user.click(screen.getByRole('button', { name: 'Confirm Request' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/service-catalog/items/10/request',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ notes: 'New hire laptop' }),
        }),
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent('TKT-2026-501');
  });
});
