import path from 'path';
import {
  aggregateRecords,
  buildDashboardResponse,
  generateInsights,
} from '../src/services/analytics.service';
import { processUsageData } from '../src/services/data-cleaner.service';
import { loadDataset } from '../src/services/data-loader.service';
import { CleanUsageRecord, RawUsageRecord } from '../src/types/usage';

function makeDailySeries(
  service: string,
  dates: string[],
  overrides?: (date: string, index: number) => Partial<RawUsageRecord>
): RawUsageRecord[] {
  return dates.map((date, idx) => ({
    date,
    service,
    region: 'ap-south-1',
    requests: 100_000,
    errors: 200,
    p95_ms: 100,
    cost_usd: 50,
    ...(overrides ? overrides(date, idx) : {}),
  }));
}

describe('aggregateRecords & weighted error rate', () => {
  it('computes weighted error rate (totalErrors / totalRequests * 100), not unweighted mean of daily rates', () => {
    const records: CleanUsageRecord[] = [
      {
        date: '2026-10-01',
        service: 'auth-api',
        region: 'ap-south-1',
        requests: 1000,
        errors: 100,
        p95_ms: 100,
        cost_usd: 10,
      },
      {
        date: '2026-10-02',
        service: 'auth-api',
        region: 'ap-south-1',
        requests: 99_000,
        errors: 0,
        p95_ms: 200,
        cost_usd: 20,
      },
    ];

    const agg = aggregateRecords(records);
    expect(agg.weightedErrorRate).toBeCloseTo(0.1, 5);
    expect(agg.avgDailyP95Ms).toBeCloseTo(150, 5);
    expect(agg.totalCostUsd).toBe(30);
  });

  it('handles zero requests, missing latency, and empty datasets without NaN or Infinity', () => {
    const empty = aggregateRecords([]);
    expect(empty.requests).toBe(0);
    expect(empty.weightedErrorRate).toBeNull();
    expect(empty.avgDailyP95Ms).toBeNull();
    expect(empty.totalCostUsd).toBe(0);

    const zeroReq = aggregateRecords([
      {
        date: '2026-10-01',
        service: 'auth-api',
        region: 'ap-south-1',
        requests: 0,
        errors: 0,
        p95_ms: null,
        cost_usd: null,
      },
    ]);
    expect(zeroReq.weightedErrorRate).toBeNull();
    expect(zeroReq.avgDailyP95Ms).toBeNull();
    expect(zeroReq.totalCostUsd).toBe(0);
  });
});

describe('service filtering and date range anchoring', () => {
  it('defaults to the latest 7 calendar days anchored to dataset maxDate and filters consistently by service', () => {
    const dates = Array.from({ length: 14 }, (_, i) => {
      const day = String(i + 1).padStart(2, '0');
      return `2026-10-${day}`;
    });
    const raw = [
      ...makeDailySeries('auth-api', dates, () => ({ requests: 10_000, errors: 10, cost_usd: 20 })),
      ...makeDailySeries('search', dates, () => ({ requests: 20_000, errors: 400, cost_usd: 40 })),
    ];
    const dataset = processUsageData(raw);

    const allResp = buildDashboardResponse(dataset, {});
    expect(allResp.filters.from).toBe('2026-10-08');
    expect(allResp.filters.to).toBe('2026-10-14');
    expect(allResp.services).toHaveLength(2);
    expect(allResp.summary.totalRequests.current).toBe(7 * 30_000);

    const authResp = buildDashboardResponse(dataset, { service: 'auth-api' });
    expect(authResp.services).toHaveLength(1);
    expect(authResp.services[0].service).toBe('auth-api');
    expect(authResp.summary.totalRequests.current).toBe(7 * 10_000);
    expect(authResp.summary.weightedErrorRate.current).toBeCloseTo(0.1, 3);
    expect(authResp.trends).toHaveLength(7);
    expect(authResp.trends.every((t) => t.requests === 10_000)).toBe(true);
  });
});

describe('automated degradation detection', () => {
  it('detects error rate, latency, and cost deterioration against a service baseline', () => {
    const dates = Array.from({ length: 14 }, (_, i) => {
      const day = String(i + 1).padStart(2, '0');
      return `2026-10-${day}`;
    });

    const raw = [
      ...makeDailySeries('search', dates, (_date, idx) =>
        idx >= 7
          ? { requests: 100_000, errors: 2500, p95_ms: 450, cost_usd: 120 }
          : { requests: 100_000, errors: 500, p95_ms: 150, cost_usd: 60 }
      ),
      ...makeDailySeries('auth-api', dates),
    ];

    const dataset = processUsageData(raw);
    const { insights } = generateInsights(dataset, 'all');

    const searchInsights = insights.filter((i) => i.service === 'search');
    expect(searchInsights.map((i) => i.metric).sort()).toEqual([
      'cost',
      'error_rate',
      'p95_latency',
    ]);
    expect(insights.some((i) => i.service === 'auth-api')).toBe(false);
  });

  it('suppresses comparisons when data coverage is below minimum threshold', () => {
    const prevDates = ['2026-10-01', '2026-10-02'];
    const currDates = [
      '2026-10-08',
      '2026-10-09',
      '2026-10-10',
      '2026-10-11',
      '2026-10-12',
      '2026-10-13',
      '2026-10-14',
    ];
    const raw = [
      ...makeDailySeries('search', prevDates, () => ({ errors: 100, p95_ms: 100, cost_usd: 20 })),
      ...makeDailySeries('search', currDates, () => ({
        errors: 5000,
        p95_ms: 900,
        cost_usd: 200,
      })),
    ];
    const dataset = processUsageData(raw);
    const { insights, meta } = generateInsights(dataset, 'all');

    expect(insights).toHaveLength(0);
    expect(meta.suppressedComparisons.length).toBeGreaterThanOrEqual(1);
  });

  it('flags search deterioration in real dataset without false positive on web-gateway missing day', () => {
    const datasetPath = path.resolve(__dirname, '..', 'data', 'service-usage.json');
    const dataset = loadDataset(datasetPath);
    const { insights } = generateInsights(dataset, 'all');

    expect(insights.some((i) => i.service === 'search' && i.metric === 'error_rate')).toBe(true);
    expect(insights.some((i) => i.service === 'search' && i.metric === 'p95_latency')).toBe(true);
    expect(insights.some((i) => i.service === 'web-gateway')).toBe(false);
  });
});
