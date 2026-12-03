import { CleanUsageRecord, DataQualityIssue, RawUsageRecord } from '../types/usage';
import { isValidIsoDate } from '../utils/date.utils';

export interface IssueTracker {
  list: DataQualityIssue[];
  nextId: (prefix: string) => string;
}

export function createIssueTracker(): IssueTracker {
  let seq = 1;
  return {
    list: [],
    nextId: (prefix: string) => `${prefix}-${seq++}`,
  };
}

function buildCanonicalServiceMap(records: RawUsageRecord[]): Map<string, string> {
  const countsByLower = new Map<string, Map<string, number>>();
  for (const record of records) {
    if (typeof record.service !== 'string' || record.service.trim() === '') continue;
    const trimmed = record.service.trim();
    const lower = trimmed.toLowerCase();
    const variants = countsByLower.get(lower) ?? new Map<string, number>();
    variants.set(trimmed, (variants.get(trimmed) ?? 0) + 1);
    countsByLower.set(lower, variants);
  }

  const canonicalMap = new Map<string, string>();
  for (const [lower, variants] of countsByLower.entries()) {
    const sorted = [...variants.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      if (a[0] === lower) return -1;
      if (b[0] === lower) return 1;
      return a[0].localeCompare(b[0]);
    });
    canonicalMap.set(lower, sorted[0][0]);
  }
  return canonicalMap;
}

function resolveBucket(
  group: RawUsageRecord[],
  canonicalName: string,
  tracker: IssueTracker
): {
  kept: RawUsageRecord[];
  inconsistentCount: number;
  conflictCount: number;
  excludedCount: number;
} {
  if (group.length === 1) {
    const only = group[0];
    if (only.service === canonicalName) {
      return { kept: [only], inconsistentCount: 0, conflictCount: 0, excludedCount: 0 };
    }
    tracker.list.push({
      id: tracker.nextId('casing'),
      type: 'inconsistent_service_name',
      severity: 'warning',
      date: only.date,
      service: only.service,
      field: 'service',
      rawValue: only.service,
      message: `Non-canonical service name "${only.service}" on ${only.date} (canonical: "${canonicalName}") with no conflicting record.`,
      resolution: `Normalized to "${canonicalName}" because no conflicting entry existed on ${only.date}.`,
    });
    return {
      kept: [{ ...only, service: canonicalName }],
      inconsistentCount: 1,
      conflictCount: 0,
      excludedCount: 0,
    };
  }

  const canonicalEntries = group.filter((r) => r.service === canonicalName);
  const nonCanonicalEntries = group.filter((r) => r.service !== canonicalName);

  if (canonicalEntries.length === 1 && nonCanonicalEntries.length >= 1) {
    for (const ambiguous of nonCanonicalEntries) {
      tracker.list.push({
        id: tracker.nextId('ambig'),
        type: 'conflicting_record',
        severity: 'warning',
        date: ambiguous.date,
        service: ambiguous.service,
        field: 'service',
        rawValue: ambiguous.service,
        message: `Ambiguous/conflicting record "${ambiguous.service}" on ${ambiguous.date} (${ambiguous.requests.toLocaleString()} requests, p95 ${ambiguous.p95_ms ?? 'null'} ms) conflicts with existing "${canonicalName}" record.`,
        resolution: `Excluded "${ambiguous.service}" without guessing its true service identity; retained canonical "${canonicalName}" record.`,
      });
    }
    return {
      kept: [canonicalEntries[0]],
      inconsistentCount: nonCanonicalEntries.length,
      conflictCount: nonCanonicalEntries.length,
      excludedCount: nonCanonicalEntries.length,
    };
  }

  const inconsistentCount = nonCanonicalEntries.length;
  tracker.list.push({
    id: tracker.nextId('conflict'),
    type: 'conflicting_record',
    severity: 'warning',
    date: group[0].date,
    service: canonicalName,
    message: `${group.length} conflicting records found for "${canonicalName}" on ${group[0].date}.`,
    resolution:
      'Excluded conflicting records rather than guessing which measurement is authoritative.',
  });
  return {
    kept: [],
    inconsistentCount,
    conflictCount: group.length,
    excludedCount: group.length,
  };
}

export function resolveServiceConflicts(
  deduplicated: RawUsageRecord[],
  tracker: IssueTracker
): {
  candidates: RawUsageRecord[];
  inconsistentServiceNameCount: number;
  conflictingRecordCount: number;
  excludedRecordsCount: number;
} {
  const canonicalMap = buildCanonicalServiceMap(deduplicated);
  const buckets = new Map<string, RawUsageRecord[]>();

  for (const record of deduplicated) {
    const trimmed = typeof record.service === 'string' ? record.service.trim() : '';
    if (!trimmed) {
      tracker.list.push({
        id: tracker.nextId('invalid-svc'),
        type: 'invalid_measurement',
        severity: 'warning',
        date: record.date,
        service: null,
        message: `Record on ${record.date} is missing a valid service name.`,
        resolution: 'Excluded record from analytics.',
      });
      continue;
    }
    const key = `${record.date}|${trimmed.toLowerCase()}`;
    const list = buckets.get(key) ?? [];
    list.push(record);
    buckets.set(key, list);
  }

  const candidates: RawUsageRecord[] = [];
  let inconsistentServiceNameCount = 0;
  let conflictingRecordCount = 0;
  let excludedRecordsCount = 0;

  for (const group of buckets.values()) {
    const canonicalName =
      canonicalMap.get(group[0].service.trim().toLowerCase()) ?? group[0].service.trim();
    const res = resolveBucket(group, canonicalName, tracker);
    candidates.push(...res.kept);
    inconsistentServiceNameCount += res.inconsistentCount;
    conflictingRecordCount += res.conflictCount;
    excludedRecordsCount += res.excludedCount;
  }

  return {
    candidates,
    inconsistentServiceNameCount,
    conflictingRecordCount,
    excludedRecordsCount,
  };
}

function isNonNegativeFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function validateSingleRecord(
  record: RawUsageRecord,
  tracker: IssueTracker
): { clean: CleanUsageRecord | null; missingLatency: boolean; invalidCost: boolean } {
  if (
    !isValidIsoDate(record.date) ||
    !isNonNegativeFinite(record.requests) ||
    !isNonNegativeFinite(record.errors) ||
    record.errors > record.requests
  ) {
    tracker.list.push({
      id: tracker.nextId('req-err'),
      type: 'invalid_measurement',
      severity: 'warning',
      date: record.date,
      service: record.service,
      message: `Invalid request/error counts for ${record.service} on ${record.date} (requests=${record.requests}, errors=${record.errors}).`,
      resolution: 'Excluded record from request/error totals.',
    });
    return { clean: null, missingLatency: false, invalidCost: false };
  }

  const hasValidLatency = isNonNegativeFinite(record.p95_ms);
  if (!hasValidLatency) {
    tracker.list.push({
      id: tracker.nextId('p95'),
      type: 'missing_latency',
      severity: 'warning',
      date: record.date,
      service: record.service,
      field: 'p95_ms',
      rawValue: record.p95_ms,
      message: `Missing or invalid P95 latency (${String(record.p95_ms)}) for ${record.service} on ${record.date}.`,
      resolution:
        'Retained requests, errors, and cost; excluded null latency from average daily P95 denominator.',
    });
  }

  const hasValidCost = isNonNegativeFinite(record.cost_usd);
  if (!hasValidCost) {
    tracker.list.push({
      id: tracker.nextId('cost'),
      type: 'negative_cost',
      severity: 'warning',
      date: record.date,
      service: record.service,
      field: 'cost_usd',
      rawValue: record.cost_usd,
      message: `Invalid negative or missing cost (${String(record.cost_usd)}) for ${record.service} on ${record.date}.`,
      resolution:
        'Retained requests, errors, and latency; excluded negative cost from total cost calculations.',
    });
  }

  return {
    clean: {
      date: record.date,
      service: record.service,
      region: record.region || 'unknown',
      requests: record.requests,
      errors: record.errors,
      p95_ms: hasValidLatency ? record.p95_ms : null,
      cost_usd: hasValidCost ? record.cost_usd : null,
    },
    missingLatency: !hasValidLatency,
    invalidCost: !hasValidCost,
  };
}

export function validateRecordFields(
  candidates: RawUsageRecord[],
  tracker: IssueTracker
): {
  cleanRecords: CleanUsageRecord[];
  missingLatencyCount: number;
  invalidCostCount: number;
  excludedCount: number;
} {
  const cleanRecords: CleanUsageRecord[] = [];
  let missingLatencyCount = 0;
  let invalidCostCount = 0;
  let excludedCount = 0;

  for (const record of candidates) {
    const result = validateSingleRecord(record, tracker);
    if (!result.clean) {
      excludedCount++;
      continue;
    }
    if (result.missingLatency) missingLatencyCount++;
    if (result.invalidCost) invalidCostCount++;
    cleanRecords.push(result.clean);
  }

  cleanRecords.sort((a, b) =>
    a.date !== b.date ? a.date.localeCompare(b.date) : a.service.localeCompare(b.service)
  );

  return { cleanRecords, missingLatencyCount, invalidCostCount, excludedCount };
}
