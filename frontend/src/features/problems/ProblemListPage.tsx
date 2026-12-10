import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { Problem } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import {
  AlertOctagon,
  Plus,
  Search,
  Pencil,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

export function ProblemListPage() {
  const [problems, setProblems] = useState<Problem[]>([]);
  const [knownErrorQuery, setKnownErrorQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    impact: 'MEDIUM',
  });

  const [editingProblem, setEditingProblem] = useState<Problem | null>(null);
  const [rcaForm, setRcaForm] = useState({
    root_cause: '',
    workaround: '',
    status: 'INVESTIGATING',
  });

  const loadProblems = async (queryText: string = knownErrorQuery) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const trimmed = queryText.trim();
      const endpoint =
        trimmed.length >= 2
          ? `/problems/known-errors?q=${encodeURIComponent(trimmed)}`
          : '/problems';
      const data = await apiFetch<Problem[]>(endpoint);
      setProblems(data || []);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed to load problem records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProblems('');
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadProblems(knownErrorQuery);
  };

  const handleCreateProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<Problem>('/problems', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      setShowCreateModal(false);
      setCreateForm({ title: '', description: '', impact: 'MEDIUM' });
      setSuccessMsg('Problem record created.');
      await loadProblems();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create problem');
    }
  };

  const openEditRCA = (p: Problem) => {
    setEditingProblem(p);
    setRcaForm({
      root_cause: p.root_cause || '',
      workaround: p.workaround || '',
      status: p.status,
    });
  };

  const handleSaveRCA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProblem) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<Problem>(`/problems/${editingProblem.id}`, {
        method: 'PUT',
        body: JSON.stringify(rcaForm),
      });
      setSuccessMsg(`Updated RCA for ${editingProblem.problem_number}.`);
      setEditingProblem(null);
      await loadProblems();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update problem RCA');
    }
  };

  const columns: Column<Problem>[] = [
    {
      key: 'problem_number',
      header: 'PRB Number',
      render: (p) => (
        <span className="font-semibold text-rose-600 dark:text-rose-400">{p.problem_number}</span>
      ),
    },
    { key: 'title', header: 'Problem Overview' },
    {
      key: 'impact',
      header: 'Impact',
      render: (p) => (
        <span className="px-2 py-0.5 rounded text-xs font-bold bg-rose-100 text-rose-800">
          {p.impact}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
          {p.status}
        </span>
      ),
    },
    { key: 'owner_name', header: 'Problem Owner' },
    {
      key: 'actions',
      header: 'RCA',
      sortable: false,
      render: (p) => (
        <button
          type="button"
          aria-label={`Edit RCA for ${p.problem_number}`}
          onClick={() => openEditRCA(p)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border text-[11px] font-semibold hover:bg-surface-subtle"
        >
          <Pencil className="w-3 h-3" /> Edit RCA
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <AlertOctagon className="h-6 w-6 text-rose-600" /> ITIL Problem Management
          </h1>
          <p className="text-sm text-slate-500">
            Investigate root causes, record workarounds, and minimize recurring incidents.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm px-4 py-2.5 rounded-xl shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" /> Log Problem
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

      <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-text-tertiary" />
          <input
            type="text"
            aria-label="Search known errors"
            placeholder="Search known errors & workarounds (min 2 chars)..."
            value={knownErrorQuery}
            onChange={(e) => setKnownErrorQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-surface text-xs"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl border border-border bg-surface text-xs font-semibold hover:bg-surface-subtle"
        >
          Search Known Errors
        </button>
      </form>

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading problem tickets...</div>
      ) : (
        <DataTable columns={columns} data={problems} />
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Log New Problem"
      >
        <form onSubmit={handleCreateProblem} className="p-6 space-y-3 text-xs">
          <div>
            <label htmlFor="prb-title" className="block font-semibold text-text-secondary mb-1">
              Problem Title
            </label>
            <input
              id="prb-title"
              type="text"
              required
              value={createForm.title}
              onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="prb-desc" className="block font-semibold text-text-secondary mb-1">
              Symptom Description
            </label>
            <textarea
              id="prb-desc"
              rows={3}
              required
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="prb-impact" className="block font-semibold text-text-secondary mb-1">
              Impact Level
            </label>
            <select
              id="prb-impact"
              value={createForm.impact}
              onChange={(e) => setCreateForm({ ...createForm, impact: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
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
              className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700"
            >
              Create Problem
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editingProblem)}
        onClose={() => setEditingProblem(null)}
        title={`Update RCA — ${editingProblem?.problem_number ?? ''}`}
      >
        <form onSubmit={handleSaveRCA} className="p-6 space-y-3 text-xs">
          <div>
            <label htmlFor="rca-cause" className="block font-semibold text-text-secondary mb-1">
              Root Cause
            </label>
            <textarea
              id="rca-cause"
              rows={2}
              value={rcaForm.root_cause}
              onChange={(e) => setRcaForm({ ...rcaForm, root_cause: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="rca-workaround" className="block font-semibold text-text-secondary mb-1">
              Workaround
            </label>
            <textarea
              id="rca-workaround"
              rows={2}
              value={rcaForm.workaround}
              onChange={(e) => setRcaForm({ ...rcaForm, workaround: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="rca-status" className="block font-semibold text-text-secondary mb-1">
              Status
            </label>
            <select
              id="rca-status"
              value={rcaForm.status}
              onChange={(e) => setRcaForm({ ...rcaForm, status: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            >
              <option value="INVESTIGATING">INVESTIGATING</option>
              <option value="KNOWN_ERROR">KNOWN_ERROR</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => setEditingProblem(null)}
              className="px-4 py-2 rounded-xl border border-border font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700"
            >
              Save RCA
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
