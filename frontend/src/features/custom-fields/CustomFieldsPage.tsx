import React, { useEffect, useState } from 'react';
import { api, apiFetch } from '../../services/api';
import { CustomField } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { Sliders, Plus, AlertTriangle } from 'lucide-react';

const ENTITIES: Array<CustomField['target_entity']> = ['TICKET', 'ASSET', 'CHANGE'];
const FIELD_TYPES: Array<CustomField['field_type']> = ['TEXT', 'NUMBER', 'SELECT', 'CHECKBOX', 'DATE'];

export function CustomFieldsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [targetEntity, setTargetEntity] = useState<CustomField['target_entity']>('TICKET');
  const [fields, setFields] = useState<CustomField[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [fieldKey, setFieldKey] = useState('');
  const [keyEdited, setKeyEdited] = useState(false);
  const [fieldType, setFieldType] = useState<CustomField['field_type']>('TEXT');
  const [modalEntity, setModalEntity] = useState<CustomField['target_entity']>('TICKET');
  const [optionsText, setOptionsText] = useState('');
  const [description, setDescription] = useState('');
  const [isRequired, setIsRequired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadFields = async (entity: CustomField['target_entity']) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCustomFields(entity);
      setFields(data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load custom fields');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFields(targetEntity);
  }, [targetEntity]);

  const openModal = () => {
    setFormError(null);
    setName('');
    setFieldKey('');
    setKeyEdited(false);
    setFieldType('TEXT');
    setModalEntity(targetEntity);
    setOptionsText('');
    setDescription('');
    setIsRequired(false);
    setModalOpen(true);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (!keyEdited) {
      setFieldKey(
        value
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
      );
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !fieldKey.trim()) {
      setFormError('Label and field key are required.');
      return;
    }

    let optionsJson: string | undefined;
    if (fieldType === 'SELECT') {
      const opts = optionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (opts.length === 0) {
        setFormError('Please provide at least one comma-separated option for SELECT fields.');
        return;
      }
      optionsJson = JSON.stringify(opts);
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await apiFetch<CustomField>('/custom-fields', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          field_key: fieldKey.trim(),
          field_type: fieldType,
          target_entity: modalEntity,
          is_required: isRequired,
          description: description.trim() || undefined,
          options_json: optionsJson,
        }),
      });
      setModalOpen(false);
      setTargetEntity(modalEntity);
      await loadFields(modalEntity);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to create custom field');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column<CustomField>[] = [
    {
      key: 'field_key',
      header: 'Field Key',
      render: (f) => <span className="font-mono text-xs text-indigo-600 font-semibold">{f.field_key}</span>,
    },
    { key: 'name', header: 'Label' },
    {
      key: 'field_type',
      header: 'Type',
      render: (f) => (
        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">{f.field_type}</span>
      ),
    },
    { key: 'target_entity', header: 'Entity' },
    {
      key: 'is_required',
      header: 'Required',
      render: (f) =>
        f.is_required ? (
          <span className="text-emerald-600 font-bold">YES</span>
        ) : (
          <span className="text-slate-400">NO</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sliders className="h-6 w-6 text-indigo-600" /> Dynamic Custom Fields Engine
          </h1>
          <p className="text-sm text-slate-500">
            Configure dynamic custom form fields and attributes for tickets, assets, and changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900">
            {ENTITIES.map((entity) => (
              <button
                key={entity}
                type="button"
                onClick={() => setTargetEntity(entity)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  targetEntity === entity ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {entity}
              </button>
            ))}
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> New Custom Field
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading custom fields...</div>
      ) : fields.length === 0 ? (
        <div className="py-12 text-center bg-surface rounded-xl border border-border text-sm text-text-secondary">
          No custom fields configured for {targetEntity}.
        </div>
      ) : (
        <DataTable columns={columns} data={fields} />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Custom Field"
        subtitle="Define schema attributes enforced during ticket, asset, or change updates"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cf-label" className="block text-xs font-semibold text-text-secondary mb-1">
                Field Label
              </label>
              <input
                id="cf-label"
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Cost Center"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>

            <div>
              <label htmlFor="cf-key" className="block text-xs font-semibold text-text-secondary mb-1">
                Field Key
              </label>
              <input
                id="cf-key"
                type="text"
                required
                value={fieldKey}
                onChange={(e) => {
                  setKeyEdited(true);
                  setFieldKey(e.target.value);
                }}
                placeholder="cost_center"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm font-mono text-text-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cf-type" className="block text-xs font-semibold text-text-secondary mb-1">
                Field Type
              </label>
              <select
                id="cf-type"
                value={fieldType}
                onChange={(e) => setFieldType(e.target.value as CustomField['field_type'])}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              >
                {FIELD_TYPES.map((ft) => (
                  <option key={ft} value={ft}>
                    {ft}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cf-entity" className="block text-xs font-semibold text-text-secondary mb-1">
                Target Entity
              </label>
              <select
                id="cf-entity"
                value={modalEntity}
                onChange={(e) => setModalEntity(e.target.value as CustomField['target_entity'])}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              >
                {ENTITIES.map((en) => (
                  <option key={en} value={en}>
                    {en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {fieldType === 'SELECT' && (
            <div>
              <label htmlFor="cf-options" className="block text-xs font-semibold text-text-secondary mb-1">
                Select Options (comma-separated)
              </label>
              <input
                id="cf-options"
                type="text"
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
                placeholder="Production, Staging, Dev"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
          )}

          <div>
            <label htmlFor="cf-desc" className="block text-xs font-semibold text-text-secondary mb-1">
              Description (optional)
            </label>
            <input
              id="cf-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-text-secondary">
            <input
              type="checkbox"
              checked={isRequired}
              onChange={(e) => setIsRequired(e.target.checked)}
              className="rounded border-border"
            />
            Required field
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-border text-text-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Create Field'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
