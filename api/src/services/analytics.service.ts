import {
  CleanedDataset,
  CleanUsageRecord,
  DailyTrendPoint,
  DashboardResponse,
  DashboardSummary,
  KpiComparison,
  OperationalInsight,
  ServiceMetrics,
} from '../types/usage';
import { addDays, diffDaysInclusive, listDateRange } from '../utils/date.utils';
import { aggregateRecords, generateInsights, roundTo } from './insights.service';

export { aggregateRecords, generateInsights };

function buildComparison(current: number | null, previous: number | null): KpiComparison {
  if (current === null || previous === null) {
    return { current, previous, absoluteDelta: null, percentChange: null };
  }
  const absoluteDelta = current - previous;
  const percentChange = previous !== 0 ? (absoluteDelta / previous) * 100 : null;
  return { current, previous, absoluteDelta, percentChange };
}

function buildServiceBreakdown(
  visibleServices: Array<{ name: string; region: string }>,
  currentRecords: CleanUsageRecord[],
  previousRecords: CleanUsageRecord[],
  insights: OperationalInsight[]
): ServiceMetrics[] {
  const statusByService = new Map<string, 'healthy' | 'warning' | 'critical'>();
  for (const insight of insights) {
    const existing = statusByService.get(insight.service);
    if (insight.severity === 'critical' || !existing) {
      statusByService.set(insight.service, insight.severity);
    }
  }

  return visibleServices.map((svc) => {
    const sCurr = aggregateRecords(currentRecords.filter((r) => r.service === svc.name));
    const svcPrevRecords = previousRecords.filter((r) => r.service === svc.name);
    const sPrev = svcPrevRecords.length > 0 ? aggregateRecords(svcPrevRecords) : null;

    return {
      service: svc.name,
      region: svc.region,
      requests: sCurr.requests,
      errors: sCurr.errors,
      weightedErrorRate:
        sCurr.weightedErrorRate !== null ? roundTo(sCurr.weightedErrorRate, 3) : null,
      avgDailyP95Ms: sCurr.avgDailyP95Ms !== null ? roundTo(sCurr.avgDailyP95Ms, 1) : null,
      totalCostUsd: sCurr.totalCostUsd,
      avgDailyCostUsd: sCurr.avgDailyCostUsd !== null ? roundTo(sCurr.avgDailyCostUsd, 2) : null,
      daysWithData: sCurr.daysWithData,
      daysWithLatency: sCurr.daysWithLatency,
      daysWithValidCost: sCurr.daysWithValidCost,
      status: statusByService.get(svc.name) ?? 'healthy',
      previousPeriod: sPrev
        ? {
            weightedErrorRate:
              sPrev.weightedErrorRate !== null ? roundTo(sPrev.weightedErrorRate, 3) : null,
            avgDailyP95Ms: sPrev.avgDailyP95Ms !== null ? roundTo(sPrev.avgDailyP95Ms, 1) : null,
            totalCostUsd: sPrev.totalCostUsd,
            avgDailyCostUsd:
              sPrev.avgDailyCostUsd !== null ? roundTo(sPrev.avgDailyCostUsd, 2) : null,
          }
        : null,
    };
  });
}

function buildDailyTrends(
  from: string,
  to: string,
  currentRecords: CleanUsageRecord[]
): DailyTrendPoint[] {
  const calendarDates = from && to ? listDateRange(from, to) : [];
  return calendarDates.map((date) => {
    const dayRecords = currentRecords.filter((r) => r.date === date);
    const dayAgg = aggregateRecords(dayRecords);
    return {
      date,
      requests: dayAgg.requests,
      errors: dayAgg.errors,
      weightedErrorRate:
        dayAgg.weightedErrorRate !== null ? roundTo(dayAgg.weightedErrorRate, 3) : null,
      avgDailyP95Ms: dayAgg.avgDailyP95Ms !== null ? roundTo(dayAgg.avgDailyP95Ms, 1) : null,
      totalCostUsd: dayAgg.totalCostUsd,
      reportingServices: dayRecords.length,
    };
  });
}

function resolveDateWindow(
  dataset: CleanedDataset,
  options: { service?: string; from?: string; to?: string }
): {
  serviceFilter: string;
  from: string;
  to: string;
  spanDays: number;
  prevFrom: string;
  prevTo: string;
} {
  const serviceFilter = options.service?.trim() || 'all';
  const to = options.to?.trim() || dataset.maxDate;
  const rawDefaultFrom = to ? addDays(to, -6) : '';
  const defaultFrom =
    dataset.minDate && rawDefaultFrom < dataset.minDate ? dataset.minDate : rawDefaultFrom;
  const from = options.from?.trim() || defaultFrom;
  const spanDays = from && to ? diffDaysInclusive(from, to) : 0;
  const prevTo = from ? addDays(from, -1) : '';
  const prevFrom = from && spanDays > 0 ? addDays(prevTo, -(spanDays - 1)) : '';
  return { serviceFilter, from, to, spanDays, prevFrom, prevTo };
}

function buildSummary(
  from: string,
  to: string,
  spanDays: number,
  prevFrom: string,
  prevTo: string,
  currentRecords: CleanUsageRecord[],
  previousRecords: CleanUsageRecord[]
): DashboardSummary {
  const currAgg = aggregateRecords(currentRecords);
  const hasPrevData = previousRecords.length > 0;
  const prevAgg = hasPrevData ? aggregateRecords(previousRecords) : null;

  return {
    period: { from, to, days: spanDays },
    previousPeriod:
      prevFrom && prevTo
        ? { from: prevFrom, to: prevTo, days: spanDays, hasData: hasPrevData }
        : null,
    totalRequests: buildComparison(currAgg.requests, prevAgg ? prevAgg.requests : null),
    weightedErrorRate: buildComparison(
      currAgg.weightedErrorRate !== null ? roundTo(currAgg.weightedErrorRate, 3) : null,
      prevAgg && prevAgg.weightedErrorRate !== null ? roundTo(prevAgg.weightedErrorRate, 3) : null
    ),
    totalCostUsd: buildComparison(currAgg.totalCostUsd, prevAgg ? prevAgg.totalCostUsd : null),
    avgDailyP95Ms: buildComparison(
      currAgg.avgDailyP95Ms !== null ? roundTo(currAgg.avgDailyP95Ms, 1) : null,
      prevAgg && prevAgg.avgDailyP95Ms !== null ? roundTo(prevAgg.avgDailyP95Ms, 1) : null
    ),
    totalErrors: currAgg.errors,
  };
}

export function buildDashboardResponse(
  dataset: CleanedDataset,
  options: { service?: string; from?: string; to?: string }
): DashboardResponse {
  const { serviceFilter, from, to, spanDays, prevFrom, prevTo } = resolveDateWindow(
    dataset,
    options
  );

  const matches = (r: CleanUsageRecord, start: string, end: string): boolean =>
    r.date >= start && r.date <= end && (serviceFilter === 'all' || r.service === serviceFilter);

  const currentRecords = dataset.records.filter((r) => matches(r, from, to));
  const previousRecords =
    prevFrom && prevTo && prevTo >= dataset.minDate
      ? dataset.records.filter((r) => matches(r, prevFrom, prevTo))
      : [];

  const { insights, meta: insightsMeta } = generateInsights(dataset, serviceFilter);
  const visibleServices =
    serviceFilter === 'all'
      ? dataset.services
      : dataset.services.filter((s) => s.name === serviceFilter);

  return {
    datasetRange: {
      minDate: dataset.minDate,
      maxDate: dataset.maxDate,
      totalDays: dataset.totalCalendarDays,
    },
    filters: { service: serviceFilter, from, to },
    summary: buildSummary(from, to, spanDays, prevFrom, prevTo, currentRecords, previousRecords),
    services: buildServiceBreakdown(visibleServices, currentRecords, previousRecords, insights),
    trends: buildDailyTrends(from, to, currentRecords),
    insights,
    insightsMeta,
    dataQuality: dataset.dataQuality,
  };
}
