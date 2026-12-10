import React, { useEffect, useState } from 'react';
import { api, apiFetch } from '../../services/api';
import { Contract, Vendor } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/utils';
import { FileText, Plus, AlertTriangle, Clock } from 'lucide-react';

const STATUS_BADGE_MAP: Record<string, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  RENEWAL_PENDING: 'bg-amber-100 text-amber-800',
  EXPIRED: 'bg-rose-100 text-rose-800',
  TERMINATED: 'bg-slate-200 text-slate-700',
  DRAFT: 'bg-slate-100 text-slate-700',
};

export function ContractListPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [contractNumber, setContractNumber] = useState('');
  const [title, setTitle] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [contractType, setContractType] = useState<Contract['contract_type']>('SLA_SUPPORT');
  const [annualCost, setAnnualCost] = useState('0');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [autoRenew, setAutoRenew] = useState(false);

  const loadContracts = async (onlyExpiring: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const data = onlyExpiring
        ? await apiFetch<Contract[]>('/contracts/expiring?days=30')
        : await api.getContracts();
      setContracts(data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load contracts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContracts(expiringOnly);
  }, [expiringOnly]);

  const openCreateModal = async () => {
    setFormError(null);
    setContractNumber('');
    setTitle('');
    setVendorId('');
    setContractType('SLA_SUPPORT');
    setAnnualCost('0');
    setStartDate('');
    setEndDate('');
    setAutoRenew(false);
    setIsModalOpen(true);

    if (vendors.length === 0) {
      try {
        const vendorList = await api.getVendors();
        setVendors(vendorList || []);
        if (vendorList && vendorList.length > 0) {
          setVendorId(String(vendorList[0].id));
        }
      } catch {
        setFormError('Failed to load vendor directory');
      }
    } else if (vendors.length > 0) {
      setVendorId(String(vendors[0].id));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractNumber.trim() || !title.trim() || !vendorId || !startDate || !endDate) {
      setFormError('Please fill in all required contract fields.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await api.createContract({
        contract_number: contractNumber.trim(),
        title: title.trim(),
        vendor_id: Number(vendorId),
        contract_type: contractType,
        annual_cost: Number(annualCost) || 0,
        start_date: new Date(`${startDate}T00:00:00Z`).toISOString(),
        end_date: new Date(`${endDate}T23:59:59Z`).toISOString(),
        auto_renew: autoRenew,
      });
      setIsModalOpen(false);
      await loadContracts(expiringOnly);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to create contract');
    } finally {
      setSubmitting(false);
    }
  };

  const totalAnnualCost = contracts.reduce((sum, c) => sum + (Number(c.annual_cost) || 0), 0);
  const autoRenewCount = contracts.filter((c) => c.auto_renew).length;

  const columns: Column<Contract>[] = [
    {
      key: 'contract_number',
      header: 'Contract #',
      render: (c) => <span className="font-semibold text-indigo-600">{c.contract_number}</span>,
    },
    { key: 'title', header: 'Contract Title' },
    { key: 'vendor_name', header: 'Vendor', render: (c) => <span>{c.vendor_name || `Vendor #${c.vendor_id}`}</span> },
    { key: 'contract_type', header: 'Type' },
    {
      key: 'annual_cost',
      header: 'Annual Cost',
      render: (c) => (
        <span className="font-bold text-slate-800 dark:text-slate-200">
          ${c.annual_cost ? c.annual_cost.toLocaleString() : 0}
        </span>
      ),
    },
    {
      key: 'end_date',
      header: 'Expiration',
      render: (c) => <span className="text-xs text-slate-600 dark:text-slate-300">{formatDate(c.end_date)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            STATUS_BADGE_MAP[c.status] || 'bg-slate-100 text-slate-700'
          }`}
        >
          {c.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileText className="h-6 w-6 text-indigo-600" /> Maintenance &amp; Support Contracts
          </h1>
          <p className="text-sm text-slate-500">
            Track enterprise vendor SLAs, warranty renewals, and support contract terms.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setExpiringOnly(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                !expiringOnly ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              All Contracts
            </button>
            <button
              type="button"
              onClick={() => setExpiringOnly(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 ${
                expiringOnly ? 'bg-amber-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Clock className="h-3.5 w-3.5" /> Expiring Within 30d
            </button>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              <Plus className="h-4 w-4" /> New Contract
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface rounded-xl border border-border p-4">
          <p className="text-xs font-semibold text-text-tertiary uppercase">Contracts Shown</p>
          <p className="text-2xl font-bold text-text-primary mt-1">{contracts.length}</p>
        </div>
        <div className="bg-surface rounded-xl border border-border p-4">
          <p className="text-xs font-semibold text-text-tertiary uppercase">Annual Spend</p>
          <p className="text-2xl font-bold text-text-primary mt-1">${totalAnnualCost.toLocaleString()}</p>
        </div>
        <div className="bg-surface rounded-xl border border-border p-4">
          <p className="text-xs font-semibold text-text-tertiary uppercase">Auto-Renew Enabled</p>
          <p className="text-2xl font-bold text-text-primary mt-1">{autoRenewCount}</p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading support contracts...</div>
      ) : contracts.length === 0 ? (
        <div className="py-12 text-center bg-surface rounded-xl border border-border text-sm text-text-secondary">
          {expiringOnly ? 'No contracts expiring within the next 30 days.' : 'No maintenance or support contracts found.'}
        </div>
      ) : (
        <DataTable columns={columns} data={contracts} />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="New Support Contract"
        subtitle="Register a vendor maintenance or SLA agreement"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="contract-number" className="block text-xs font-semibold text-text-secondary mb-1">
                Contract Number
              </label>
              <input
                id="contract-number"
                type="text"
                required
                value={contractNumber}
                onChange={(e) => setContractNumber(e.target.value)}
                placeholder="CNT-2026-001"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>

            <div>
              <label htmlFor="contract-type" className="block text-xs font-semibold text-text-secondary mb-1">
                Contract Type
              </label>
              <select
                id="contract-type"
                value={contractType}
                onChange={(e) => setContractType(e.target.value as Contract['contract_type'])}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              >
                <option value="SLA_SUPPORT">SLA Support</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="CLOUD_SERVICE">Cloud Service</option>
                <option value="LEASE">Lease</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="contract-title" className="block text-xs font-semibold text-text-secondary mb-1">
              Contract Title
            </label>
            <input
              id="contract-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="24x7 Enterprise Cloud Support"
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="contract-vendor" className="block text-xs font-semibold text-text-secondary mb-1">
                Vendor
              </label>
              <select
                id="contract-vendor"
                required
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              >
                <option value="">Select vendor...</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="contract-cost" className="block text-xs font-semibold text-text-secondary mb-1">
                Annual Cost (USD)
              </label>
              <input
                id="contract-cost"
                type="number"
                min="0"
                step="0.01"
                value={annualCost}
                onChange={(e) => setAnnualCost(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="contract-start" className="block text-xs font-semibold text-text-secondary mb-1">
                Start Date
              </label>
              <input
                id="contract-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>

            <div>
              <label htmlFor="contract-end" className="block text-xs font-semibold text-text-secondary mb-1">
                End Date
              </label>
              <input
                id="contract-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-text-secondary">
            <input
              type="checkbox"
              checked={autoRenew}
              onChange={(e) => setAutoRenew(e.target.checked)}
              className="rounded border-border"
            />
            Auto-renew contract upon expiration
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-border text-text-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Create Contract'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
