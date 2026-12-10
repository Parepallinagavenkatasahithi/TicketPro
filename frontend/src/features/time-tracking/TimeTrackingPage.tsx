import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Ticket, TimeEntry } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import {
  Clock,
  Plus,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface EffortSummary {
  ticket_id: number;
  total_hours: number;
  entry_count: number;
  by_activity: Record<string, number>;
}

export function TimeTrackingPage() {
  const { hasPermission } = useAuth();
  const canLogTime = hasPermission('ticket.edit');

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<number | ''>('');
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [summary, setSummary] = useState<EffortSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLogModal, setShowLogModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    hours_spent: '1',
    activity_type: 'RESEARCH',
    description: '',
  });

  useEffect(() => {
    let active = true;
    apiFetch<Ticket[]>('/tickets?limit=25')
      .then((data) => {
        if (!active) return;
        const safeTickets = Array.isArray(data) ? data : [];
        setTickets(safeTickets);
        if (safeTickets.length > 0) {
          setSelectedTicketId(safeTickets[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setErrorMsg(err?.message || 'Failed to load tickets');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadTicketTimeData = async (ticketId: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [listRes, summaryRes] = await Promise.all([
        apiFetch<TimeEntry[]>(`/time-tracking/tickets/${ticketId}`),
        apiFetch<EffortSummary>(`/time-tracking/tickets/${ticketId}/summary`),
      ]);
      setEntries(Array.isArray(listRes) ? listRes : []);
      setSummary(summaryRes);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed to load time entries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof selectedTicketId === 'number') {
      void loadTicketTimeData(selectedTicketId);
    }
  }, [selectedTicketId]);

  const handleLogTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof selectedTicketId !== 'number') return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<TimeEntry>('/time-tracking', {
        method: 'POST',
        body: JSON.stringify({
          ticket_id: selectedTicketId,
          hours_spent: Number(form.hours_spent),
          activity_type: form.activity_type,
          description: form.description.trim() || null,
        }),
      });
      setShowLogModal(false);
      setForm({ hours_spent: '1', activity_type: 'RESEARCH', description: '' });
      setSuccessMsg('Time entry logged.');
      await loadTicketTimeData(selectedTicketId);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to log time');
    }
  };

  const columns: Column<TimeEntry>[] = [
    {
      key: 'ticket_number',
      header: 'Ticket Number',
      render: (t) => <span className="font-semibold text-indigo-600">{t.ticket_number}</span>,
    },
    { key: 'user_name', header: 'Support Agent' },
    { key: 'activity_type', header: 'Activity Type' },
    {
      key: 'hours_spent',
      header: 'Hours Spent',
      render: (t) => <span className="font-bold text-slate-800">{t.hours_spent} hrs</span>,
    },
    { key: 'description', header: 'Work Details' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Clock className="h-6 w-6 text-indigo-600" /> Time Tracking &amp; Effort Billing
          </h1>
          <p className="text-sm text-slate-500">
            Track hours spent by support engineers across incident resolution activities.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Select ticket for time tracking"
            value={selectedTicketId}
            onChange={(e) => setSelectedTicketId(e.target.value ? Number(e.target.value) : '')}
            className="px-3 py-2 rounded-xl border border-border bg-surface text-xs font-medium"
          >
            {tickets.length === 0 ? (
              <option value="">No tickets available</option>
            ) : (
              tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.ticket_number} — {t.title}
                </option>
              ))
            )}
          </select>

          {canLogTime && typeof selectedTicketId === 'number' && (
            <button
              type="button"
              onClick={() => setShowLogModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Log Time
            </button>
          )}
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

      {successMsg && (
        <div
          role="status"
          className="flex items-center space-x-2 px-4 py-3 rounded-xl border border-success/30 bg-success-light text-success-dark text-xs font-medium"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-surface p-4 rounded-xl border border-border">
            <span className="text-xs text-text-tertiary">Total Effort</span>
            <p className="text-xl font-bold text-text-primary mt-1">{summary.total_hours} hrs</p>
          </div>
          <div className="bg-surface p-4 rounded-xl border border-border">
            <span className="text-xs text-text-tertiary">Logged Entries</span>
            <p className="text-xl font-bold text-text-primary mt-1">{summary.entry_count}</p>
          </div>
          <div className="bg-surface p-4 rounded-xl border border-border">
            <span className="text-xs text-text-tertiary">By Activity</span>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {Object.entries(summary.by_activity).map(([act, hrs]) => (
                <span
                  key={act}
                  className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[11px] font-semibold"
                >
                  {act}: {hrs}h
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading logged time entries...</div>
      ) : (
        <DataTable columns={columns} data={entries} />
      )}

      <Modal isOpen={showLogModal} onClose={() => setShowLogModal(false)} title="Log Time Entry">
        <form onSubmit={handleLogTime} className="p-6 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="time-hours" className="block font-semibold text-text-secondary mb-1">
                Hours Spent
              </label>
              <input
                id="time-hours"
                type="number"
                step="0.25"
                min="0.25"
                max="24"
                required
                value={form.hours_spent}
                onChange={(e) => setForm({ ...form, hours_spent: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
              />
            </div>
            <div>
              <label htmlFor="time-activity" className="block font-semibold text-text-secondary mb-1">
                Activity Type
              </label>
              <select
                id="time-activity"
                value={form.activity_type}
                onChange={(e) => setForm({ ...form, activity_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
              >
                <option value="RESEARCH">RESEARCH</option>
                <option value="DEVELOPMENT">DEVELOPMENT</option>
                <option value="DEPLOYMENT">DEPLOYMENT</option>
                <option value="CUSTOMER_CALL">CUSTOMER_CALL</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="time-desc" className="block font-semibold text-text-secondary mb-1">
              Work Description
            </label>
            <textarea
              id="time-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => setShowLogModal(false)}
              className="px-4 py-2 rounded-xl border border-border font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
            >
              Save Time Entry
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
