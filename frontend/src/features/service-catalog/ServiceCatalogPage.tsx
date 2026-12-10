import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../services/api';
import { ServiceCatalogItem, ServiceCatalogCategory } from '../../types';
import { Modal } from '../../components/ui/Modal';
import {
  Package,
  ArrowRight,
  ShieldCheck,
  Clock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface CatalogFulfillmentResponse {
  ticket_id: number;
  ticket_number: string;
  approval_required?: boolean;
}

export function ServiceCatalogPage() {
  const [categories, setCategories] = useState<ServiceCatalogCategory[]>([]);
  const [items, setItems] = useState<ServiceCatalogItem[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'ALL'>('ALL');
  const [selectedItem, setSelectedItem] = useState<ServiceCatalogItem | null>(null);
  const [requestNotes, setRequestNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<CatalogFulfillmentResponse | null>(null);

  const loadCatalog = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [c, i] = await Promise.all([
        apiFetch<ServiceCatalogCategory[]>('/service-catalog/categories'),
        apiFetch<ServiceCatalogItem[]>('/service-catalog/items'),
      ]);
      setCategories(Array.isArray(c) ? c : []);
      setItems(Array.isArray(i) ? i : []);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Failed to load service catalog');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const filteredItems =
    selectedCategoryId === 'ALL'
      ? items
      : items.filter((item) => item.category_id === selectedCategoryId);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setSubmitting(true);
    setErrorMsg(null);
    setCreatedResult(null);
    try {
      const result = await apiFetch<CatalogFulfillmentResponse>(
        `/service-catalog/items/${selectedItem.id}/request`,
        {
          method: 'POST',
          body: JSON.stringify({ notes: requestNotes.trim() || null }),
        },
      );
      setCreatedResult(result);
      setSelectedItem(null);
      setRequestNotes('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit service request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Package className="h-6 w-6 text-indigo-600" /> Employee IT Service Catalog
        </h1>
        <p className="text-sm text-slate-500">
          Self-service catalog for software access, hardware requests, and account provisioning.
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

      {createdResult && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl border border-success/30 bg-success-light text-success-dark text-xs font-medium"
        >
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Service request created as <strong>{createdResult.ticket_number}</strong>.
            </span>
          </div>
          <Link to={`/tickets/${createdResult.ticket_id}`} className="font-bold underline">
            View Ticket
          </Link>
        </div>
      )}

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <button
            type="button"
            aria-pressed={selectedCategoryId === 'ALL'}
            onClick={() => setSelectedCategoryId('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              selectedCategoryId === 'ALL'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-surface text-text-secondary border-border hover:bg-surface-subtle'
            }`}
          >
            All Services
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={selectedCategoryId === cat.id}
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                selectedCategoryId === cat.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-surface text-text-secondary border-border hover:bg-surface-subtle'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading IT service catalog items...</div>
      ) : filteredItems.length === 0 ? (
        <div className="py-12 text-center text-xs text-text-tertiary">No service catalog items found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded text-xs font-semibold bg-indigo-100 text-indigo-800">
                    {item.category_name || 'Service'}
                  </span>
                  {item.requires_approval && (
                    <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-semibold">
                      <ShieldCheck className="h-3.5 w-3.5" /> Approval Required
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base mb-1">
                  {item.name}
                </h3>
                <p className="text-xs text-slate-500 mb-4">{item.short_description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-slate-400">
                  <Clock className="h-3.5 w-3.5" /> SLA: {item.estimated_fulfillment_hours}h
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(item);
                    setRequestNotes('');
                  }}
                  className="font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                >
                  Request Service <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={`Request: ${selectedItem?.name ?? ''}`}
      >
        <form onSubmit={handleSubmitRequest} className="p-6 space-y-4 text-xs">
          <p className="text-text-secondary">{selectedItem?.short_description}</p>
          <div>
            <label htmlFor="catalog-notes" className="block font-semibold text-text-secondary mb-1">
              Business Justification / Notes
            </label>
            <textarea
              id="catalog-notes"
              rows={3}
              value={requestNotes}
              onChange={(e) => setRequestNotes(e.target.value)}
              placeholder="Specify workstation specs, manager email, or access scope..."
              className="w-full p-2.5 rounded-xl border border-border bg-surface-subtle"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="px-4 py-2 rounded-xl border border-border font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Confirm Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
