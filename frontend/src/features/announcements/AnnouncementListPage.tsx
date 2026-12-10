import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Announcement } from '../../types';
import { Modal } from '../../components/ui/Modal';
import {
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { formatDate } from '../../lib/utils';

const emptyForm = {
  title: '',
  content: '',
  priority: 'NORMAL',
  target_audience: 'ALL',
  status: 'PUBLISHED',
};

export const AnnouncementListPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('announcements.create');

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAnnouncements = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<Announcement[]>('/announcements');
      setAnnouncements(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load announcements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnnouncements();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<Announcement>('/announcements', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowModal(false);
      setForm(emptyForm);
      setSuccessMsg('Announcement published.');
      await loadAnnouncements();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create announcement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch(`/announcements/${id}`, { method: 'DELETE' });
      setSuccessMsg('Announcement deleted.');
      await loadAnnouncements();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete announcement');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">Company Announcements</h1>
          <p className="text-xs text-text-secondary mt-0.5">
            System maintenance notices, IT policy updates, and operational bulletins
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-600 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Announcement</span>
          </button>
        )}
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
        <div className="py-12 text-center text-xs text-text-tertiary">Loading announcements...</div>
      ) : announcements.length === 0 ? (
        <div className="bg-surface p-12 rounded-2xl border border-border text-center text-xs text-text-tertiary">
          No announcements available right now.
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <div key={a.id} className="bg-surface p-6 rounded-2xl border border-border shadow-card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-3">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      a.priority === 'URGENT'
                        ? 'bg-danger-light text-danger-dark'
                        : a.priority === 'IMPORTANT'
                        ? 'bg-warning-light text-warning-dark'
                        : 'bg-brand-50 text-brand-700'
                    }`}
                  >
                    {a.priority}
                  </span>
                  <h3 className="text-base font-bold text-text-primary">{a.title}</h3>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-text-tertiary">{formatDate(a.created_at)}</span>
                  {canManage && (
                    <button
                      type="button"
                      aria-label={`Delete announcement ${a.id}`}
                      onClick={() => handleDelete(a.id)}
                      className="p-1.5 rounded-lg text-danger hover:bg-danger-light"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs text-text-secondary leading-relaxed whitespace-pre-line">{a.content}</p>

              <div className="flex items-center space-x-4 pt-3 border-t border-border text-xs text-text-tertiary">
                <span>
                  Published by: <strong className="text-text-secondary">{a.author_name}</strong>
                </span>
                <span>
                  Target: <strong className="text-text-secondary">{a.target_audience}</strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Publish Announcement"
      >
        <form onSubmit={handleCreate} className="p-6 space-y-3 text-xs">
          <div>
            <label htmlFor="ann-title" className="block font-semibold text-text-secondary mb-1">
              Title
            </label>
            <input
              id="ann-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="ann-content" className="block font-semibold text-text-secondary mb-1">
              Content
            </label>
            <textarea
              id="ann-content"
              rows={4}
              required
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ann-priority" className="block font-semibold text-text-secondary mb-1">
                Priority
              </label>
              <select
                id="ann-priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="IMPORTANT">IMPORTANT</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
            <div>
              <label htmlFor="ann-audience" className="block font-semibold text-text-secondary mb-1">
                Target Audience
              </label>
              <select
                id="ann-audience"
                value={form.target_audience}
                onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
              >
                <option value="ALL">ALL</option>
                <option value="IT">IT</option>
                <option value="AGENTS">AGENTS</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="px-4 py-2 rounded-xl border border-border font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-brand text-white font-semibold hover:bg-brand-600 disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
