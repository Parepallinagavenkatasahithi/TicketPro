import React, { useMemo, useState } from 'react';
import { Search, Shield } from 'lucide-react';

export interface EntityRecordItem {
  id: number | string;
  code: string;
  title: string;
  category: string;
  status: string;
  priority: string;
  owner: string;
}

interface EntityFeatureShellProps {
  title: string;
  subtitle?: string;
  records: EntityRecordItem[];
  onSelectRecord?: (record: EntityRecordItem) => void;
}

export const EntityFeatureShell: React.FC<EntityFeatureShellProps> = ({
  title,
  subtitle,
  records,
  onSelectRecord,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(records.map((r) => r.category)))],
    [records]
  );

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return records.filter((row) => {
      const matchesQuery =
        !query ||
        row.title.toLowerCase().includes(query) ||
        row.code.toLowerCase().includes(query);
      const matchesCategory = selectedCategory === 'ALL' || row.category === selectedCategory;
      return matchesQuery && matchesCategory;
    });
  }, [records, searchTerm, selectedCategory]);

  return (
    <section className="bg-surface rounded-xl p-5 border border-border shadow-card space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-base font-bold text-text-primary flex items-center gap-2">
            <Shield className="h-4 w-4 text-brand-600" />
            {title}
          </h2>
          {subtitle && <p className="text-xs text-text-tertiary mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-text-tertiary absolute left-2.5 top-2.5" />
            <input
              type="text"
              aria-label="Filter records"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search code or title..."
              className="pl-8 pr-3 py-1.5 text-xs bg-surface-subtle border border-border rounded-lg focus:outline-none focus:border-brand"
            />
          </div>
          <select
            aria-label="Category filter"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-surface-subtle border border-border rounded-lg focus:outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-text-tertiary uppercase text-[11px]">
              <th scope="col" className="py-2 pr-3">Code</th>
              <th scope="col" className="py-2 pr-3">Title</th>
              <th scope="col" className="py-2 pr-3">Category</th>
              <th scope="col" className="py-2 pr-3">Status</th>
              <th scope="col" className="py-2">Owner</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((row) => (
              <tr
                key={row.id}
                onClick={() => onSelectRecord?.(row)}
                className={onSelectRecord ? 'cursor-pointer hover:bg-surface-subtle' : ''}
              >
                <td className="py-2 pr-3 font-semibold text-brand-600">{row.code}</td>
                <td className="py-2 pr-3 text-text-primary">{row.title}</td>
                <td className="py-2 pr-3 text-text-secondary">{row.category}</td>
                <td className="py-2 pr-3 text-text-secondary">{row.status}</td>
                <td className="py-2 text-text-tertiary">{row.owner}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-text-tertiary">
                  No matching records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
