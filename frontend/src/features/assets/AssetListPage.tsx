import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Asset } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import {
  HardDrive,
  Plus,
  CheckCircle2,
  Wrench,
  AlertCircle,
  Trash2,
} from 'lucide-react';

export function AssetListPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    asset_tag: '',
    name: '',
    category: 'HARDWARE',
    model_number: '',
    serial_number: '',
    status: 'IN_USE',
    location: '',
    purchase_cost: 0,
    vendor_name: '',
  });

  const loadAssets = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (categoryFilter) params.set('category', categoryFilter);
      if (statusFilter) params.set('status', statusFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const data = await apiFetch<Asset[]>(`/assets${qs}`);
      setAssets(data || []);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed to load assets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAssets();
  }, [categoryFilter, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<Asset>('/assets', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setShowCreateModal(false);
      setForm({
        asset_tag: '',
        name: '',
        category: 'HARDWARE',
        model_number: '',
        serial_number: '',
        status: 'IN_USE',
        location: '',
        purchase_cost: 0,
        vendor_name: '',
      });
      setSuccessMsg('Asset registered.');
      await loadAssets();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create asset');
    }
  };

  const handleStatusUpdate = async (assetId: number, status: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<Asset>(`/assets/${assetId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setSuccessMsg(`Asset updated to ${status}.`);
      await loadAssets();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update asset status');
    }
  };

  const handleDeleteAsset = async (assetId: number) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch(`/assets/${assetId}`, { method: 'DELETE' });
      setSuccessMsg('Asset removed.');
      await loadAssets();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete asset');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'IN_USE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircle2 className="w-3 h-3" /> In Use
          </span>
        );
      case 'IN_STOCK':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
            In Stock
          </span>
        );
      case 'UNDER_REPAIR':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            <Wrench className="w-3 h-3" /> Repair
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">
            {status}
          </span>
        );
    }
  };

  const columns: Column<Asset>[] = [
    {
      key: 'asset_tag',
      header: 'Asset Tag',
      render: (a) => <span className="font-semibold text-indigo-600 dark:text-indigo-400">{a.asset_tag}</span>,
    },
    { key: 'name', header: 'Device Name' },
    { key: 'category', header: 'Category' },
    {
      key: 'model_number',
      header: 'Model / Serial',
      render: (a) => (
        <span className="text-xs text-slate-500">
          {a.model_number || 'N/A'} ({a.serial_number || 'N/A'})
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) =>
        canManage ? (
          <select
            aria-label={`Status for ${a.asset_tag}`}
            value={a.status}
            onChange={(e) => handleStatusUpdate(a.id, e.target.value)}
            className="px-2 py-1 rounded-lg border border-border bg-surface-subtle text-xs font-semibold"
          >
            <option value="IN_USE">IN_USE</option>
            <option value="IN_STOCK">IN_STOCK</option>
            <option value="UNDER_REPAIR">UNDER_REPAIR</option>
            <option value="RETIRED">RETIRED</option>
          </select>
        ) : (
          getStatusBadge(a.status)
        ),
    },
    { key: 'location', header: 'Location', render: (a) => a.location || 'HQ Main' },
    {
      key: 'purchase_cost',
      header: 'Cost',
      render: (a) => (a.purchase_cost ? `$${a.purchase_cost.toLocaleString()}` : '—'),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: 'Actions',
            sortable: false,
            render: (a: Asset) => (
              <button
                type="button"
                aria-label={`Delete ${a.asset_tag}`}
                onClick={() => handleDeleteAsset(a.id)}
                className="p-1.5 rounded-lg text-danger hover:bg-danger-light"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <HardDrive className="h-6 w-6 text-indigo-600" /> IT Asset Management (CMDB)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track company hardware, software licenses, lifecycle status, and cost allocation.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm px-4 py-2.5 rounded-xl shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" /> Register Asset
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

      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filter assets by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border bg-surface text-xs font-medium"
        >
          <option value="">All Categories</option>
          <option value="HARDWARE">HARDWARE</option>
          <option value="SOFTWARE">SOFTWARE</option>
          <option value="NETWORK">NETWORK</option>
          <option value="PERIPHERAL">PERIPHERAL</option>
        </select>

        <select
          aria-label="Filter assets by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border bg-surface text-xs font-medium"
        >
          <option value="">All Statuses</option>
          <option value="IN_USE">IN_USE</option>
          <option value="IN_STOCK">IN_STOCK</option>
          <option value="UNDER_REPAIR">UNDER_REPAIR</option>
          <option value="RETIRED">RETIRED</option>
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading IT assets...</div>
      ) : (
        <DataTable columns={columns} data={assets} searchPlaceholder="Search asset tag, serial number, model..." />
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Register New IT Asset"
      >
        <form onSubmit={handleCreate} className="p-6 space-y-4 text-sm">
          <div>
            <label htmlFor="asset-tag" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Asset Tag
            </label>
            <input
              id="asset-tag"
              type="text"
              required
              placeholder="AST-2026-001"
              value={form.asset_tag}
              onChange={(e) => setForm({ ...form, asset_tag: e.target.value })}
              className="w-full p-2.5 border rounded-lg dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="asset-name" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Device Name
            </label>
            <input
              id="asset-name"
              type="text"
              required
              placeholder="Dell XPS 15 Developer Workstation"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full p-2.5 border rounded-lg dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="asset-category" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="asset-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full p-2.5 border rounded-lg dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
              >
                <option value="HARDWARE">HARDWARE</option>
                <option value="SOFTWARE">SOFTWARE</option>
                <option value="NETWORK">NETWORK</option>
                <option value="PERIPHERAL">PERIPHERAL</option>
              </select>
            </div>
            <div>
              <label htmlFor="asset-cost" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Purchase Cost ($)
              </label>
              <input
                id="asset-cost"
                type="number"
                value={form.purchase_cost}
                onChange={(e) => setForm({ ...form, purchase_cost: Number(e.target.value) })}
                className="w-full p-2.5 border rounded-lg dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700"
            >
              Save Asset
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
