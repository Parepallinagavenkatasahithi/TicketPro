import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsPage } from './SettingsPage';
import { apiFetch } from '../../services/api';

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('SettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string, options?: RequestInit) => {
      if (endpoint === '/system/settings') {
        return [
          {
            id: 1,
            key: 'org_name',
            value: 'TicketPro Corp',
            description: 'Organization display name',
            category: 'general',
            updated_at: '2026-01-01T00:00:00Z',
          },
        ];
      }
      if (endpoint === '/system/integrations') {
        return [
          {
            id: 10,
            name: 'Slack IT Operations',
            type: 'SLACK_WEBHOOK',
            config_json: '{"channel":"#it-alerts"}',
            is_active: false,
            last_synced_at: null,
          },
        ];
      }
      if (endpoint === '/system/settings/org_name' && options?.method === 'PUT') {
        return {
          id: 1,
          key: 'org_name',
          value: 'TicketPro Global',
          description: 'Organization display name',
          category: 'general',
          updated_at: '2026-01-02T00:00:00Z',
        };
      }
      if (endpoint === '/system/integrations/10' && options?.method === 'PUT') {
        return {
          id: 10,
          name: 'Slack IT Operations',
          type: 'SLACK_WEBHOOK',
          config_json: '{"channel":"#it-alerts"}',
          is_active: true,
          last_synced_at: null,
        };
      }
      return [];
    });
  });

  it('loads settings and saves updated value via PUT', async () => {
    const user = userEvent.setup();
    render(<SettingsPage />);

    const input = await screen.findByLabelText('org_name');
    expect((input as HTMLInputElement).value).toBe('TicketPro Corp');

    await user.clear(input);
    await user.type(input, 'TicketPro Global');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/system/settings/org_name',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({ value: 'TicketPro Global' }),
        }),
      );
    });
    expect(await screen.findByText(/Saved setting "org_name"/)).toBeInTheDocument();
  });

  it('switches to integrations tab and toggles webhook activation', async () => {
    const user = userEvent.setup();
    render(<SettingsPage />);

    await screen.findByLabelText('org_name');
    await user.click(screen.getByRole('tab', { name: /Webhook Integrations/i }));

    expect(await screen.findByText('Slack IT Operations')).toBeInTheDocument();
    expect(screen.getByText('INACTIVE')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Enable' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        '/system/integrations/10',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify({
            is_active: true,
            config_json: '{"channel":"#it-alerts"}',
          }),
        }),
      );
    });
    expect(await screen.findByText('ACTIVE')).toBeInTheDocument();
  });
});
