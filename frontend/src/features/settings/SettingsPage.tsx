import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { Check, AlertCircle, Settings, Share2 } from 'lucide-react';

export interface SystemSettingItem {
  id: number;
  key: string;
  value: string | null;
  description: string | null;
  category: string;
  updated_at: string;
}

export interface IntegrationItem {
  id: number;
  name: string;
  type: string;
  config_json: string | null;
  is_active: boolean;
  last_synced_at: string | null;
}

export const SettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'general' | 'integrations'>('general');
  const [settings, setSettings] = useState<SystemSettingItem[]>([]);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [settingsData, integrationsData] = await Promise.all([
          apiFetch<SystemSettingItem[]>('/system/settings'),
          apiFetch<IntegrationItem[]>('/system/integrations'),
        ]);
        if (!active) return;
        const safeSettings = Array.isArray(settingsData) ? settingsData : [];
        const safeIntegrations = Array.isArray(integrationsData) ? integrationsData : [];
        setSettings(safeSettings);
        setIntegrations(safeIntegrations);
        const initialDrafts: Record<string, string> = {};
        for (const item of safeSettings) {
          initialDrafts[item.key] = item.value ?? '';
        }
        setDraftValues(initialDrafts);
      } catch (err: any) {
        if (!active) return;
        setErrorMsg(err?.message || 'Failed to load system settings');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadData();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveSetting = async (setting: SystemSettingItem) => {
    setSavingKey(setting.key);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await apiFetch<SystemSettingItem>(`/system/settings/${encodeURIComponent(setting.key)}`, {
        method: 'PUT',
        body: JSON.stringify({ value: draftValues[setting.key] ?? '' }),
      });
      setSettings((prev) => prev.map((item) => (item.key === setting.key ? updated : item)));
      setDraftValues((prev) => ({ ...prev, [setting.key]: updated.value ?? '' }));
      setSuccessMsg(`Saved setting "${setting.key}".`);
    } catch (err: any) {
      setErrorMsg(err?.message || `Failed to save setting "${setting.key}"`);
    } finally {
      setSavingKey(null);
    }
  };

  const handleToggleIntegration = async (integ: IntegrationItem) => {
    setTogglingId(integ.id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await apiFetch<IntegrationItem>(`/system/integrations/${integ.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          is_active: !integ.is_active,
          config_json: integ.config_json,
        }),
      });
      setIntegrations((prev) => prev.map((item) => (item.id === integ.id ? updated : item)));
      setSuccessMsg(`${updated.name} is now ${updated.is_active ? 'active' : 'inactive'}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || `Failed to update integration "${integ.name}"`);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary tracking-tight">System Settings &amp; Integrations</h1>
        <p className="text-xs text-text-secondary mt-0.5">
          Configure platform defaults, email provider, Slack/Teams webhooks, and routing options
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
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="bg-surface rounded-2xl border border-border shadow-card p-6 space-y-6">
        <div role="tablist" aria-label="Settings sections" className="flex border-b border-border pb-3 space-x-6">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'general'}
            onClick={() => setActiveTab('general')}
            className={`inline-flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider pb-2 border-b-2 ${
              activeTab === 'general' ? 'border-brand text-brand-600' : 'border-transparent text-text-tertiary'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>General Settings</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'integrations'}
            onClick={() => setActiveTab('integrations')}
            className={`inline-flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider pb-2 border-b-2 ${
              activeTab === 'integrations' ? 'border-brand text-brand-600' : 'border-transparent text-text-tertiary'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Webhook Integrations</span>
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-text-tertiary py-4">Loading configuration...</p>
        ) : activeTab === 'general' ? (
          settings.length === 0 ? (
            <p className="text-xs text-text-tertiary py-4">No system settings configured yet.</p>
          ) : (
            <div className="space-y-4 max-w-2xl text-xs">
              {settings.map((setting) => {
                const inputId = `setting-${setting.key}`;
                const isDirty = (draftValues[setting.key] ?? '') !== (setting.value ?? '');
                return (
                  <div
                    key={setting.id}
                    className="p-4 rounded-xl border border-border bg-surface-subtle space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor={inputId} className="block font-bold text-text-primary">
                        {setting.key}
                      </label>
                      <span className="px-2 py-0.5 rounded-full bg-surface text-text-tertiary border border-border text-[10px] font-semibold uppercase">
                        {setting.category}
                      </span>
                    </div>
                    {setting.description && (
                      <p className="text-[11px] text-text-tertiary">{setting.description}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <input
                        id={inputId}
                        type="text"
                        value={draftValues[setting.key] ?? ''}
                        onChange={(e) =>
                          setDraftValues((prev) => ({ ...prev, [setting.key]: e.target.value }))
                        }
                        className="flex-1 px-3 py-2 bg-surface border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/20"
                      />
                      <button
                        type="button"
                        disabled={savingKey === setting.key || !isDirty}
                        onClick={() => handleSaveSetting(setting)}
                        className="px-4 py-2 bg-brand text-white font-semibold rounded-xl hover:bg-brand-600 disabled:opacity-50"
                      >
                        {savingKey === setting.key ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : integrations.length === 0 ? (
          <p className="text-xs text-text-tertiary py-4">No integrations configured yet.</p>
        ) : (
          <div className="space-y-4 text-xs">
            {integrations.map((integ) => (
              <div
                key={integ.id}
                className="p-4 rounded-xl border border-border bg-surface-subtle flex items-center justify-between gap-4"
              >
                <div>
                  <p className="font-bold text-text-primary">{integ.name}</p>
                  <p className="text-text-tertiary text-[11px]">Type: {integ.type}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-1 rounded-full font-bold text-[10px] ${
                      integ.is_active
                        ? 'bg-success-light text-success-dark'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {integ.is_active ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                  <button
                    type="button"
                    disabled={togglingId === integ.id}
                    onClick={() => handleToggleIntegration(integ)}
                    className="px-3 py-1.5 rounded-lg border border-border bg-surface text-text-primary font-semibold hover:bg-surface-hover disabled:opacity-50"
                  >
                    {togglingId === integ.id
                      ? 'Updating...'
                      : integ.is_active
                      ? 'Disable'
                      : 'Enable'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
