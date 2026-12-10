import React, { useEffect, useState } from 'react';
import { api, apiFetch } from '../../services/api';
import { EmailTemplate } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { Mail, Plus, Eye, AlertTriangle } from 'lucide-react';

interface PreviewResult {
  subject: string;
  body: string;
}

const DEFAULT_VARIABLES_JSON = JSON.stringify(
  {
    ticket_number: 'TKT-1001',
    title: 'VPN Connection Failure',
    recipient_name: 'Alex Morgan',
  },
  null,
  2
);

export function EmailTemplatesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [eventTrigger, setEventTrigger] = useState('TICKET_CREATED');
  const [subjectTemplate, setSubjectTemplate] = useState('');
  const [bodyTemplate, setBodyTemplate] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [previewTarget, setPreviewTarget] = useState<EmailTemplate | null>(null);
  const [variablesJson, setVariablesJson] = useState(DEFAULT_VARIABLES_JSON);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewOutput, setPreviewOutput] = useState<PreviewResult | null>(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getEmailTemplates();
      setTemplates(data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load email templates');
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setFormError(null);
    setName('');
    setEventTrigger('TICKET_CREATED');
    setSubjectTemplate('');
    setBodyTemplate('');
    setDescription('');
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !eventTrigger.trim() || !subjectTemplate.trim() || !bodyTemplate.trim()) {
      setFormError('All template fields are required.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await apiFetch<EmailTemplate>('/email-templates', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          event_trigger: eventTrigger.trim(),
          subject_template: subjectTemplate.trim(),
          body_template: bodyTemplate,
          description: description.trim() || undefined,
          is_active: true,
        }),
      });
      setCreateOpen(false);
      await loadTemplates();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to create email template');
    } finally {
      setSubmitting(false);
    }
  };

  const openPreviewModal = (tmpl: EmailTemplate) => {
    setPreviewTarget(tmpl);
    setVariablesJson(DEFAULT_VARIABLES_JSON);
    setPreviewError(null);
    setPreviewOutput(null);
  };

  const handleRenderPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewTarget) return;

    let parsedVariables: Record<string, unknown>;
    try {
      const parsed = JSON.parse(variablesJson);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setPreviewError('Variables must be a valid JSON object.');
        return;
      }
      parsedVariables = parsed as Record<string, unknown>;
    } catch {
      setPreviewError('Invalid JSON syntax in template variables.');
      return;
    }

    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const res = await apiFetch<PreviewResult>(`/email-templates/${previewTarget.id}/preview`, {
        method: 'POST',
        body: JSON.stringify({ variables: parsedVariables }),
      });
      setPreviewOutput(res);
    } catch (err: unknown) {
      setPreviewError(err instanceof Error ? err.message : 'Failed to render template preview');
    } finally {
      setPreviewLoading(false);
    }
  };

  const columns: Column<EmailTemplate>[] = [
    {
      key: 'name',
      header: 'Template Name',
      render: (t) => <span className="font-semibold text-indigo-600">{t.name}</span>,
    },
    {
      key: 'event_trigger',
      header: 'Event Trigger',
      render: (t) => (
        <span className="px-2 py-0.5 rounded text-xs font-mono bg-purple-100 text-purple-800">{t.event_trigger}</span>
      ),
    },
    { key: 'subject_template', header: 'Email Subject' },
    {
      key: 'is_active',
      header: 'Active',
      render: (t) =>
        t.is_active ? (
          <span className="text-emerald-600 font-bold">ACTIVE</span>
        ) : (
          <span className="text-slate-400">DISABLED</span>
        ),
    },
    {
      key: 'id',
      header: 'Actions',
      render: (t) => (
        <button
          type="button"
          onClick={() => openPreviewModal(t)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
        >
          <Eye className="h-3.5 w-3.5" /> Preview
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Mail className="h-6 w-6 text-indigo-600" /> Email Notification Templates
          </h1>
          <p className="text-sm text-slate-500">
            Customize automated notification emails for ticket events, SLA breaches, and approvals.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> New Template
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading notification templates...</div>
      ) : templates.length === 0 ? (
        <div className="py-12 text-center bg-surface rounded-xl border border-border text-sm text-text-secondary">
          No email notification templates found.
        </div>
      ) : (
        <DataTable columns={columns} data={templates} />
      )}

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Email Template"
        subtitle="Create a notification template with {{ variable }} placeholders"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tmpl-name" className="block text-xs font-semibold text-text-secondary mb-1">
                Template Name
              </label>
              <input
                id="tmpl-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ticket Escalation Alert"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>

            <div>
              <label htmlFor="tmpl-trigger" className="block text-xs font-semibold text-text-secondary mb-1">
                Event Trigger
              </label>
              <input
                id="tmpl-trigger"
                type="text"
                required
                value={eventTrigger}
                onChange={(e) => setEventTrigger(e.target.value)}
                placeholder="TICKET_CREATED"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm font-mono text-text-primary"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tmpl-subject" className="block text-xs font-semibold text-text-secondary mb-1">
              Subject Template
            </label>
            <input
              id="tmpl-subject"
              type="text"
              required
              value={subjectTemplate}
              onChange={(e) => setSubjectTemplate(e.target.value)}
              placeholder="[{{ ticket_number }}] {{ title }}"
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
            />
          </div>

          <div>
            <label htmlFor="tmpl-body" className="block text-xs font-semibold text-text-secondary mb-1">
              Body Template
            </label>
            <textarea
              id="tmpl-body"
              rows={4}
              required
              value={bodyTemplate}
              onChange={(e) => setBodyTemplate(e.target.value)}
              placeholder="<p>Hello {{ recipient_name }}, ticket {{ ticket_number }} was updated.</p>"
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm font-mono text-text-primary"
            />
          </div>

          <div>
            <label htmlFor="tmpl-desc" className="block text-xs font-semibold text-text-secondary mb-1">
              Description (optional)
            </label>
            <input
              id="tmpl-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-border text-text-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Create Template'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        title={`Preview: ${previewTarget?.name || ''}`}
        subtitle="Test HTML-escaped template substitution with sample payload variables"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleRenderPreview} className="space-y-4">
          {previewError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {previewError}
            </div>
          )}

          <div>
            <label htmlFor="tmpl-vars" className="block text-xs font-semibold text-text-secondary mb-1">
              Sample Variables (JSON)
            </label>
            <textarea
              id="tmpl-vars"
              rows={5}
              value={variablesJson}
              onChange={(e) => setVariablesJson(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs font-mono text-text-primary"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={previewLoading}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {previewLoading ? 'Rendering...' : 'Render Preview'}
            </button>
          </div>

          {previewOutput && (
            <div className="space-y-3 p-4 rounded-xl bg-surface-subtle border border-border">
              <div>
                <p className="text-[11px] font-semibold uppercase text-text-tertiary">Rendered Subject</p>
                <p className="text-sm font-semibold text-text-primary mt-0.5">{previewOutput.subject}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-text-tertiary">Escaped Body Output</p>
                <pre className="text-xs font-mono text-text-secondary whitespace-pre-wrap mt-1 bg-surface p-3 rounded-lg border border-border">
                  {previewOutput.body}
                </pre>
              </div>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
