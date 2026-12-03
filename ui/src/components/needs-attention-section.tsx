import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { InsightsMethodology, OperationalInsight } from '../types/dashboard.types';
import { formatShortDate } from '../utils/format.utils';
import { InsightCard } from './insight-card';

interface NeedsAttentionSectionProps {
  insights: OperationalInsight[];
  meta: InsightsMethodology;
  selectedService: string;
  onSelectService: (service: string) => void;
}

export const NeedsAttentionSection: React.FC<NeedsAttentionSectionProps> = ({
  insights,
  meta,
  selectedService,
  onSelectService,
}) => {
  const [showMethod, setShowMethod] = useState(false);

  return (
    <section
      aria-label="Needs attention"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">Needs Attention</h2>
            {insights.length > 0 ? (
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                {insights.length} {insights.length === 1 ? 'alert' : 'alerts'}
              </span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Healthy
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Comparing latest 7 calendar days ({formatShortDate(meta.currentWindow.from)} –{' '}
            {formatShortDate(meta.currentWindow.to)}) vs preceding 7 days (
            {formatShortDate(meta.previousWindow.from)} – {formatShortDate(meta.previousWindow.to)})
            against each service&apos;s own baseline
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowMethod((v) => !v)}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Info className="h-3.5 w-3.5 text-slate-500" />
          Detection thresholds
          {showMethod ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {showMethod && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
          <p className="font-semibold text-slate-900">Automated Baseline Detection Rules</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>
              <span className="font-medium">Error Rate:</span> {meta.thresholds.errorRate}
            </li>
            <li>
              <span className="font-medium">Avg Daily P95 Latency:</span>{' '}
              {meta.thresholds.p95Latency}
            </li>
            <li>
              <span className="font-medium">Operational Cost:</span>{' '}
              {meta.thresholds.operationalCost}
            </li>
            <li>
              <span className="font-medium">Coverage Guardrail:</span> Comparisons require at least{' '}
              {meta.minCoverageDays} of 7 days in both windows (and ≥{' '}
              {meta.minRequestsForErrorRate.toLocaleString()} requests for error rate).
            </li>
          </ul>
        </div>
      )}

      {insights.length === 0 ? (
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-medium">
              No statistically significant deterioration detected
              {selectedService !== 'all' ? ` for ${selectedService}` : ''}.
            </p>
            <p className="text-xs text-emerald-700">
              All monitored metrics remain within baseline thresholds for the latest 7-day
              comparison window.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {insights.map((insight) => (
            <InsightCard
              key={insight.id}
              insight={insight}
              selectedService={selectedService}
              onSelectService={onSelectService}
            />
          ))}
        </div>
      )}
    </section>
  );
};
