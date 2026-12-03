import { Router, Request, Response } from 'express';
import { buildDashboardResponse } from '../services/analytics.service';
import { loadDataset } from '../services/data-loader.service';
import { CleanedDataset } from '../types/usage';
import { isValidIsoDate } from '../utils/date.utils';

export const dashboardRouter = Router();

function parseQueryString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function validateServiceFilter(rawService: string, dataset: CleanedDataset): string | null {
  if (!rawService || rawService === 'all') {
    return null;
  }
  const exists = dataset.services.some((s) => s.name === rawService);
  if (exists) {
    return null;
  }
  const available = dataset.services.map((s) => s.name).join(', ');
  return `Unknown service "${rawService}". Available services: ${available}.`;
}

function validateDateRange(rawFrom: string, rawTo: string, maxDate: string): string[] {
  const errors: string[] = [];
  const fromValid = !rawFrom || isValidIsoDate(rawFrom);
  const toValid = !rawTo || isValidIsoDate(rawTo);

  if (!fromValid) errors.push(`Invalid "from" date "${rawFrom}". Expected YYYY-MM-DD.`);
  if (!toValid) errors.push(`Invalid "to" date "${rawTo}". Expected YYYY-MM-DD.`);
  if (!fromValid || !toValid) return errors;

  if (rawFrom && rawTo && rawFrom > rawTo) {
    errors.push(`"from" date (${rawFrom}) cannot be after "to" date (${rawTo}).`);
  } else if (rawFrom && !rawTo && maxDate && rawFrom > maxDate) {
    errors.push(
      `"from" date (${rawFrom}) is after the latest available dataset date (${maxDate}).`
    );
  }
  return errors;
}

function validateDashboardQuery(
  rawService: string,
  rawFrom: string,
  rawTo: string,
  dataset: CleanedDataset
): string[] {
  const serviceError = validateServiceFilter(rawService, dataset);
  const dateErrors = validateDateRange(rawFrom, rawTo, dataset.maxDate);
  return serviceError ? [serviceError, ...dateErrors] : dateErrors;
}

dashboardRouter.get('/services', (_req: Request, res: Response) => {
  const dataset = loadDataset();
  res.json({
    services: dataset.services,
    datasetRange: {
      minDate: dataset.minDate,
      maxDate: dataset.maxDate,
      totalDays: dataset.totalCalendarDays,
    },
  });
});

dashboardRouter.get('/dashboard', (req: Request, res: Response) => {
  const dataset = loadDataset();
  const rawService = parseQueryString(req.query.service);
  const rawFrom = parseQueryString(req.query.from);
  const rawTo = parseQueryString(req.query.to);

  const errors = validateDashboardQuery(rawService, rawFrom, rawTo, dataset);
  if (errors.length > 0) {
    res.status(400).json({
      statusCode: 400,
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
      error: 'Invalid query parameters',
      details: errors,
    });
    return;
  }

  res.json(
    buildDashboardResponse(dataset, {
      service: rawService || 'all',
      from: rawFrom || undefined,
      to: rawTo || undefined,
    })
  );
});
