import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';

interface FilterBarProps {
  services: Array<{ name: string; region: string }>;
  selectedService: string;
  onSelectService: (service: string) => void;
  fromDate: string;
  toDate: string;
  minDate?: string;
  maxDate?: string;
  onFromChange: (date: string) => void;
  onToChange: (date: string) => void;
  activePreset: '7d' | '14d' | 'all' | 'custom';
  onApplyPreset: (days: number | 'all') => void;
  onReset: () => void;
}

const PRESETS: Array<{ id: '7d' | '14d' | 'all'; label: string; days: number | 'all' }> = [
  { id: '7d', label: 'Latest 7d', days: 7 },
  { id: '14d', label: 'Latest 14d', days: 14 },
  { id: 'all', label: 'All 30d', days: 'all' },
];

export const FilterBar: React.FC<FilterBarProps> = ({
  services,
  selectedService,
  onSelectService,
  fromDate,
  toDate,
  minDate,
  maxDate,
  onFromChange,
  onToChange,
  activePreset,
  onApplyPreset,
  onReset,
}) => {
  return (
    <section
      aria-label="Dashboard filters"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[200px]">
            <label
              htmlFor="service-filter"
              className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Filter className="h-3.5 w-3.5 text-slate-500" />
              Service
            </label>
            <select
              id="service-filter"
              value={selectedService}
              onChange={(e) => onSelectService(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">All Services</option>
              {services.map((svc) => (
                <option key={svc.name} value={svc.name}>
                  {svc.name} ({svc.region})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-slate-700">
              Window (anchored to latest data)
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset.days)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    activePreset === preset.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label
                htmlFor="from-date"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                From
              </label>
              <input
                id="from-date"
                type="date"
                value={fromDate}
                min={minDate}
                max={toDate || maxDate}
                onChange={(e) => onFromChange(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label htmlFor="to-date" className="mb-1 block text-xs font-semibold text-slate-700">
                To
              </label>
              <input
                id="to-date"
                type="date"
                value={toDate}
                min={fromDate || minDate}
                max={maxDate}
                onChange={(e) => onToChange(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </div>

        {(selectedService !== 'all' || activePreset !== '7d') && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset defaults
          </button>
        )}
      </div>
    </section>
  );
};
