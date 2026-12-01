import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AnalyticsPage } from './AnalyticsPage';
import { apiFetch } from '../../services/api';

vi.mock('../../services/api', () => ({
  apiFetch: vi.fn(),
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children: React.ReactNode }) => <div data-testid="bar-chart">{children}</div>,
  Bar: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  Tooltip: () => <div />,
}));

const mockApiFetch = vi.mocked(apiFetch);

describe('AnalyticsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation(async (endpoint: string) => {
      if (endpoint === '/analytics/dashboard') {
        return {
          total_tickets: 42,
          open_tickets: 10,
          in_progress_tickets: 8,
          resolved_tickets: 24,
          overdue_tickets: 2,
          sla_compliance_rate: 94.5,
          sla_compliant_tickets: 38,
          sla_total_eligible: 40,
        };
      }
      if (endpoint === '/analytics/priorities') {
        return [
          { priority: 'HIGH', count: 14, percentage: 33.3 },
          { priority: 'MEDIUM', count: 28, percentage: 66.7 },
        ];
      }
      if (endpoint.startsWith('/analytics/trends')) {
        return [{ date: 'Mon', open: 3, in_progress: 2, resolved: 5, overdue: 0 }];
      }
      if (endpoint === '/reports/export/csv') {
        throw new Error('Export permission denied');
      }
      return [];
    });
  });

  it('loads metrics, priority breakdown, and updates trend window on range click', async () => {
    const user = userEvent.setup();
    render(<AnalyticsPage />);

    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('94.5%')).toBeInTheDocument();
    expect(screen.getByText('HIGH')).toBeInTheDocument();
    expect(screen.getByText('14 (33.3%)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '30 Days' }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith('/analytics/trends?days=30');
    });
    expect(screen.getByText('Ticket Resolution Trend (30 Days)')).toBeInTheDocument();
  });

  it('surfaces inline error alert when CSV export fails', async () => {
    const user = userEvent.setup();
    render(<AnalyticsPage />);

    await screen.findByText('42');
    await user.click(screen.getByRole('button', { name: /Export CSV Report/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Export permission denied');
  });
});
