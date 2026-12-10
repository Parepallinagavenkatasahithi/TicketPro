import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContractListPage } from './ContractListPage';
import { api, apiFetch } from '../../services/api';

let currentPermissions = ['settings.manage'];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
  api: {
    getContracts: vi.fn(),
    getVendors: vi.fn(),
    createContract: vi.fn(),
  },
}));

const mockApiFetch = vi.mocked(apiFetch);
const mockGetContracts = vi.mocked(api.getContracts);
const mockGetVendors = vi.mocked(api.getVendors);
const mockCreateContract = vi.mocked(api.createContract);

describe('ContractListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['settings.manage'];
    mockGetContracts.mockResolvedValue([
      {
        id: 1,
        contract_number: 'CNT-1001',
        title: 'AWS Enterprise Support',
        vendor_id: 2,
        vendor_name: 'AWS',
        contract_type: 'CLOUD_SERVICE',
        status: 'ACTIVE',
        annual_cost: 24000,
        start_date: '2026-01-01T00:00:00Z',
        end_date: '2026-12-31T00:00:00Z',
        auto_renew: true,
        notice_period_days: 30,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);
    mockApiFetch.mockResolvedValue([
      {
        id: 2,
        contract_number: 'CNT-EXP-1',
        title: 'Firewall Renewal',
        vendor_id: 3,
        vendor_name: 'Cisco',
        contract_type: 'MAINTENANCE',
        status: 'RENEWAL_PENDING',
        annual_cost: 6500,
        start_date: '2025-12-15T00:00:00Z',
        end_date: '2026-12-20T00:00:00Z',
        auto_renew: false,
        notice_period_days: 30,
        created_at: '2025-12-15T00:00:00Z',
        updated_at: '2025-12-15T00:00:00Z',
      },
    ]);
    mockGetVendors.mockResolvedValue([{ id: 2, name: 'AWS', code: 'AWS', is_active: true, rating: 5, created_at: '', updated_at: '' }]);
    mockCreateContract.mockResolvedValue({ id: 3 });
  });

  it('toggles expiring contracts filter and creates contract when authorized', async () => {
    const user = userEvent.setup();
    render(<ContractListPage />);

    expect(await screen.findByText('AWS Enterprise Support')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Expiring Within 30d/i }));
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/contracts/expiring?days=30');
    });
    expect(await screen.findByText('Firewall Renewal')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Contract/i }));
    await user.type(screen.getByLabelText('Contract Number'), 'CNT-2026-99');
    await user.type(screen.getByLabelText('Contract Title'), 'Datacenter Hardware Care');
    await user.clear(screen.getByLabelText('Annual Cost (USD)'));
    await user.type(screen.getByLabelText('Annual Cost (USD)'), '15000');
    await user.type(screen.getByLabelText('Start Date'), '2026-06-01');
    await user.type(screen.getByLabelText('End Date'), '2027-06-01');
    await user.click(screen.getByRole('button', { name: 'Create Contract' }));

    await waitFor(() => {
      expect(mockCreateContract).toHaveBeenCalledWith(
        expect.objectContaining({
          contract_number: 'CNT-2026-99',
          title: 'Datacenter Hardware Care',
          vendor_id: 2,
          annual_cost: 15000,
        })
      );
    });
  });

  it('hides New Contract button without settings.manage permission', async () => {
    currentPermissions = [];
    render(<ContractListPage />);

    expect(await screen.findByText('AWS Enterprise Support')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Contract/i })).not.toBeInTheDocument();
  });
});
