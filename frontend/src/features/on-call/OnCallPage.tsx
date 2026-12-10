import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { OnCallRotation, OnCallShift, User } from '../../types';
import { Modal } from '../../components/ui/Modal';
import {
  Shield,
  UserCheck,
  Plus,
  AlertCircle,
  CheckCircle2,
  Radio,
} from 'lucide-react';

export function OnCallPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [rotations, setRotations] = useState<OnCallRotation[]>([]);
  const [activeShifts, setActiveShifts] = useState<OnCallShift[]>([]);
  const [agents, setAgents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [shiftForm, setShiftForm] = useState({
    rotation_id: '',
    user_id: '',
    start_at: '',
    end_at: '',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [rotData, activeData] = await Promise.all([
        apiFetch<OnCallRotation[]>('/on-call'),
        apiFetch<OnCallShift[]>('/on-call/active'),
      ]);
      const safeRots = Array.isArray(rotData) ? rotData : [];
      setRotations(safeRots);
      setActiveShifts(Array.isArray(activeData) ? activeData : []);
      if (safeRots.length > 0 && !shiftForm.rotation_id) {
        setShiftForm((prev) => ({ ...prev, rotation_id: String(safeRots[0].id) }));
      }
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed to load on-call schedules');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const openScheduleModal = async () => {
    setShowShiftModal(true);
    if (agents.length === 0) {
      try {
        const users = await apiFetch<User[]>('/users?role=AGENT');
        const safeUsers = Array.isArray(users) ? users : [];
        setAgents(safeUsers);
        if (safeUsers.length > 0 && !shiftForm.user_id) {
          setShiftForm((prev) => ({ ...prev, user_id: String(safeUsers[0].id) }));
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleScheduleShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<OnCallShift>('/on-call/shifts', {
        method: 'POST',
        body: JSON.stringify({
          rotation_id: Number(shiftForm.rotation_id),
          user_id: Number(shiftForm.user_id),
          start_at: new Date(shiftForm.start_at).toISOString(),
          end_at: new Date(shiftForm.end_at).toISOString(),
          notes: shiftForm.notes || null,
        }),
      });
      setShowShiftModal(false);
      setSuccessMsg('On-call shift scheduled.');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to schedule shift');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Shield className="h-6 w-6 text-emerald-600" /> On-Call Rotations &amp; Roster
          </h1>
          <p className="text-sm text-slate-500">
            24/7 Incident escalation rotas and automated active responder schedules.
          </p>
        </div>

        {canManage && rotations.length > 0 && (
          <button
            type="button"
            onClick={openScheduleModal}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm px-4 py-2.5 rounded-xl shadow-sm"
          >
            <Plus className="w-4 h-4" /> Schedule Shift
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

      {activeShifts.length > 0 && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            <Radio className="w-4 h-4" /> Active On-Call Responders Now
          </div>
          <div className="flex flex-wrap gap-2">
            {activeShifts.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-emerald-300 text-xs font-semibold text-emerald-900 dark:text-emerald-200"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                {s.override_user_name || s.primary_user_name || `User #${s.user_id}`}
              </span>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading on-call rosters...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {rotations.map((r) => (
            <div
              key={r.id}
              className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-800 dark:text-slate-200 text-base">{r.name}</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                  {r.is_active ? 'ACTIVE' : 'PAUSED'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Department: {r.department_name || 'IT Infrastructure'} • Rota: {r.rotation_type}
              </p>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Current &amp; Upcoming Shifts
                </h4>
                {r.shifts.length === 0 ? (
                  <p className="text-xs italic text-slate-400">No shifts scheduled for this week.</p>
                ) : (
                  r.shifts.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 text-emerald-600" />
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {s.primary_user_name || 'Primary Engineer'}
                        </span>
                      </div>
                      <span className="text-slate-500">
                        {new Date(s.start_at).toLocaleDateString()} -{' '}
                        {new Date(s.end_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={showShiftModal}
        onClose={() => setShowShiftModal(false)}
        title="Schedule On-Call Shift"
      >
        <form onSubmit={handleScheduleShift} className="p-6 space-y-3 text-xs">
          <div>
            <label htmlFor="shift-rotation" className="block font-semibold text-text-secondary mb-1">
              Rotation
            </label>
            <select
              id="shift-rotation"
              required
              value={shiftForm.rotation_id}
              onChange={(e) => setShiftForm({ ...shiftForm, rotation_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            >
              {rotations.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="shift-agent" className="block font-semibold text-text-secondary mb-1">
              Primary Responder
            </label>
            <select
              id="shift-agent"
              required
              value={shiftForm.user_id}
              onChange={(e) => setShiftForm({ ...shiftForm, user_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.full_name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="shift-start" className="block font-semibold text-text-secondary mb-1">
                Start Time
              </label>
              <input
                id="shift-start"
                type="datetime-local"
                required
                value={shiftForm.start_at}
                onChange={(e) => setShiftForm({ ...shiftForm, start_at: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
              />
            </div>
            <div>
              <label htmlFor="shift-end" className="block font-semibold text-text-secondary mb-1">
                End Time
              </label>
              <input
                id="shift-end"
                type="datetime-local"
                required
                value={shiftForm.end_at}
                onChange={(e) => setShiftForm({ ...shiftForm, end_at: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => setShowShiftModal(false)}
              className="px-4 py-2 rounded-xl border border-border font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
            >
              Save Shift
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
