import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VendorListPage } from './VendorListPage';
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
    getVendors: vi.fn(),
    getSoftwareLicenses: vi.fn(),
    createVendor: vi.fn(),
    createSoftwareLicense: vi.fn(),
  },
}));

const mockApiFetch = vi.mocked(apiFetch);
const mockGetVendors = vi.mocked(api.getVendors);
const mockGetLicenses = vi.mocked(api.getSoftwareLicenses);
const mockCreateVendor = vi.mocked(api.createVendor);

describe('VendorListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['settings.manage'];
    mockGetVendors.mockResolvedValue([
      {
        id: 1,
        name: 'Datadog',
        code: 'DDOG',
        contact_name: 'Sam',
        contact_email: 'sam@datadog.test',
        is_active: true,
        rating: 4.8,
        created_at: '',
        updated_at: '',
      },
    ]);
    mockGetLicenses.mockResolvedValue([
      {
        id: 10,
        vendor_id: 1,
        vendor_name: 'Datadog',
        software_name: 'APM Pro',
        license_type: 'SUBSCRIPTION',
        total_seats: 20,
        allocated_seats: 12,
        cost_per_seat: 35,
        is_active: true,
        created_at: '',
        updated_at: '',
      },
    ]);
    mockCreateVendor.mockResolvedValue({ id: 2 });
    mockApiFetch.mockResolvedValue({
      id: 10,
      vendor_id: 1,
      vendor_name: 'Datadog',
      software_name: 'APM Pro',
      license_type: 'SUBSCRIPTION',
      total_seats: 20,
      allocated_seats: 13,
      cost_per_seat: 35,
      is_active: true,
      created_at: '',
      updated_at: '',
    });
  });

  it('creates a vendor and allocates a software license seat when authorized', async () => {
    const user = userEvent.setup();
    render(<VendorListPage />);

    expect(await screen.findByText('Datadog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add Vendor/i }));
    await user.type(screen.getByLabelText('Vendor Name'), 'Cloudflare');
    await user.type(screen.getByLabelText('Vendor Code'), 'cf');
    await user.click(screen.getByRole('button', { name: 'Save Vendor' }));

    await waitFor(() => {
      expect(mockCreateVendor).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Cloudflare',
          code: 'CF',
        })
      );
    });

    await user.click(screen.getByRole('button', { name: /Software Licenses/i }));
    expect(await screen.findByText('12 / 20 seats used')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+1 Seat' }));
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/vendors/licenses/10/allocate', {
        method: 'POST',
        body: JSON.stringify({ seats: 1 }),
      });
    });
    expect(await screen.findByText('13 / 20 seats used')).toBeInTheDocument();
  });

  it('hides management buttons without settings.manage permission', async () => {
    currentPermissions = [];
    render(<VendorListPage />);

    expect(await screen.findByText('Datadog')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Vendor/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add License/i })).not.toBeInTheDocument();
  });
});
