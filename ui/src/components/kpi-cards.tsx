import React from 'react';
import { Activity, AlertTriangle, DollarSign, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { DashboardSummary, KpiComparison } from '../types/dashboard.types';
import {
  formatCompactNumber,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatShortDate,
} from '../utils/format.utils';

interface KpiCardsProps {
  summary: DashboardSummary;
}

function getDeltaTone(pct: number, higherIsWorse?: boolean): string {
  if (Math.abs(pct) < 0.5 || higherIsWorse === undefined) {
    return 'bg-slate-100 text-slate-700';
  }
  const isUp = pct > 0;
  if (higherIsWorse) {
    return isUp ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700';
  }
  return isUp ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700';
}

function DeltaBadge({
  comparison,
  higherIsWorse,
  suffix = '%',
  ppValue,
}: {
  comparison: KpiComparison;
  higherIsWorse?: boolean;
  suffix?: string;
  ppValue?: number | null;
}) {
  if (comparison.percentChange === null && ppValue === undefined) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
        <Minus className="h-3.5 w-3.5" />
        No prior period in dataset
      </span>
    );
  }

  const pct = comparison.percentChange;
  if (pct === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
        <Minus className="h-3.5 w-3.5" />
        Prior baseline unavailable
      </span>
    );
  }

  const isNeutral = Math.abs(pct) < 0.5;
  const isUp = pct > 0;
  const toneClass = getDeltaTone(pct, higherIsWorse);
  const sign = isUp ? '+' : '';
  const Icon = isNeutral ? Minus : isUp ? TrendingUp : TrendingDown;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${toneClass}`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span>
        {sign}
        {pct.toFixed(1)}
        {suffix}
      </span>
      {ppValue !== null && ppValue !== undefined && (
        <span className="text-[11px] opacity-80">
          ({ppValue > 0 ? '+' : ''}
          {ppValue.toFixed(2)} pp)
        </span>
      )}
    </span>
  );
}

export const KpiCards: React.FC<KpiCardsProps> = ({ summary }) => {
  const { period, previousPeriod, totalRequests, weightedErrorRate, totalCostUsd, totalErrors } =
    summary;

  const priorLabel =
    previousPeriod && previousPeriod.hasData
      ? `vs ${formatShortDate(previousPeriod.from)} – ${formatShortDate(previousPeriod.to)}`
      : `Window: ${formatShortDate(period.from)} – ${formatShortDate(period.to)}`;

  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-600">Total Requests</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {formatCompactNumber(totalRequests.current)}
            </p>
          </div>
          <div className="rounded-lg bg-slate-100 p-2.5 text-slate-700">
            <Activity className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <DeltaBadge comparison={totalRequests} />
          <span className="text-xs text-slate-500">
            {formatNumber(totalRequests.current)} exact · {priorLabel}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-600">Weighted Error Rate</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {formatPercent(weightedErrorRate.current, 2)}
            </p>
          </div>
          <div className="rounded-lg bg-rose-50 p-2.5 text-rose-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <DeltaBadge
            comparison={weightedErrorRate}
            higherIsWorse
            ppValue={weightedErrorRate.absoluteDelta}
          />
          <span className="text-xs text-slate-500">
            {formatNumber(totalErrors)} errors · {priorLabel}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-600">Total Operational Cost</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {formatCurrency(totalCostUsd.current)}
            </p>
          </div>
          <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-700">
            <DollarSign className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <DeltaBadge comparison={totalCostUsd} higherIsWorse />
          <span className="text-xs text-slate-500">
            {period.days > 0 && totalCostUsd.current !== null
              ? `${formatCurrency(totalCostUsd.current / period.days)}/day · ${priorLabel}`
              : priorLabel}
          </span>
        </div>
      </div>
    </section>
  );
};
