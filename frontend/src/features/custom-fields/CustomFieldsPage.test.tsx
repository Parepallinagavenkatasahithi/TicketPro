import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CustomFieldsPage } from './CustomFieldsPage';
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
    getCustomFields: vi.fn(),
  },
}));

const mockApiFetch = vi.mocked(apiFetch);
const mockGetCustomFields = vi.mocked(api.getCustomFields);

describe('CustomFieldsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['settings.manage'];
    mockGetCustomFields.mockImplementation(async (entity) => {
      if (entity === 'ASSET') {
        return [
          {
            id: 2,
            name: 'Rack Unit',
            field_key: 'rack_unit',
            field_type: 'NUMBER',
            is_required: false,
            target_entity: 'ASSET',
            is_active: true,
            display_order: 1,
            created_at: '',
          },
        ];
      }
      return [
        {
          id: 1,
          name: 'Cost Center',
          field_key: 'cost_center',
          field_type: 'TEXT',
          is_required: true,
          target_entity: 'TICKET',
          is_active: true,
          display_order: 1,
          created_at: '',
        },
      ];
    });
    mockApiFetch.mockResolvedValue({ id: 3 });
  });

  it('switches entity filters and creates custom select field when authorized', async () => {
    const user = userEvent.setup();
    render(<CustomFieldsPage />);

    expect(await screen.findByText('cost_center')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ASSET' }));
    await waitFor(() => {
      expect(mockGetCustomFields).toHaveBeenCalledWith('ASSET');
    });
    expect(await screen.findByText('rack_unit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New Custom Field/i }));
    await user.type(screen.getByLabelText('Field Label'), 'Environment Tier');
    await user.selectOptions(screen.getByLabelText('Field Type'), 'SELECT');
    await user.type(screen.getByLabelText('Select Options (comma-separated)'), 'Prod, Stage');
    await user.click(screen.getByRole('button', { name: 'Create Field' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/custom-fields', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Environment Tier',
          field_key: 'environment_tier',
          field_type: 'SELECT',
          target_entity: 'ASSET',
          is_required: false,
          options_json: '["Prod","Stage"]',
        }),
      });
    });
  });

  it('hides New Custom Field button without settings.manage permission', async () => {
    currentPermissions = [];
    render(<CustomFieldsPage />);

    expect(await screen.findByText('cost_center')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Custom Field/i })).not.toBeInTheDocument();
  });
});
