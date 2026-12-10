import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Department } from '../../types';
import { Modal } from '../../components/ui/Modal';
import {
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface DepartmentFormState {
  name: string;
  code: string;
  description: string;
}

const emptyForm: DepartmentFormState = {
  name: '',
  code: '',
  description: '',
};

export const DepartmentListPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('department.manage');

  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [form, setForm] = useState<DepartmentFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadDepartments = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<Department[]>('/departments');
      setDepartments(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load departments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDepartments();
  }, []);

  const openCreateModal = () => {
    setEditingDept(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (dept: Department) => {
    setEditingDept(dept);
    setForm({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || null,
      };
      if (editingDept) {
        await apiFetch<Department>(`/departments/${editingDept.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setSuccessMsg(`Updated department "${payload.name}".`);
      } else {
        await apiFetch<Department>('/departments', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccessMsg(`Created department "${payload.name}".`);
      }
      setShowModal(false);
      await loadDepartments();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save department');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (dept: Department) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch(`/departments/${dept.id}`, { method: 'DELETE' });
      setSuccessMsg(`Deleted department "${dept.name}".`);
      await loadDepartments();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete department');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">Department Management</h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Organize support teams, department leads, and workload routing rules
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-600 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Department</span>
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
        <div className="py-12 text-center text-xs text-text-tertiary">Loading departments...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {departments.map((d) => (
            <div key={d.id} className="bg-surface p-5 rounded-2xl border border-border shadow-card space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-brand-50 text-brand-600 font-bold text-sm">
                    {d.code}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-text-primary">{d.name}</h3>
                    <p className="text-xs text-text-tertiary">Manager: {d.manager_name || 'Unassigned'}</p>
                  </div>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${d.name}`}
                      onClick={() => openEditModal(d)}
                      className="p-1.5 rounded-lg border border-border text-text-secondary hover:bg-surface-subtle"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${d.name}`}
                      onClick={() => handleDelete(d)}
                      className="p-1.5 rounded-lg text-danger hover:bg-danger-light"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <p className="text-xs text-text-secondary line-clamp-2">{d.description}</p>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border text-center text-xs">
                <div className="p-2 bg-surface-subtle rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-text-tertiary">Members</span>
                  <p className="text-sm font-bold text-text-primary mt-0.5">{d.member_count}</p>
                </div>
                <div className="p-2 bg-surface-subtle rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-text-tertiary">Open Tickets</span>
                  <p className="text-sm font-bold text-brand-600 mt-0.5">{d.open_ticket_count}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingDept ? 'Edit Department' : 'Create Department'}
      >
        <form onSubmit={handleSubmit} className="p-6 space-y-3 text-xs">
          <div>
            <label htmlFor="dept-name" className="block font-semibold text-text-secondary mb-1">
              Department Name
            </label>
            <input
              id="dept-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div>
            <label htmlFor="dept-code" className="block font-semibold text-text-secondary mb-1">
              Department Code
            </label>
            <input
              id="dept-code"
              type="text"
              required
              maxLength={10}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle uppercase"
            />
          </div>
          <div>
            <label htmlFor="dept-desc" className="block font-semibold text-text-secondary mb-1">
              Description
            </label>
            <textarea
              id="dept-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-border bg-surface-subtle"
            />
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
              {submitting ? 'Saving...' : editingDept ? 'Save Department' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
