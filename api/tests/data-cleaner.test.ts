import path from 'path';
import { processUsageData } from '../src/services/data-cleaner.service';
import { loadDataset } from '../src/services/data-loader.service';
import { RawUsageRecord } from '../src/types/usage';

describe('processUsageData', () => {
  it('removes exact duplicate records and tracks them in data quality', () => {
    const raw: RawUsageRecord[] = [
      {
        date: '2026-10-12',
        service: 'payments-api',
        region: 'ap-south-1',
        requests: 1000,
        errors: 10,
        p95_ms: 150,
        cost_usd: 50,
      },
      {
        date: '2026-10-12',
        service: 'payments-api',
        region: 'ap-south-1',
        requests: 1000,
        errors: 10,
        p95_ms: 150,
        cost_usd: 50,
      },
    ];

    const result = processUsageData(raw);
    expect(result.records).toHaveLength(1);
    expect(result.dataQuality.duplicatesRemoved).toBe(1);
    expect(result.dataQuality.issues.some((i) => i.type === 'duplicate_record')).toBe(true);
  });

  it('retains valid fields when p95_ms is null or cost_usd is negative without zero-filling', () => {
    const raw: RawUsageRecord[] = [
      {
        date: '2026-10-05',
        service: 'media-resize',
        region: 'us-east-1',
        requests: 5000,
        errors: 50,
        p95_ms: null,
        cost_usd: 75.5,
      },
      {
        date: '2026-10-06',
        service: 'media-resize',
        region: 'us-east-1',
        requests: 4000,
        errors: 40,
        p95_ms: 400,
        cost_usd: -20.0,
      },
    ];

    const result = processUsageData(raw);
    expect(result.records).toHaveLength(2);
    expect(result.records[0].p95_ms).toBeNull();
    expect(result.records[0].cost_usd).toBe(75.5);
    expect(result.records[0].requests).toBe(5000);

    expect(result.records[1].p95_ms).toBe(400);
    expect(result.records[1].cost_usd).toBeNull();
    expect(result.records[1].requests).toBe(4000);

    expect(result.dataQuality.missingLatencyCount).toBe(1);
    expect(result.dataQuality.invalidCostCount).toBe(1);
  });

  it('excludes ambiguous conflicting service records rather than guessing identity', () => {
    const raw: RawUsageRecord[] = [
      {
        date: '2026-10-18',
        service: 'payments-api',
        region: 'ap-south-1',
        requests: 90000,
        errors: 200,
        p95_ms: 170,
        cost_usd: 90,
      },
      {
        date: '2026-10-19',
        service: 'payments-api',
        region: 'ap-south-1',
        requests: 95000,
        errors: 400,
        p95_ms: 180,
        cost_usd: 95,
      },
      {
        date: '2026-10-19',
        service: 'Payments-API',
        region: 'ap-south-1',
        requests: 588000,
        errors: 700,
        p95_ms: 46,
        cost_usd: 147,
      },
    ];

    const result = processUsageData(raw);
    expect(result.records).toHaveLength(2);
    expect(result.records.every((r) => r.service === 'payments-api')).toBe(true);
    expect(result.records.find((r) => r.date === '2026-10-19')?.requests).toBe(95000);
    expect(result.dataQuality.conflictingRecordCount).toBe(1);
    expect(result.dataQuality.excludedRecordsCount).toBe(1);
  });

  it('sorts chronologically unordered records and reports missing service-days', () => {
    const raw: RawUsageRecord[] = [
      {
        date: '2026-10-03',
        service: 'auth-api',
        region: 'ap-south-1',
        requests: 1000,
        errors: 5,
        p95_ms: 90,
        cost_usd: 20,
      },
      {
        date: '2026-10-01',
        service: 'auth-api',
        region: 'ap-south-1',
        requests: 1000,
        errors: 5,
        p95_ms: 95,
        cost_usd: 20,
      },
    ];

    const result = processUsageData(raw);
    expect(result.records.map((r) => r.date)).toEqual(['2026-10-01', '2026-10-03']);
    expect(result.dataQuality.outOfOrderCount).toBe(1);
    expect(result.dataQuality.missingServiceDayCount).toBe(1);
  });

  it('accurately detects all real data quality issues in service-usage.json', () => {
    const datasetPath = path.resolve(__dirname, '..', 'data', 'service-usage.json');
    const dataset = loadDataset(datasetPath);

    expect(dataset.minDate).toBe('2026-10-01');
    expect(dataset.maxDate).toBe('2026-10-30');
    expect(dataset.services).toHaveLength(8);
    expect(dataset.dataQuality.rawRecordCount).toBe(241);
    expect(dataset.dataQuality.duplicatesRemoved).toBe(1);
    expect(dataset.dataQuality.missingLatencyCount).toBe(2);
    expect(dataset.dataQuality.invalidCostCount).toBe(1);
    expect(dataset.dataQuality.conflictingRecordCount).toBe(1);
    expect(dataset.dataQuality.missingServiceDayCount).toBe(1);
    expect(dataset.dataQuality.outOfOrderCount).toBeGreaterThanOrEqual(1);
    expect(dataset.dataQuality.validRecordCount).toBe(239);
  });
});
