import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { DashboardMetrics, TicketTrendPoint } from '../../types';
import {
  AlertCircle,
  BarChart3,
  CheckCircle,
  Clock,
  Download,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';

export interface PriorityDistributionItem {
  priority: string;
  count: number;
  percentage: number;
}

const RANGE_OPTIONS = [
  { label: '7 Days', value: 7 },
  { label: '30 Days', value: 30 },
  { label: '90 Days', value: 90 },
] as const;

export const AnalyticsPage: React.FC = () => {
  const [days, setDays] = useState<number>(7);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [trends, setTrends] = useState<TicketTrendPoint[]>([]);
  const [priorities, setPriorities] = useState<PriorityDistributionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadSummary = async () => {
      try {
        const [m, p] = await Promise.all([
          apiFetch<DashboardMetrics>('/analytics/dashboard'),
          apiFetch<PriorityDistributionItem[]>('/analytics/priorities'),
        ]);
        if (!active) return;
        setMetrics(m);
        setPriorities(Array.isArray(p) ? p : []);
      } catch (err: any) {
        if (!active) return;
        setErrorMsg(err?.message || 'Failed to load analytics summary');
      }
    };
    void loadSummary();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadTrends = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const t = await apiFetch<TicketTrendPoint[]>(`/analytics/trends?days=${days}`);
        if (!active) return;
        setTrends(Array.isArray(t) ? t : []);
      } catch (err: any) {
        if (!active) return;
        setErrorMsg(err?.message || 'Failed to load ticket trends');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadTrends();
    return () => {
      active = false;
    };
  }, [days]);

  const handleExportCSV = async () => {
    setExporting(true);
    setErrorMsg(null);
    try {
      const csvText = await apiFetch<string>('/reports/export/csv');
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ticketpro_operations_report_${days}d.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to export CSV report');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">Reports &amp; Operations Analytics</h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Deep insights into ticket volume, agent productivity, and SLA compliance
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div role="group" aria-label="Analytics time range" className="inline-flex rounded-xl border border-border bg-surface p-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={days === opt.value}
                onClick={() => setDays(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  days === opt.value
                    ? 'bg-brand text-white'
                    : 'text-text-secondary hover:bg-surface-subtle'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCSV}
            className="flex items-center space-x-2 px-4 py-2 bg-brand text-white text-xs font-semibold rounded-xl shadow-sm hover:bg-brand-600 disabled:opacity-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? 'Exporting...' : 'Export CSV Report'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center space-x-2 px-4 py-3 rounded-xl border border-danger/30 bg-danger-light text-danger-dark text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface p-4 rounded-2xl border border-border shadow-card">
            <div className="flex items-center justify-between text-text-tertiary text-xs">
              <span>Total Tickets</span>
              <BarChart3 className="w-4 h-4 text-brand" />
            </div>
            <p className="text-2xl font-bold text-text-primary mt-1">{metrics.total_tickets}</p>
          </div>
          <div className="bg-surface p-4 rounded-2xl border border-border shadow-card">
            <div className="flex items-center justify-between text-text-tertiary text-xs">
              <span>Open Queue</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-2xl font-bold text-text-primary mt-1">{metrics.open_tickets}</p>
          </div>
          <div className="bg-surface p-4 rounded-2xl border border-border shadow-card">
            <div className="flex items-center justify-between text-text-tertiary text-xs">
              <span>Resolved</span>
              <CheckCircle className="w-4 h-4 text-success" />
            </div>
            <p className="text-2xl font-bold text-text-primary mt-1">{metrics.resolved_tickets}</p>
          </div>
          <div className="bg-surface p-4 rounded-2xl border border-border shadow-card">
            <div className="flex items-center justify-between text-text-tertiary text-xs">
              <span>SLA Compliance</span>
              <TrendingUp className="w-4 h-4 text-brand" />
            </div>
            <p className="text-2xl font-bold text-text-primary mt-1">
              {metrics.sla_compliance_rate.toFixed(1)}%
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-surface p-6 rounded-2xl border border-border shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-text-primary">
              Ticket Resolution Trend ({days} Days)
            </h3>
            {loading && <span className="text-xs text-text-tertiary">Updating...</span>}
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends}>
                <XAxis dataKey="date" stroke="#9398AA" fontSize={12} tickLine={false} />
                <YAxis stroke="#9398AA" fontSize={12} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderRadius: '12px', fontSize: '12px' }} />
                <Bar dataKey="open" fill="#5B35D5" name="Open" radius={[4, 4, 0, 0]} />
                <Bar dataKey="in_progress" fill="#4A78E8" name="In Progress" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" fill="#2E9B62" name="Resolved" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-border shadow-card space-y-4">
          <h3 className="text-sm font-bold text-text-primary">Priority Distribution</h3>
          {priorities.length === 0 ? (
            <p className="text-xs text-text-tertiary py-4">No priority breakdown available.</p>
          ) : (
            <div className="space-y-3">
              {priorities.map((item) => (
                <div key={item.priority} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-primary">{item.priority}</span>
                    <span className="text-text-secondary">
                      {item.count} ({item.percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${Math.min(100, Math.max(0, item.percentage))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
