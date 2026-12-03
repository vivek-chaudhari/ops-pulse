export interface RawUsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
}

export interface CleanUsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
}

export type DataQualityIssueType =
  | 'duplicate_record'
  | 'missing_latency'
  | 'negative_cost'
  | 'invalid_measurement'
  | 'inconsistent_service_name'
  | 'conflicting_record'
  | 'missing_service_day'
  | 'unordered_records';

export interface DataQualityIssue {
  id: string;
  type: DataQualityIssueType;
  severity: 'info' | 'warning';
  date: string | null;
  service: string | null;
  field?: string;
  rawValue?: string | number | null;
  message: string;
  resolution: string;
}

export interface DataQualityReport {
  rawRecordCount: number;
  validRecordCount: number;
  expectedServiceDayCount: number;
  missingServiceDayCount: number;
  duplicatesRemoved: number;
  excludedRecordsCount: number;
  missingLatencyCount: number;
  invalidCostCount: number;
  inconsistentServiceNameCount: number;
  conflictingRecordCount: number;
  outOfOrderCount: number;
  issues: DataQualityIssue[];
  assumptions: string[];
}

export interface CleanedDataset {
  records: CleanUsageRecord[];
  services: Array<{ name: string; region: string }>;
  minDate: string;
  maxDate: string;
  totalCalendarDays: number;
  dataQuality: DataQualityReport;
}

export interface KpiComparison {
  current: number | null;
  previous: number | null;
  absoluteDelta: number | null;
  percentChange: number | null;
}

export interface DashboardSummary {
  period: {
    from: string;
    to: string;
    days: number;
  };
  previousPeriod: {
    from: string;
    to: string;
    days: number;
    hasData: boolean;
  } | null;
  totalRequests: KpiComparison;
  weightedErrorRate: KpiComparison;
  totalCostUsd: KpiComparison;
  avgDailyP95Ms: KpiComparison;
  totalErrors: number;
}

export interface ServiceMetrics {
  service: string;
  region: string;
  requests: number;
  errors: number;
  weightedErrorRate: number | null;
  avgDailyP95Ms: number | null;
  totalCostUsd: number;
  avgDailyCostUsd: number | null;
  daysWithData: number;
  daysWithLatency: number;
  daysWithValidCost: number;
  status: 'healthy' | 'warning' | 'critical';
  previousPeriod: {
    weightedErrorRate: number | null;
    avgDailyP95Ms: number | null;
    totalCostUsd: number;
    avgDailyCostUsd: number | null;
  } | null;
}

export interface DailyTrendPoint {
  date: string;
  requests: number;
  errors: number;
  weightedErrorRate: number | null;
  avgDailyP95Ms: number | null;
  totalCostUsd: number;
  reportingServices: number;
}

export type InsightMetric = 'error_rate' | 'p95_latency' | 'cost';
export type InsightSeverity = 'warning' | 'critical';

export interface OperationalInsight {
  id: string;
  service: string;
  region: string;
  metric: InsightMetric;
  metricLabel: string;
  severity: InsightSeverity;
  previousValue: number;
  currentValue: number;
  unit: string;
  absoluteChange: number;
  percentChange: number;
  previousCoverageDays: number;
  currentCoverageDays: number;
  summary: string;
  suggestedInvestigation: string;
}

export interface InsightsMethodology {
  currentWindow: { from: string; to: string };
  previousWindow: { from: string; to: string };
  minCoverageDays: number;
  minRequestsForErrorRate: number;
  suppressedComparisons: Array<{
    service: string;
    metric: string;
    reason: string;
  }>;
  thresholds: {
    errorRate: string;
    p95Latency: string;
    operationalCost: string;
  };
}

export interface DashboardResponse {
  datasetRange: {
    minDate: string;
    maxDate: string;
    totalDays: number;
  };
  filters: {
    service: string;
    from: string;
    to: string;
  };
  summary: DashboardSummary;
  services: ServiceMetrics[];
  trends: DailyTrendPoint[];
  insights: OperationalInsight[];
  insightsMeta: InsightsMethodology;
  dataQuality: DataQualityReport;
}

export interface ServicesResponse {
  services: Array<{ name: string; region: string }>;
  datasetRange: {
    minDate: string;
    maxDate: string;
    totalDays: number;
  };
}
