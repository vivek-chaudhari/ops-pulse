import React from 'react';
import { AlertOctagon, AlertTriangle, ArrowRight } from 'lucide-react';
import { OperationalInsight } from '../types/dashboard.types';

interface InsightCardProps {
  insight: OperationalInsight;
  selectedService: string;
  onSelectService: (service: string) => void;
}

function formatMetricValue(value: number, unit: string): string {
  if (unit === '%') return `${value.toFixed(2)}%`;
  if (unit === 'ms') return `${value.toFixed(1)} ms`;
  if (unit === 'USD/day') return `$${value.toFixed(2)}/day`;
  return `${value}`;
}

function formatDelta(insight: OperationalInsight): string {
  if (insight.unit === '%') {
    return `+${insight.percentChange.toFixed(1)}% (+${insight.absoluteChange.toFixed(2)} pp)`;
  }
  if (insight.unit === 'ms') {
    return `+${insight.percentChange.toFixed(1)}% (+${insight.absoluteChange.toFixed(1)} ms)`;
  }
  return `+${insight.percentChange.toFixed(1)}% (+$${insight.absoluteChange.toFixed(2)}/day)`;
}

export const InsightCard: React.FC<InsightCardProps> = ({
  insight,
  selectedService,
  onSelectService,
}) => {
  const isCritical = insight.severity === 'critical';

  return (
    <div
      className={`rounded-lg border p-4 ${
        isCritical ? 'border-rose-200 bg-rose-50/40' : 'border-amber-200 bg-amber-50/40'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {isCritical ? (
            <AlertOctagon className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          )}
          <span className="font-mono text-sm font-semibold text-slate-900">{insight.service}</span>
          <span className="rounded bg-white/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
            {insight.region}
          </span>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
            isCritical ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
          }`}
        >
          {insight.severity}
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          {insight.metricLabel}:
        </span>
        <span className="text-sm text-slate-700">
          {formatMetricValue(insight.previousValue, insight.unit)}
        </span>
        <ArrowRight className="inline h-3.5 w-3.5 text-slate-400" />
        <span className="text-sm font-bold text-slate-900">
          {formatMetricValue(insight.currentValue, insight.unit)}
        </span>
        <span
          className={`text-xs font-semibold ${isCritical ? 'text-rose-700' : 'text-amber-700'}`}
        >
          {formatDelta(insight)}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-700">
        <span className="font-semibold text-slate-900">Next step:</span>{' '}
        {insight.suggestedInvestigation}
      </p>

      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          Coverage: {insight.previousCoverageDays}/7 prior · {insight.currentCoverageDays}/7 latest
          days
        </span>
        {selectedService !== insight.service && (
          <button
            type="button"
            onClick={() => onSelectService(insight.service)}
            className="font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
          >
            Focus on {insight.service} →
          </button>
        )}
      </div>
    </div>
  );
};
