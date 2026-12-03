import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { DataQualityReport } from '../types/dashboard.types';

interface DataQualitySectionProps {
  report: DataQualityReport;
}

const ISSUE_LABELS: Record<string, string> = {
  duplicate_record: 'Exact Duplicate',
  missing_latency: 'Missing Latency',
  negative_cost: 'Negative Cost',
  invalid_measurement: 'Invalid Measurement',
  inconsistent_service_name: 'Service Name Casing',
  conflicting_record: 'Ambiguous Conflict',
  missing_service_day: 'Missing Service-Day',
  unordered_records: 'Chronological Order',
};

export const DataQualitySection: React.FC<DataQualitySectionProps> = ({ report }) => {
  const [expanded, setExpanded] = useState(false);

  const summaryStats = [
    { label: 'Duplicates Removed', value: report.duplicatesRemoved },
    { label: 'Missing Latency', value: report.missingLatencyCount },
    { label: 'Negative/Invalid Cost', value: report.invalidCostCount },
    { label: 'Conflicting/Ambiguous', value: report.conflictingRecordCount },
    { label: 'Missing Service-Days', value: report.missingServiceDayCount },
    { label: 'Out-of-Order Entries', value: report.outOfOrderCount },
  ];

  return (
    <section
      aria-label="Data quality report"
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-4 p-5 text-left hover:bg-slate-50/70"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-amber-50 p-2 text-amber-700">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Data Quality &amp; Transparency
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {report.validRecordCount} / {report.expectedServiceDayCount} expected service-days
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                {report.issues.length} flagged findings
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Source JSON preserved unmodified · {report.rawRecordCount} raw records processed into{' '}
              {report.validRecordCount} valid chronological records
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
          {expanded ? 'Hide details' : 'View report'}
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {expanded && (
        <div className="space-y-5 border-t border-slate-200 p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {summaryStats.map((stat) => (
              <div key={stat.label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">{stat.value}</p>
              </div>
            ))}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Flagged Anomalies &amp; Resolutions
            </h3>
            <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Type</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Date</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Service</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Finding</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Handling</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {report.issues.map((issue) => (
                    <tr key={issue.id}>
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">
                        {ISSUE_LABELS[issue.type] ?? issue.type}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-600">
                        {issue.date ?? '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-700">
                        {issue.service ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-700">{issue.message}</td>
                      <td className="px-3 py-2 text-slate-600">{issue.resolution}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Documented Data Handling Principles
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
              {report.assumptions.map((assumption) => (
                <li key={assumption}>{assumption}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};
