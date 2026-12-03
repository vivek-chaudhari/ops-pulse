import { CleanedDataset, CleanUsageRecord, RawUsageRecord } from '../types/usage';
import { isValidIsoDate, listDateRange } from '../utils/date.utils';
import {
  createIssueTracker,
  IssueTracker,
  resolveServiceConflicts,
  validateRecordFields,
} from './record-validation.service';

const DATA_HANDLING_ASSUMPTIONS: string[] = [
  'Exact duplicate records are deduplicated prior to any aggregation so requests, errors, and costs are not double-counted.',
  'When an individual field is missing or invalid (e.g., null p95_ms or negative cost_usd), valid fields on that record are retained while the invalid field is excluded from its respective calculation—never replaced with zero.',
  'Records with inconsistent casing that conflict with an existing canonical service record on the same date are excluded as ambiguous rather than merged or reassigned.',
  'Missing service-day gaps are preserved without synthetic imputation; automated 7-day comparisons normalize daily averages and suppress comparisons when coverage is below 5 of 7 days.',
  'All records are sorted chronologically by date without mutating the source JSON file.',
];

function detectChronologicalIssues(rawRecords: RawUsageRecord[], tracker: IssueTracker): number {
  let outOfOrderCount = 0;
  let maxSeenDate = '';

  for (const record of rawRecords) {
    if (typeof record?.date !== 'string' || !isValidIsoDate(record.date)) {
      continue;
    }
    if (maxSeenDate !== '' && record.date < maxSeenDate) {
      outOfOrderCount++;
      tracker.list.push({
        id: tracker.nextId('order'),
        type: 'unordered_records',
        severity: 'info',
        date: record.date,
        service: record.service ?? null,
        message: `Record for ${record.service} on ${record.date} appeared after later date ${maxSeenDate}.`,
        resolution: 'Sorted all records chronologically by date and service.',
      });
    } else if (record.date > maxSeenDate) {
      maxSeenDate = record.date;
    }
  }

  return outOfOrderCount;
}

function makeExactKey(r: RawUsageRecord): string {
  return JSON.stringify([r.date, r.service, r.region, r.requests, r.errors, r.p95_ms, r.cost_usd]);
}

function deduplicateRecords(
  rawRecords: RawUsageRecord[],
  tracker: IssueTracker
): { records: RawUsageRecord[]; duplicatesRemoved: number } {
  const seenKeys = new Set<string>();
  const records: RawUsageRecord[] = [];
  let duplicatesRemoved = 0;

  for (const record of rawRecords) {
    if (!record || typeof record.date !== 'string' || !isValidIsoDate(record.date)) {
      tracker.list.push({
        id: tracker.nextId('invalid'),
        type: 'invalid_measurement',
        severity: 'warning',
        date: typeof record?.date === 'string' ? record.date : null,
        service: typeof record?.service === 'string' ? record.service : null,
        message: 'Record has missing or invalid ISO date.',
        resolution: 'Excluded record from analytics.',
      });
      continue;
    }

    const key = makeExactKey(record);
    if (seenKeys.has(key)) {
      duplicatesRemoved++;
      tracker.list.push({
        id: tracker.nextId('dup'),
        type: 'duplicate_record',
        severity: 'warning',
        date: record.date,
        service: record.service,
        message: `Exact duplicate record found for ${record.service} on ${record.date} (${record.requests.toLocaleString()} requests).`,
        resolution: 'Removed duplicate entry so metrics are not double-counted.',
      });
      continue;
    }

    seenKeys.add(key);
    records.push(record);
  }

  return { records, duplicatesRemoved };
}

function findMissingServiceDays(
  cleanRecords: CleanUsageRecord[],
  services: Array<{ name: string; region: string }>,
  allDates: string[],
  tracker: IssueTracker
): number {
  const presentSet = new Set(cleanRecords.map((r) => `${r.date}|${r.service}`));
  let missingCount = 0;

  for (const date of allDates) {
    for (const svc of services) {
      if (!presentSet.has(`${date}|${svc.name}`)) {
        missingCount++;
        tracker.list.push({
          id: tracker.nextId('missing-day'),
          type: 'missing_service_day',
          severity: 'warning',
          date,
          service: svc.name,
          message: `Missing service-day record for ${svc.name} on ${date}.`,
          resolution:
            'Reported gap transparently; avoided imputing synthetic traffic, cost, or latency.',
        });
      }
    }
  }

  return missingCount;
}

export function processUsageData(rawRecords: RawUsageRecord[]): CleanedDataset {
  const tracker = createIssueTracker();
  const outOfOrderCount = detectChronologicalIssues(rawRecords, tracker);
  const { records: deduplicated, duplicatesRemoved } = deduplicateRecords(rawRecords, tracker);
  const conflicts = resolveServiceConflicts(deduplicated, tracker);
  const validated = validateRecordFields(conflicts.candidates, tracker);
  const totalExcluded = conflicts.excludedRecordsCount + validated.excludedCount;

  const serviceRegionMap = new Map<string, string>();
  for (const r of validated.cleanRecords) {
    if (!serviceRegionMap.has(r.service)) {
      serviceRegionMap.set(r.service, r.region);
    }
  }
  const services = [...serviceRegionMap.entries()]
    .map(([name, region]) => ({ name, region }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const minDate = validated.cleanRecords[0]?.date ?? '';
  const maxDate = validated.cleanRecords[validated.cleanRecords.length - 1]?.date ?? '';
  const allDates = minDate && maxDate ? listDateRange(minDate, maxDate) : [];
  const missingServiceDayCount =
    allDates.length > 0
      ? findMissingServiceDays(validated.cleanRecords, services, allDates, tracker)
      : 0;

  return {
    records: validated.cleanRecords,
    services,
    minDate,
    maxDate,
    totalCalendarDays: allDates.length,
    dataQuality: {
      rawRecordCount: rawRecords.length,
      validRecordCount: validated.cleanRecords.length,
      expectedServiceDayCount: allDates.length * services.length,
      missingServiceDayCount,
      duplicatesRemoved,
      excludedRecordsCount: totalExcluded,
      missingLatencyCount: validated.missingLatencyCount,
      invalidCostCount: validated.invalidCostCount,
      inconsistentServiceNameCount: conflicts.inconsistentServiceNameCount,
      conflictingRecordCount: conflicts.conflictingRecordCount,
      outOfOrderCount,
      issues: tracker.list,
      assumptions: DATA_HANDLING_ASSUMPTIONS,
    },
  };
}
