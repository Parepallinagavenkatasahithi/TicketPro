import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';
import { AuditLog } from '../../types';
import { Shield, Search, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDate } from '../../lib/utils';

const PAGE_SIZE = 25;
const RESOURCE_TYPES = ['', 'TICKET', 'USER', 'SETTING', 'APPROVAL', 'ASSET', 'CONTRACT'];

export const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [resourceType, setResourceType] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(0);

  const loadLogs = async (resType: string, act: string, pageNum: number) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.set('skip', String(pageNum * PAGE_SIZE));
    params.set('limit', String(PAGE_SIZE));
    if (resType) params.set('resource_type', resType);
    if (act.trim()) params.set('action', act.trim());

    try {
      const data = await apiFetch<AuditLog[]>(`/audit?${params.toString()}`);
      setLogs(data || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(resourceType, actionFilter, page);
  }, [resourceType, page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (page !== 0) {
      setPage(0);
    } else {
      loadLogs(resourceType, actionFilter, 0);
    }
  };

  const handleReset = () => {
    setResourceType('');
    setActionFilter('');
    if (page !== 0) {
      setPage(0);
    } else {
      loadLogs('', '', 0);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight flex items-center gap-2">
            <Shield className="h-6 w-6 text-indigo-600" /> Security Audit Logs
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Immutable audit trail recording security events, ticket state changes, and user actions
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-wrap items-end gap-3 bg-surface p-4 rounded-2xl border border-border"
      >
        <div>
          <label htmlFor="audit-resource-filter" className="block text-xs font-semibold text-text-secondary mb-1">
            Resource Type
          </label>
          <select
            id="audit-resource-filter"
            value={resourceType}
            onChange={(e) => {
              setResourceType(e.target.value);
              setPage(0);
            }}
            className="px-3 py-2 rounded-lg border border-border bg-surface text-xs text-text-primary"
          >
            {RESOURCE_TYPES.map((rt) => (
              <option key={rt || 'ALL'} value={rt}>
                {rt || 'All Resources'}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[200px]">
          <label htmlFor="audit-action-filter" className="block text-xs font-semibold text-text-secondary mb-1">
            Action
          </label>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-text-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="audit-action-filter"
              type="text"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              placeholder="e.g. LOGIN_SUCCESS, TICKET_UPDATED"
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-border bg-surface text-xs text-text-primary"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Apply Filters
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-border text-text-secondary hover:bg-surface-subtle"
          >
            Reset
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-surface rounded-2xl border border-border shadow-card overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-xs text-text-tertiary">Loading security audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-xs text-text-secondary">
            No audit log entries match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-text-tertiary font-semibold uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Timestamp</th>
                  <th scope="col" className="px-5 py-3.5">Actor</th>
                  <th scope="col" className="px-5 py-3.5">Action</th>
                  <th scope="col" className="px-5 py-3.5">Resource Type</th>
                  <th scope="col" className="px-5 py-3.5">Resource ID</th>
                  <th scope="col" className="px-5 py-3.5">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-text-primary">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-surface-subtle/80 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-text-secondary">{formatDate(l.created_at)}</td>
                    <td className="px-5 py-3.5 font-bold text-text-primary">{l.actor_name || 'System'}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-brand-50 text-brand-700 border border-brand-200">
                        {l.action}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-text-secondary">{l.resource_type}</td>
                    <td className="px-5 py-3.5 font-bold text-brand-600">{l.resource_id || 'N/A'}</td>
                    <td className="px-5 py-3.5 text-text-tertiary">{l.ip_address || '127.0.0.1'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between px-5 py-3 border-t border-border bg-surface-subtle/40 text-xs text-text-secondary">
          <span>Page {page + 1}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-surface font-semibold disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <button
              type="button"
              disabled={logs.length < PAGE_SIZE || loading}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-surface font-semibold disabled:opacity-50"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
