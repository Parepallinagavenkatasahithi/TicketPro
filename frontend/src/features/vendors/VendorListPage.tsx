import React, { useEffect, useState } from 'react';
import { api, apiFetch } from '../../services/api';
import { Vendor, SoftwareLicense } from '../../types';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { Building2, Key, Plus, AlertTriangle } from 'lucide-react';

export function VendorListPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [licenses, setLicenses] = useState<SoftwareLicense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'vendors' | 'licenses'>('vendors');

  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [vendorName, setVendorName] = useState('');
  const [vendorCode, setVendorCode] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [vendorRating, setVendorRating] = useState('5');

  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [licVendorId, setLicVendorId] = useState('');
  const [softwareName, setSoftwareName] = useState('');
  const [licenseType, setLicenseType] = useState<SoftwareLicense['license_type']>('SUBSCRIPTION');
  const [totalSeats, setTotalSeats] = useState('10');
  const [costPerSeat, setCostPerSeat] = useState('0');

  const [submitting, setSubmitting] = useState(false);
  const [allocatingId, setAllocatingId] = useState<number | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [v, l] = await Promise.all([api.getVendors(), api.getSoftwareLicenses()]);
      setVendors(v || []);
      setLicenses(l || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load vendor records');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim() || !vendorCode.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.createVendor({
        name: vendorName.trim(),
        code: vendorCode.trim().toUpperCase(),
        contact_name: contactName.trim() || undefined,
        contact_email: contactEmail.trim() || undefined,
        rating: Number(vendorRating) || 5.0,
      });
      setVendorModalOpen(false);
      setVendorName('');
      setVendorCode('');
      setContactName('');
      setContactEmail('');
      setVendorRating('5');
      await loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to create vendor');
    } finally {
      setSubmitting(false);
    }
  };

  const openLicenseModal = () => {
    setLicVendorId(vendors.length > 0 ? String(vendors[0].id) : '');
    setSoftwareName('');
    setLicenseType('SUBSCRIPTION');
    setTotalSeats('10');
    setCostPerSeat('0');
    setLicenseModalOpen(true);
  };

  const handleCreateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licVendorId || !softwareName.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.createSoftwareLicense({
        vendor_id: Number(licVendorId),
        software_name: softwareName.trim(),
        license_type: licenseType,
        total_seats: Math.max(1, Number(totalSeats) || 1),
        cost_per_seat: Math.max(0, Number(costPerSeat) || 0),
      });
      setLicenseModalOpen(false);
      await loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to create software license');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAllocateSeat = async (license: SoftwareLicense) => {
    setAllocatingId(license.id);
    setError(null);
    try {
      const updated = await apiFetch<SoftwareLicense>(`/vendors/licenses/${license.id}/allocate`, {
        method: 'POST',
        body: JSON.stringify({ seats: 1 }),
      });
      setLicenses((prev) => prev.map((item) => (item.id === license.id ? updated : item)));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to allocate license seat');
    } finally {
      setAllocatingId(null);
    }
  };

  const vendorColumns: Column<Vendor>[] = [
    { key: 'code', header: 'Vendor Code', render: (v) => <span className="font-semibold text-indigo-600">{v.code}</span> },
    { key: 'name', header: 'Vendor Name' },
    {
      key: 'contact_name',
      header: 'Primary Contact',
      render: (v) => <span>{v.contact_name || 'N/A'} ({v.contact_email || '—'})</span>,
    },
    { key: 'rating', header: 'SLA Score', render: (v) => <span className="font-bold text-amber-600">★ {v.rating}</span> },
  ];

  const licenseColumns: Column<SoftwareLicense>[] = [
    { key: 'software_name', header: 'Software Title', render: (l) => <span className="font-semibold text-indigo-600">{l.software_name}</span> },
    { key: 'vendor_name', header: 'Vendor', render: (l) => <span>{l.vendor_name || `Vendor #${l.vendor_id}`}</span> },
    { key: 'license_type', header: 'License Model' },
    {
      key: 'allocated_seats',
      header: 'Seat Allocation',
      render: (l) => (
        <span>
          {l.allocated_seats} / {l.total_seats} seats used
        </span>
      ),
    },
    ...(canManage
      ? [
          {
            key: 'id',
            header: 'Actions',
            render: (l: SoftwareLicense) => (
              <button
                type="button"
                disabled={allocatingId === l.id || l.allocated_seats >= l.total_seats}
                onClick={() => handleAllocateSeat(l)}
                className="px-2.5 py-1 rounded text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                {l.allocated_seats >= l.total_seats ? 'Full' : '+1 Seat'}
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
            <Building2 className="h-6 w-6 text-indigo-600" /> Vendor &amp; Software License Management
          </h1>
          <p className="text-sm text-slate-500">
            Directory of third-party vendors, support portals, and SaaS license allocations.
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVendorModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> Add Vendor
            </button>
            <button
              type="button"
              onClick={openLicenseModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border border-indigo-600 text-indigo-600 hover:bg-indigo-50"
            >
              <Key className="h-4 w-4" /> Add License
            </button>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('vendors')}
          className={`pb-2 px-4 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'vendors' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
          }`}
        >
          Vendors ({vendors.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('licenses')}
          className={`pb-2 px-4 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'licenses' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
          }`}
        >
          Software Licenses ({licenses.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading vendor records...</div>
      ) : activeTab === 'vendors' ? (
        <DataTable columns={vendorColumns} data={vendors} />
      ) : (
        <DataTable columns={licenseColumns} data={licenses} />
      )}

      <Modal
        isOpen={vendorModalOpen}
        onClose={() => setVendorModalOpen(false)}
        title="Add Vendor"
        subtitle="Register an approved software or hardware supplier"
      >
        <form onSubmit={handleCreateVendor} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="vendor-name" className="block text-xs font-semibold text-text-secondary mb-1">
                Vendor Name
              </label>
              <input
                id="vendor-name"
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
            <div>
              <label htmlFor="vendor-code" className="block text-xs font-semibold text-text-secondary mb-1">
                Vendor Code
              </label>
              <input
                id="vendor-code"
                type="text"
                required
                value={vendorCode}
                onChange={(e) => setVendorCode(e.target.value)}
                placeholder="ACME"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="vendor-contact" className="block text-xs font-semibold text-text-secondary mb-1">
                Contact Name
              </label>
              <input
                id="vendor-contact"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
            <div>
              <label htmlFor="vendor-email" className="block text-xs font-semibold text-text-secondary mb-1">
                Contact Email
              </label>
              <input
                id="vendor-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
          </div>

          <div>
            <label htmlFor="vendor-rating" className="block text-xs font-semibold text-text-secondary mb-1">
              SLA Rating (1-5)
            </label>
            <input
              id="vendor-rating"
              type="number"
              min="1"
              max="5"
              step="0.1"
              value={vendorRating}
              onChange={(e) => setVendorRating(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setVendorModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-border text-text-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Vendor'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={licenseModalOpen}
        onClose={() => setLicenseModalOpen(false)}
        title="Add Software License"
        subtitle="Track purchased software seats and unit cost"
      >
        <form onSubmit={handleCreateLicense} className="space-y-4">
          <div>
            <label htmlFor="lic-vendor" className="block text-xs font-semibold text-text-secondary mb-1">
              Vendor
            </label>
            <select
              id="lic-vendor"
              required
              value={licVendorId}
              onChange={(e) => setLicVendorId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
            >
              <option value="">Select vendor...</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="lic-software" className="block text-xs font-semibold text-text-secondary mb-1">
                Software Name
              </label>
              <input
                id="lic-software"
                type="text"
                required
                value={softwareName}
                onChange={(e) => setSoftwareName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
            <div>
              <label htmlFor="lic-type" className="block text-xs font-semibold text-text-secondary mb-1">
                License Model
              </label>
              <select
                id="lic-type"
                value={licenseType}
                onChange={(e) => setLicenseType(e.target.value as SoftwareLicense['license_type'])}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              >
                <option value="SUBSCRIPTION">Subscription</option>
                <option value="PER_USER">Per User</option>
                <option value="PERPETUAL">Perpetual</option>
                <option value="SITE">Site</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="lic-seats" className="block text-xs font-semibold text-text-secondary mb-1">
                Total Seats
              </label>
              <input
                id="lic-seats"
                type="number"
                min="1"
                value={totalSeats}
                onChange={(e) => setTotalSeats(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
            <div>
              <label htmlFor="lic-cost" className="block text-xs font-semibold text-text-secondary mb-1">
                Cost Per Seat (USD)
              </label>
              <input
                id="lic-cost"
                type="number"
                min="0"
                step="0.01"
                value={costPerSeat}
                onChange={(e) => setCostPerSeat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-sm text-text-primary"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setLicenseModalOpen(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-border text-text-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save License'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
