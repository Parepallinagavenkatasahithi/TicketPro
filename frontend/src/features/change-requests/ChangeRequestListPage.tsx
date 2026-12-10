import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ChangeRequest } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import {
  GitPullRequest,
  Plus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

const emptyForm = {
  title: '',
  description: '',
  reason_for_change: '',
  impact_analysis: '',
  rollback_plan: '',
  category: 'STANDARD',
  risk_level: 'MEDIUM',
};

export function ChangeRequestListPage() {
  const { hasPermission } = useAuth();
  const canApproveCAB = hasPermission('approvals.manage');

  const [changes, setChanges] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadChanges = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<ChangeRequest[]>('/change-requests');
      setChanges(data || []);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed to load change requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadChanges();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<ChangeRequest>('/change-requests', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowCreateModal(false);
      setForm(emptyForm);
      setSuccessMsg('Change request submitted for CAB review.');
      await loadChanges();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit change request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (chgId: number, status: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<ChangeRequest>(`/change-requests/${chgId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setSuccessMsg(`Change request updated to ${status}.`);
      await loadChanges();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update change request status');
    }
  };

  const columns: Column<ChangeRequest>[] = [
    {
      key: 'change_number',
      header: 'CHG Number',
      render: (c) => (
        <span className="font-semibold text-purple-600 dark:text-purple-400">{c.change_number}</span>
      ),
    },
    { key: 'title', header: 'Change Title' },
    { key: 'category', header: 'Category' },
    {
      key: 'risk_level',
      header: 'Risk Level',
      render: (c) => (
        <span
          className={`px-2 py-0.5 rounded text-xs font-bold ${
            c.risk_level === 'CRITICAL'
              ? 'bg-red-100 text-red-800'
              : c.risk_level === 'HIGH'
              ? 'bg-orange-100 text-orange-800'
              : 'bg-blue-100 text-blue-800'
          }`}
        >
          {c.risk_level}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
          {c.status}
        </span>
      ),
    },
    { key: 'requester_name', header: 'Requester' },
    ...(canApproveCAB
      ? [
          {
            key: 'actions',
            header: 'CAB Decision',
            sortable: false,
            render: (c: ChangeRequest) => (
              <div className="flex items-center gap-1.5">
                {c.status !== 'APPROVED' && c.status !== 'SUCCESSFUL' && c.status !== 'REJECTED' && (
                  <button
                    type="button"
                    aria-label={`Approve ${c.change_number}`}
                    onClick={() => handleUpdateStatus(c.id, 'APPROVED')}
                    className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                  >
                    Approve
                  </button>
                )}
                {c.status === 'APPROVED' && (
                  <button
                    type="button"
                    aria-label={`Mark ${c.change_number} successful`}
                    onClick={() => handleUpdateStatus(c.id, 'SUCCESSFUL')}
                    className="px-2 py-1 rounded bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
                  >
                    Complete
                  </button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GitPullRequest className="h-6 w-6 text-purple-600" /> ITIL Change Management (CAB)
          </h1>
          <p className="text-sm text-slate-500">
            Plan, review, and authorize system deployments and infrastructure changes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm px-4 py-2.5 rounded-xl shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" /> New Change Request
        </button>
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

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading change requests...</div>
      ) : (
        <DataTable columns={columns} data={changes} />
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Submit Change Request"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreate} className="p-6 space-y-3 text-xs">
          <div>
            <label htmlFor="chg-title" className="block font-semibold text-text-secondary mb-1">
              Title
            </label>
            <input
              id="chg-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="chg-description" className="block font-semibold text-text-secondary mb-1">
              Technical Description
            </label>
            <textarea
              id="chg-description"
              rows={2}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="chg-reason" className="block font-semibold text-text-secondary mb-1">
              Reason for Change
            </label>
            <input
              id="chg-reason"
              type="text"
              required
              value={form.reason_for_change}
              onChange={(e) => setForm({ ...form, reason_for_change: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="chg-impact" className="block font-semibold text-text-secondary mb-1">
              Impact Analysis
            </label>
            <input
              id="chg-impact"
              type="text"
              required
              value={form.impact_analysis}
              onChange={(e) => setForm({ ...form, impact_analysis: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="chg-rollback" className="block font-semibold text-text-secondary mb-1">
              Rollback Plan
            </label>
            <input
              id="chg-rollback"
              type="text"
              required
              value={form.rollback_plan}
              onChange={(e) => setForm({ ...form, rollback_plan: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="chg-category" className="block font-semibold text-text-secondary mb-1">
                Category
              </label>
              <select
                id="chg-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
              >
                <option value="STANDARD">STANDARD</option>
                <option value="NORMAL">NORMAL</option>
                <option value="EMERGENCY">EMERGENCY</option>
                <option value="INFRASTRUCTURE">INFRASTRUCTURE</option>
              </select>
            </div>
            <div>
              <label htmlFor="chg-risk" className="block font-semibold text-text-secondary mb-1">
                Risk Level
              </label>
              <select
                id="chg-risk"
                value={form.risk_level}
                onChange={(e) => setForm({ ...form, risk_level: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 rounded-xl border border-border font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-purple-600 text-white font-semibold hover:bg-purple-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Change'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
