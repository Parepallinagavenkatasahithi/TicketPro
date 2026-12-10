import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from './DashboardPage';
import { apiFetch } from '../../services/api';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, full_name: 'Sarah Connor', role_name: 'ADMIN' },
    hasPermission: () => true,
  }),
}));

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AreaChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Area: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  Tooltip: () => <div />,
  PieChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Pie: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Cell: () => <div />,
  Legend: () => <div />,
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/analytics/dashboard') {
        return {
          total_tickets: 12,
          open_tickets: 4,
          in_progress_tickets: 3,
          resolved_tickets: 5,
          overdue_tickets: 1,
          sla_compliance_rate: 92,
          sla_compliant_tickets: 11,
          sla_total_eligible: 12,
        };
      }
      if (endpoint === '/tickets/categories') {
        return [{ id: 1, name: 'Hardware' }];
      }
      return [];
    });
  });

  it('passes days parameter on time-range switch and opens Create Ticket modal', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/analytics/trends?days=7');
    });

    await user.selectOptions(screen.getByLabelText('Dashboard time range'), '90d');
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/analytics/trends?days=90');
    });

    await user.click(screen.getByRole('button', { name: /Create Ticket/i }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Create Support Ticket');
  });
});
