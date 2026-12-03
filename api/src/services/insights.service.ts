import {
  CleanedDataset,
  CleanUsageRecord,
  InsightsMethodology,
  OperationalInsight,
} from '../types/usage';
import { addDays } from '../utils/date.utils';

const MIN_COVERAGE_DAYS = 5;
const MIN_REQUESTS_FOR_ERROR_RATE = 1000;

export interface AggregateAccumulator {
  requests: number;
  errors: number;
  weightedErrorRate: number | null;
  avgDailyP95Ms: number | null;
  totalCostUsd: number;
  avgDailyCostUsd: number | null;
  daysWithData: number;
  daysWithLatency: number;
  daysWithValidCost: number;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function aggregateRecords(records: CleanUsageRecord[]): AggregateAccumulator {
  let requests = 0;
  let errors = 0;
  let latencySum = 0;
  let daysWithLatency = 0;
  let costSum = 0;
  let daysWithValidCost = 0;

  for (const r of records) {
    requests += r.requests;
    errors += r.errors;
    if (r.p95_ms !== null) {
      latencySum += r.p95_ms;
      daysWithLatency++;
    }
    if (r.cost_usd !== null) {
      costSum += r.cost_usd;
      daysWithValidCost++;
    }
  }

  return {
    requests,
    errors,
    weightedErrorRate: requests > 0 ? (errors / requests) * 100 : null,
    avgDailyP95Ms: daysWithLatency > 0 ? latencySum / daysWithLatency : null,
    totalCostUsd: roundTo(costSum, 2),
    avgDailyCostUsd: daysWithValidCost > 0 ? costSum / daysWithValidCost : null,
    daysWithData: records.length,
    daysWithLatency,
    daysWithValidCost,
  };
}

function describeThresholds(): InsightsMethodology['thresholds'] {
  return {
    errorRate:
      'Warning: ≥25% relative and ≥0.25 pp absolute increase; Critical: ≥100% relative or ≥1.0 pp absolute increase.',
    p95Latency:
      'Warning: ≥25% relative and ≥25 ms absolute increase; Critical: ≥100% relative or ≥200 ms absolute increase.',
    operationalCost:
      'Warning: ≥20% relative and ≥$10/day increase (normalized by valid cost days); Critical: ≥50% relative or ≥$50/day increase.',
  };
}

function evaluateErrorRateInsight(
  svc: { name: string; region: string },
  prevAgg: AggregateAccumulator,
  currAgg: AggregateAccumulator,
  suppressed: InsightsMethodology['suppressedComparisons']
): OperationalInsight | null {
  if (prevAgg.daysWithData < MIN_COVERAGE_DAYS || currAgg.daysWithData < MIN_COVERAGE_DAYS) {
    suppressed.push({
      service: svc.name,
      metric: 'error_rate',
      reason: `Insufficient daily coverage (${prevAgg.daysWithData}/7 prior days, ${currAgg.daysWithData}/7 latest days; minimum ${MIN_COVERAGE_DAYS} required).`,
    });
    return null;
  }
  if (
    prevAgg.requests < MIN_REQUESTS_FOR_ERROR_RATE ||
    currAgg.requests < MIN_REQUESTS_FOR_ERROR_RATE
  ) {
    suppressed.push({
      service: svc.name,
      metric: 'error_rate',
      reason: 'Insufficient request volume for reliable error-rate baseline comparison.',
    });
    return null;
  }
  if (
    prevAgg.weightedErrorRate === null ||
    currAgg.weightedErrorRate === null ||
    prevAgg.weightedErrorRate <= 0
  ) {
    return null;
  }

  const absDiffPp = currAgg.weightedErrorRate - prevAgg.weightedErrorRate;
  const relPct = (absDiffPp / prevAgg.weightedErrorRate) * 100;
  if (relPct < 25 || absDiffPp < 0.25) return null;

  const severity = relPct >= 100 || absDiffPp >= 1.0 ? 'critical' : 'warning';
  return {
    id: `insight-${svc.name}-error_rate`,
    service: svc.name,
    region: svc.region,
    metric: 'error_rate',
    metricLabel: 'Weighted Error Rate',
    severity,
    previousValue: roundTo(prevAgg.weightedErrorRate, 2),
    currentValue: roundTo(currAgg.weightedErrorRate, 2),
    unit: '%',
    absoluteChange: roundTo(absDiffPp, 2),
    percentChange: roundTo(relPct, 1),
    previousCoverageDays: prevAgg.daysWithData,
    currentCoverageDays: currAgg.daysWithData,
    summary: `${svc.name} weighted error rate rose from ${prevAgg.weightedErrorRate.toFixed(2)}% to ${currAgg.weightedErrorRate.toFixed(2)}% (+${relPct.toFixed(1)}%, +${absDiffPp.toFixed(2)} pp).`,
    suggestedInvestigation: `Inspect recent deployments, upstream dependency failures, and 5xx error logs for ${svc.name} in ${svc.region}.`,
  };
}

function evaluateLatencyInsight(
  svc: { name: string; region: string },
  prevAgg: AggregateAccumulator,
  currAgg: AggregateAccumulator,
  suppressed: InsightsMethodology['suppressedComparisons']
): OperationalInsight | null {
  if (prevAgg.daysWithLatency < MIN_COVERAGE_DAYS || currAgg.daysWithLatency < MIN_COVERAGE_DAYS) {
    suppressed.push({
      service: svc.name,
      metric: 'p95_latency',
      reason: `Insufficient latency coverage (${prevAgg.daysWithLatency}/7 prior days, ${currAgg.daysWithLatency}/7 latest days; minimum ${MIN_COVERAGE_DAYS} required).`,
    });
    return null;
  }
  if (
    prevAgg.avgDailyP95Ms === null ||
    currAgg.avgDailyP95Ms === null ||
    prevAgg.avgDailyP95Ms <= 0
  ) {
    return null;
  }

  const absDiffMs = currAgg.avgDailyP95Ms - prevAgg.avgDailyP95Ms;
  const relPct = (absDiffMs / prevAgg.avgDailyP95Ms) * 100;
  if (relPct < 25 || absDiffMs < 25) return null;

  const severity = relPct >= 100 || absDiffMs >= 200 ? 'critical' : 'warning';
  return {
    id: `insight-${svc.name}-p95_latency`,
    service: svc.name,
    region: svc.region,
    metric: 'p95_latency',
    metricLabel: 'Average Daily P95 Latency',
    severity,
    previousValue: roundTo(prevAgg.avgDailyP95Ms, 1),
    currentValue: roundTo(currAgg.avgDailyP95Ms, 1),
    unit: 'ms',
    absoluteChange: roundTo(absDiffMs, 1),
    percentChange: roundTo(relPct, 1),
    previousCoverageDays: prevAgg.daysWithLatency,
    currentCoverageDays: currAgg.daysWithLatency,
    summary: `${svc.name} average daily P95 latency degraded from ${prevAgg.avgDailyP95Ms.toFixed(1)} ms to ${currAgg.avgDailyP95Ms.toFixed(1)} ms (+${relPct.toFixed(1)}%, +${absDiffMs.toFixed(1)} ms).`,
    suggestedInvestigation: `Check slow queries, connection pool saturation, CPU/memory pressure, and timeout/retry amplification on ${svc.name} (${svc.region}).`,
  };
}

function evaluateCostInsight(
  svc: { name: string; region: string },
  prevAgg: AggregateAccumulator,
  currAgg: AggregateAccumulator,
  suppressed: InsightsMethodology['suppressedComparisons']
): OperationalInsight | null {
  if (
    prevAgg.daysWithValidCost < MIN_COVERAGE_DAYS ||
    currAgg.daysWithValidCost < MIN_COVERAGE_DAYS
  ) {
    suppressed.push({
      service: svc.name,
      metric: 'cost',
      reason: `Insufficient valid cost coverage (${prevAgg.daysWithValidCost}/7 prior days, ${currAgg.daysWithValidCost}/7 latest days; minimum ${MIN_COVERAGE_DAYS} required).`,
    });
    return null;
  }
  if (
    prevAgg.avgDailyCostUsd === null ||
    currAgg.avgDailyCostUsd === null ||
    prevAgg.avgDailyCostUsd <= 0
  ) {
    return null;
  }

  const absDiffUsd = currAgg.avgDailyCostUsd - prevAgg.avgDailyCostUsd;
  const relPct = (absDiffUsd / prevAgg.avgDailyCostUsd) * 100;
  if (relPct < 20 || absDiffUsd < 10) return null;

  const severity = relPct >= 50 || absDiffUsd >= 50 ? 'critical' : 'warning';
  return {
    id: `insight-${svc.name}-cost`,
    service: svc.name,
    region: svc.region,
    metric: 'cost',
    metricLabel: 'Average Daily Cost',
    severity,
    previousValue: roundTo(prevAgg.avgDailyCostUsd, 2),
    currentValue: roundTo(currAgg.avgDailyCostUsd, 2),
    unit: 'USD/day',
    absoluteChange: roundTo(absDiffUsd, 2),
    percentChange: roundTo(relPct, 1),
    previousCoverageDays: prevAgg.daysWithValidCost,
    currentCoverageDays: currAgg.daysWithValidCost,
    summary: `${svc.name} average daily cost increased from $${prevAgg.avgDailyCostUsd.toFixed(2)}/day to $${currAgg.avgDailyCostUsd.toFixed(2)}/day (+${relPct.toFixed(1)}%).`,
    suggestedInvestigation: `Review autoscaling policies, instance sizing, retry volume, and traffic anomalies for ${svc.name} in ${svc.region}.`,
  };
}

export function generateInsights(
  dataset: CleanedDataset,
  serviceFilter: string
): { insights: OperationalInsight[]; meta: InsightsMethodology } {
  if (!dataset.maxDate) {
    return {
      insights: [],
      meta: {
        currentWindow: { from: '', to: '' },
        previousWindow: { from: '', to: '' },
        minCoverageDays: MIN_COVERAGE_DAYS,
        minRequestsForErrorRate: MIN_REQUESTS_FOR_ERROR_RATE,
        suppressedComparisons: [],
        thresholds: describeThresholds(),
      },
    };
  }

  const currTo = dataset.maxDate;
  const currFrom = addDays(currTo, -6);
  const prevTo = addDays(currFrom, -1);
  const prevFrom = addDays(prevTo, -6);

  const insights: OperationalInsight[] = [];
  const suppressedComparisons: InsightsMethodology['suppressedComparisons'] = [];
  const targetServices =
    serviceFilter === 'all'
      ? dataset.services
      : dataset.services.filter((s) => s.name === serviceFilter);

  const evaluators = [evaluateErrorRateInsight, evaluateLatencyInsight, evaluateCostInsight];

  for (const svc of targetServices) {
    const prevAgg = aggregateRecords(
      dataset.records.filter(
        (r) => r.service === svc.name && r.date >= prevFrom && r.date <= prevTo
      )
    );
    const currAgg = aggregateRecords(
      dataset.records.filter(
        (r) => r.service === svc.name && r.date >= currFrom && r.date <= currTo
      )
    );
    for (const evaluate of evaluators) {
      const candidate = evaluate(svc, prevAgg, currAgg, suppressedComparisons);
      if (candidate) insights.push(candidate);
    }
  }

  insights.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return b.percentChange - a.percentChange;
  });

  return {
    insights,
    meta: {
      currentWindow: { from: currFrom, to: currTo },
      previousWindow: { from: prevFrom, to: prevTo },
      minCoverageDays: MIN_COVERAGE_DAYS,
      minRequestsForErrorRate: MIN_REQUESTS_FOR_ERROR_RATE,
      suppressedComparisons,
      thresholds: describeThresholds(),
    },
  };
}
