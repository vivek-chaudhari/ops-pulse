import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { DashboardHeader } from '../components/dashboard-header';
import { DataQualitySection } from '../components/data-quality-section';
import { FilterBar } from '../components/filter-bar';
import { KpiCards } from '../components/kpi-cards';
import { NeedsAttentionSection } from '../components/needs-attention-section';
import { ServicePerformanceTable } from '../components/service-performance-table';
import { TrendCharts } from '../components/trend-charts';
import { useDashboardData } from '../hooks/use-dashboard-data';
import { shiftIsoDate } from '../utils/format.utils';

const SKELETON_CARD_KEYS = ['kpi-1', 'kpi-2', 'kpi-3'];

function resolveActivePreset(
  fromDate: string,
  toDate: string,
  minDate?: string,
  maxDate?: string
): '7d' | '14d' | 'all' | 'custom' {
  if (!maxDate || !minDate || toDate !== maxDate) return 'custom';
  if (fromDate === minDate) return 'all';
  const sevenStart = shiftIsoDate(maxDate, -6);
  if (fromDate === (sevenStart < minDate ? minDate : sevenStart)) return '7d';
  const fourteenStart = shiftIsoDate(maxDate, -13);
  if (fromDate === (fourteenStart < minDate ? minDate : fourteenStart)) return '14d';
  return 'custom';
}

export const DashboardPage: React.FC = () => {
  const {
    servicesInfo,
    dashboard,
    datasetRange,
    selectedService,
    setSelectedService,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    loading,
    error,
    applyRelativePreset,
    resetFilters,
    retry,
  } = useDashboardData();

  const activePreset = resolveActivePreset(
    fromDate,
    toDate,
    datasetRange?.minDate,
    datasetRange?.maxDate
  );
  const serviceLabel = selectedService === 'all' ? 'All Services' : `Service: ${selectedService}`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <DashboardHeader datasetRange={datasetRange} serviceCount={servicesInfo?.services.length} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <FilterBar
          services={servicesInfo?.services ?? []}
          selectedService={selectedService}
          onSelectService={setSelectedService}
          fromDate={fromDate}
          toDate={toDate}
          minDate={datasetRange?.minDate}
          maxDate={datasetRange?.maxDate}
          onFromChange={setFromDate}
          onToChange={setToDate}
          activePreset={activePreset}
          onApplyPreset={applyRelativePreset}
          onReset={resetFilters}
        />

        {error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">Unable to load dashboard data</p>
                <p className="text-xs text-rose-800">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-1.5 self-start rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 sm:self-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {loading && !dashboard && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {SKELETON_CARD_KEYS.map((key) => (
                <div
                  key={key}
                  className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
                />
              ))}
            </div>
            <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white p-5" />
            <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white p-5" />
          </div>
        )}

        {dashboard && (
          <div className={loading ? 'space-y-6 opacity-70 transition-opacity' : 'space-y-6'}>
            <KpiCards summary={dashboard.summary} />

            <NeedsAttentionSection
              insights={dashboard.insights}
              meta={dashboard.insightsMeta}
              selectedService={selectedService}
              onSelectService={setSelectedService}
            />

            {dashboard.summary.totalRequests.current === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                No usage records exist for the selected filters ({serviceLabel},{' '}
                {dashboard.filters.from} to {dashboard.filters.to}).
              </div>
            ) : (
              <>
                <TrendCharts trends={dashboard.trends} serviceLabel={serviceLabel} />
                <ServicePerformanceTable
                  services={dashboard.services}
                  expectedDays={dashboard.summary.period.days}
                  selectedService={selectedService}
                  onSelectService={setSelectedService}
                />
              </>
            )}

            <DataQualitySection report={dashboard.dataQuality} />
          </div>
        )}
      </main>
    </div>
  );
};
