import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ApprovalRequest } from '../../types';
import { Check, X, AlertCircle, CheckCircle2 } from 'lucide-react';

interface PendingDecisionState {
  stepId: number;
  stepNumber: number;
  ticketNumber: string;
  decision: 'APPROVED' | 'REJECTED';
}

export const ApprovalListPage: React.FC = () => {
  const { user } = useAuth();
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<PendingDecisionState | null>(null);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchApprovals = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<ApprovalRequest[]>('/approvals');
      setApprovals(data || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load approval requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchApprovals();
  }, []);

  const canDecideStep = (approverId: number): boolean => {
    if (!user) return false;
    return user.id === approverId || user.role_name === 'ADMIN';
  };

  const openDecisionModal = (
    stepId: number,
    stepNumber: number,
    ticketNumber: string,
    decision: 'APPROVED' | 'REJECTED',
  ) => {
    setPendingDecision({ stepId, stepNumber, ticketNumber, decision });
    setDecisionNotes('');
    setErrorMsg(null);
  };

  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDecision) return;

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const trimmedNotes = decisionNotes.trim() || `Decision: ${pendingDecision.decision}`;
      await apiFetch(`/approvals/steps/${pendingDecision.stepId}/decide`, {
        method: 'PUT',
        body: JSON.stringify({
          decision: pendingDecision.decision,
          notes: trimmedNotes,
        }),
      });
      setSuccessMsg(
        `Step ${pendingDecision.stepNumber} for ${pendingDecision.ticketNumber} marked as ${pendingDecision.decision}.`,
      );
      setPendingDecision(null);
      await fetchApprovals();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Decision failed');
      setPendingDecision(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary tracking-tight">Multi-step Approval Workflows</h1>
        <p className="text-xs text-text-secondary mt-0.5">
          Review pending privilege, software, and security authorization requests
        </p>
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

      <div className="space-y-4">
        {loading ? (
          <div className="bg-surface p-12 rounded-2xl border border-border text-center text-xs text-text-tertiary">
            Loading approval requests...
          </div>
        ) : approvals.length === 0 ? (
          <div className="bg-surface p-12 rounded-2xl border border-border text-center text-xs text-text-tertiary">
            No approval requests found in your inbox.
          </div>
        ) : (
          approvals.map((req) => (
            <div key={req.id} className="bg-surface p-5 rounded-2xl border border-border shadow-card space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-brand-600 mr-2">{req.ticket_number}</span>
                  <span className="text-sm font-bold text-text-primary">{req.title}</span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    req.status === 'APPROVED'
                      ? 'bg-success-light text-success-dark'
                      : req.status === 'REJECTED'
                      ? 'bg-danger-light text-danger-dark'
                      : 'bg-warning-light text-warning-dark'
                  }`}
                >
                  {req.status}
                </span>
              </div>

              <p className="text-xs text-text-secondary">{req.rationale || 'No rationale provided'}</p>

              <div className="pt-3 border-t border-border space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-text-tertiary">
                  Approval Steps
                </div>
                {req.steps.map((step) => (
                  <div
                    key={step.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-surface-subtle border border-border/60 text-xs"
                  >
                    <div>
                      <span className="font-bold text-text-primary">
                        Step {step.step_number}: {step.approver_name}
                      </span>
                      {step.decision_notes && (
                        <span className="text-text-tertiary ml-2">({step.decision_notes})</span>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          step.status === 'APPROVED'
                            ? 'bg-success-light text-success-dark'
                            : step.status === 'REJECTED'
                            ? 'bg-danger-light text-danger-dark'
                            : 'bg-warning-light text-warning-dark'
                        }`}
                      >
                        {step.status}
                      </span>
                      {step.status === 'PENDING' && canDecideStep(step.approver_id) && (
                        <div className="flex space-x-1">
                          <button
                            type="button"
                            aria-label={`Approve step ${step.step_number}`}
                            onClick={() =>
                              openDecisionModal(step.id, step.step_number, req.ticket_number, 'APPROVED')
                            }
                            className="p-1 rounded bg-success text-white hover:bg-success-dark"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Reject step ${step.step_number}`}
                            onClick={() =>
                              openDecisionModal(step.id, step.step_number, req.ticket_number, 'REJECTED')
                            }
                            className="p-1 rounded bg-danger text-white hover:bg-danger-dark"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {pendingDecision && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="decision-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-surface rounded-2xl border border-border shadow-dropdown w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 id="decision-modal-title" className="text-base font-bold text-text-primary">
                {pendingDecision.decision === 'APPROVED' ? 'Approve Request' : 'Reject Request'} (
                {pendingDecision.ticketNumber})
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setPendingDecision(null)}
                className="text-text-tertiary hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitDecision} className="space-y-4 text-xs">
              <div>
                <label htmlFor="decision-notes" className="block font-semibold text-text-secondary mb-1">
                  Decision Rationale {pendingDecision.decision === 'REJECTED' ? '(Required)' : '(Optional)'}
                </label>
                <textarea
                  id="decision-notes"
                  rows={3}
                  required={pendingDecision.decision === 'REJECTED'}
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  placeholder="Provide audit rationale for your decision..."
                  className="w-full p-3 rounded-xl border border-border bg-surface-subtle focus:outline-none focus:border-brand"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setPendingDecision(null)}
                  className="px-4 py-2 rounded-xl border border-border text-text-secondary font-semibold hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-4 py-2 rounded-xl text-white font-semibold disabled:opacity-50 ${
                    pendingDecision.decision === 'APPROVED'
                      ? 'bg-success hover:bg-success-dark'
                      : 'bg-danger hover:bg-danger-dark'
                  }`}
                >
                  {submitting
                    ? 'Submitting...'
                    : pendingDecision.decision === 'APPROVED'
                    ? 'Confirm Approval'
                    : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
