import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssetListPage } from './AssetListPage';
import { apiFetch } from '../../services/api';

let currentPermissions = ['settings.manage'];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('AssetListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['settings.manage'];
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/assets') && endpoint.indexOf('/assets/') === -1) {
        return [
          {
            id: 1,
            asset_tag: 'AST-1001',
            name: 'MacBook Pro 16',
            category: 'HARDWARE',
            model_number: 'MBP16',
            serial_number: 'SN123',
            status: 'IN_USE',
            location: 'HQ',
            purchase_cost: 3000,
          },
        ];
      }
      return {};
    });
  });

  it('registers asset and updates lifecycle status cleanly', async () => {
    const user = userEvent.setup();
    render(<AssetListPage />);

    expect(await screen.findByText('AST-1001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Register Asset/i }));
    await user.type(screen.getByLabelText('Asset Tag'), 'AST-1002');
    await user.type(screen.getByLabelText('Device Name'), 'Dell XPS');
    await user.click(screen.getByRole('button', { name: 'Save Asset' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/assets',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    await user.selectOptions(screen.getByLabelText('Status for AST-1001'), 'UNDER_REPAIR');
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/assets/1',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ status: 'UNDER_REPAIR' }),
        }),
      );
    });
  });
});
