import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { User, Department } from '../../types';
import {
  Search,
  UserPlus,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Pencil,
  X,
} from 'lucide-react';
import { formatDate } from '../../lib/utils';

interface EmployeeFormState {
  email: string;
  password: string;
  full_name: string;
  job_title: string;
  role_name: string;
  department_id: string;
}

const emptyForm: EmployeeFormState = {
  email: '',
  password: '',
  full_name: '',
  job_title: '',
  role_name: 'EMPLOYEE',
  department_id: '',
};

export const EmployeeListPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('employee.manage');

  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState<EmployeeFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const queryParts = [];
      if (search) queryParts.push(`search=${encodeURIComponent(search)}`);
      if (roleFilter) queryParts.push(`role=${encodeURIComponent(roleFilter)}`);
      if (deptFilter) queryParts.push(`department_id=${deptFilter}`);
      const qs = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';

      const [uRes, dRes] = await Promise.all([
        apiFetch<User[]>(`/users${qs}`),
        apiFetch<Department[]>('/departments'),
      ]);
      setUsers(uRes || []);
      setDepartments(dRes || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchUsers();
  }, [roleFilter, deptFilter]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setForm({
      email: u.email,
      password: '',
      full_name: u.full_name,
      job_title: u.job_title || '',
      role_name: u.role_name,
      department_id: u.department_id ? String(u.department_id) : '',
    });
    setShowModal(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (editingUser) {
        await apiFetch<User>(`/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            full_name: form.full_name,
            job_title: form.job_title || null,
            role_name: form.role_name,
            department_id: form.department_id ? Number(form.department_id) : null,
          }),
        });
        setSuccessMsg(`Updated employee "${form.full_name}".`);
      } else {
        await apiFetch<User>('/users', {
          method: 'POST',
          body: JSON.stringify({
            email: form.email,
            password: form.password,
            full_name: form.full_name,
            job_title: form.job_title || null,
            role_name: form.role_name,
            department_id: form.department_id ? Number(form.department_id) : null,
          }),
        });
        setSuccessMsg(`Created employee "${form.full_name}".`);
      }
      setShowModal(false);
      await fetchUsers();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save employee');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (target: User) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<User>(`/users/${target.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !target.is_active }),
      });
      setSuccessMsg(
        `${target.full_name} is now ${!target.is_active ? 'active' : 'inactive'}.`,
      );
      await fetchUsers();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update employee status');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">Employee Directory</h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Manage organization users, department assignments, and role permissions
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-600 shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            <span>New Employee</span>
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

      {/* Filter Toolbar */}
      <div className="bg-surface p-4 rounded-2xl border border-border shadow-card flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-3 text-text-tertiary" />
          <input
            type="text"
            aria-label="Search employees"
            placeholder="Search by name, email, employee ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
            className="w-full pl-9 pr-3 py-2 bg-surface-subtle border border-border rounded-xl text-xs focus:outline-none focus:border-brand"
          />
        </div>

        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 bg-surface-subtle border border-border rounded-xl text-xs text-text-secondary focus:outline-none"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">ADMIN</option>
          <option value="MANAGER">MANAGER</option>
          <option value="AGENT">AGENT</option>
          <option value="EMPLOYEE">EMPLOYEE</option>
        </select>

        <select
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-3 py-2 bg-surface-subtle border border-border rounded-xl text-xs text-text-secondary focus:outline-none"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {/* Employee Table */}
      <div className="bg-surface rounded-2xl border border-border shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-subtle border-b border-border text-text-tertiary font-semibold uppercase tracking-wider">
              <tr>
                <th scope="col" className="px-5 py-3.5">Employee ID</th>
                <th scope="col" className="px-5 py-3.5">Name &amp; Job Title</th>
                <th scope="col" className="px-5 py-3.5">Email</th>
                <th scope="col" className="px-5 py-3.5">Department</th>
                <th scope="col" className="px-5 py-3.5">Role</th>
                <th scope="col" className="px-5 py-3.5">Status</th>
                <th scope="col" className="px-5 py-3.5">Joined Date</th>
                {canManage && <th scope="col" className="px-5 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text-primary">
              {loading ? (
                <tr>
                  <td colSpan={canManage ? 8 : 7} className="px-5 py-8 text-center text-text-tertiary">
                    Loading employees...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 8 : 7} className="px-5 py-8 text-center text-text-tertiary">
                    No matching employees found.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-subtle/80 transition-colors">
                    <td className="px-5 py-3.5 font-bold text-brand-600">{u.employee_id}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-text-primary">{u.full_name}</div>
                      <div className="text-[10px] text-text-tertiary">{u.job_title || 'Employee'}</div>
                    </td>
                    <td className="px-5 py-3.5 text-text-secondary">{u.email}</td>
                    <td className="px-5 py-3.5">{u.department_name || 'IT'}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-brand-50 text-brand-700 border border-brand-200">
                        {u.role_name}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {u.is_active ? (
                        <span className="inline-flex items-center text-success-dark font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center text-danger-dark font-semibold">
                          <XCircle className="w-3.5 h-3.5 mr-1" /> Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-text-tertiary">{formatDate(u.created_at)}</td>
                    {canManage && (
                      <td className="px-5 py-3.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="inline-flex items-center px-2 py-1 rounded-lg border border-border text-[11px] font-semibold text-text-secondary hover:bg-surface-subtle"
                        >
                          <Pencil className="w-3 h-3 mr-1" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className={`inline-flex items-center px-2 py-1 rounded-lg text-[11px] font-semibold ${
                            u.is_active
                              ? 'bg-danger-light text-danger-dark hover:bg-danger/20'
                              : 'bg-success-light text-success-dark hover:bg-success/20'
                          }`}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="employee-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-surface rounded-2xl border border-border shadow-dropdown w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 id="employee-modal-title" className="text-base font-bold text-text-primary">
                {editingUser ? 'Edit Employee' : 'Add New Employee'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowModal(false)}
                className="text-text-tertiary hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="space-y-3 text-xs">
              {!editingUser && (
                <>
                  <div>
                    <label htmlFor="emp-email" className="block font-semibold text-text-secondary mb-1">
                      Work Email
                    </label>
                    <input
                      id="emp-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="emp-password" className="block font-semibold text-text-secondary mb-1">
                      Initial Password
                    </label>
                    <input
                      id="emp-password"
                      type="password"
                      required
                      minLength={8}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="emp-fullname" className="block font-semibold text-text-secondary mb-1">
                  Full Name
                </label>
                <input
                  id="emp-fullname"
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="emp-title" className="block font-semibold text-text-secondary mb-1">
                  Job Title
                </label>
                <input
                  id="emp-title"
                  type="text"
                  value={form.job_title}
                  onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="emp-role" className="block font-semibold text-text-secondary mb-1">
                    Role
                  </label>
                  <select
                    id="emp-role"
                    value={form.role_name}
                    onChange={(e) => setForm({ ...form, role_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                  >
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="AGENT">AGENT</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="emp-dept" className="block font-semibold text-text-secondary mb-1">
                    Department
                  </label>
                  <select
                    id="emp-dept"
                    value={form.department_id}
                    onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-border text-text-secondary font-semibold hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-brand text-white font-semibold hover:bg-brand-600 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingUser ? 'Save Changes' : 'Create Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
