import React from 'react';
import { Activity, Calendar } from 'lucide-react';
import { formatShortDate } from '../utils/format.utils';

interface DashboardHeaderProps {
  datasetRange?: { minDate: string; maxDate: string; totalDays: number };
  serviceCount?: number;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({ datasetRange, serviceCount }) => {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">OpsPulse</h1>
            <p className="text-xs text-slate-500">
              Daily Service Health, Cost &amp; Reliability Triage
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {datasetRange && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              Dataset: {formatShortDate(datasetRange.minDate)} –{' '}
              {formatShortDate(datasetRange.maxDate)} ({datasetRange.totalDays} days)
            </span>
          )}
          {serviceCount !== undefined && (
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700">
              {serviceCount} Services
            </span>
          )}
        </div>
      </div>
    </header>
  );
};
