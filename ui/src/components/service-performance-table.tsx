import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from 'lucide-react';
import { ServiceMetrics } from '../types/dashboard.types';
import { formatCurrency, formatLatency, formatNumber, formatPercent } from '../utils/format.utils';

interface ServicePerformanceTableProps {
  services: ServiceMetrics[];
  expectedDays: number;
  selectedService: string;
  onSelectService: (service: string) => void;
}

type SortKey =
  | 'service'
  | 'region'
  | 'requests'
  | 'errors'
  | 'weightedErrorRate'
  | 'avgDailyP95Ms'
  | 'totalCostUsd'
  | 'status';

const STATUS_RANK: Record<ServiceMetrics['status'], number> = {
  critical: 3,
  warning: 2,
  healthy: 1,
};

const COMPARATORS: Record<SortKey, (a: ServiceMetrics, b: ServiceMetrics) => number> = {
  service: (a, b) => a.service.localeCompare(b.service),
  region: (a, b) => a.region.localeCompare(b.region),
  requests: (a, b) => a.requests - b.requests,
  errors: (a, b) => a.errors - b.errors,
  weightedErrorRate: (a, b) => (a.weightedErrorRate ?? -1) - (b.weightedErrorRate ?? -1),
  avgDailyP95Ms: (a, b) => (a.avgDailyP95Ms ?? -1) - (b.avgDailyP95Ms ?? -1),
  totalCostUsd: (a, b) => a.totalCostUsd - b.totalCostUsd,
  status: (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status],
};

const TABLE_COLUMNS: Array<{ key: SortKey; label: string; align: 'left' | 'right' }> = [
  { key: 'service', label: 'Service', align: 'left' },
  { key: 'region', label: 'Region', align: 'left' },
  { key: 'requests', label: 'Requests', align: 'right' },
  { key: 'errors', label: 'Errors', align: 'right' },
  { key: 'weightedErrorRate', label: 'Weighted Error Rate', align: 'right' },
  { key: 'avgDailyP95Ms', label: 'Avg Daily P95', align: 'right' },
  { key: 'totalCostUsd', label: 'Total Cost', align: 'right' },
  { key: 'status', label: 'Health', align: 'left' },
];

const STATUS_STYLES: Record<ServiceMetrics['status'], { label: string; cls: string }> = {
  critical: { label: 'Critical', cls: 'bg-rose-100 text-rose-800' },
  warning: { label: 'Warning', cls: 'bg-amber-100 text-amber-800' },
  healthy: { label: 'Healthy', cls: 'bg-emerald-100 text-emerald-800' },
};

function ServiceTableRow({
  row,
  expectedDays,
  isSelected,
  onSelect,
}: {
  row: ServiceMetrics;
  expectedDays: number;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const hasGap =
    row.daysWithData < expectedDays ||
    row.daysWithLatency < row.daysWithData ||
    row.daysWithValidCost < row.daysWithData;
  const badge = STATUS_STYLES[row.status];

  return (
    <tr
      onClick={onSelect}
      className={`cursor-pointer transition-colors hover:bg-slate-50 ${
        isSelected ? 'bg-indigo-50/50' : ''
      }`}
    >
      <td className="whitespace-nowrap px-4 py-3">
        <div className="font-mono text-sm font-semibold text-slate-900">{row.service}</div>
        {hasGap && (
          <div className="text-[11px] text-amber-700">
            Coverage: {row.daysWithData}/{expectedDays}d
            {row.daysWithLatency < row.daysWithData && ` · latency ${row.daysWithLatency}d`}
            {row.daysWithValidCost < row.daysWithData && ` · cost ${row.daysWithValidCost}d`}
          </div>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{row.region}</td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-800">
        {formatNumber(row.requests)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-800">
        {formatNumber(row.errors)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium text-slate-900">
        {formatPercent(row.weightedErrorRate, 2)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-800">
        {formatLatency(row.avgDailyP95Ms)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium text-slate-900">
        {formatCurrency(row.totalCostUsd)}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
        >
          {badge.label}
        </span>
      </td>
    </tr>
  );
}

export const ServicePerformanceTable: React.FC<ServicePerformanceTableProps> = ({
  services,
  expectedDays,
  selectedService,
  onSelectService,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('weightedErrorRate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDir(key === 'service' || key === 'region' ? 'asc' : 'desc');
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? services.filter(
          (s) => s.service.toLowerCase().includes(q) || s.region.toLowerCase().includes(q)
        )
      : services;

    const comparator = COMPARATORS[sortKey];
    return [...filtered].sort((a, b) => {
      const cmp = comparator(a, b);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [services, searchQuery, sortKey, sortDir]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-indigo-600" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-indigo-600" />
    );
  };

  return (
    <section
      aria-label="Service performance comparison"
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Service Performance Comparison</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Click column headers to sort · Click a service row to filter the dashboard
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search service or region..."
            aria-label="Search service or region"
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear service search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {filteredAndSorted.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No services match &ldquo;{searchQuery}&rdquo; in the selected period.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                {TABLE_COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600 ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      {col.label} {renderSortIcon(col.key)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredAndSorted.map((row) => (
                <ServiceTableRow
                  key={row.service}
                  row={row}
                  expectedDays={expectedDays}
                  isSelected={selectedService === row.service}
                  onSelect={() =>
                    onSelectService(selectedService === row.service ? 'all' : row.service)
                  }
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
