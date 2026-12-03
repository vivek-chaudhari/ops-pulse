import fs from 'fs';
import path from 'path';
import { CleanedDataset, RawUsageRecord } from '../types/usage';
import { processUsageData } from './data-cleaner.service';

let cachedDataset: CleanedDataset | null = null;

export function loadDataset(filePath?: string): CleanedDataset {
  if (!filePath && cachedDataset) {
    return cachedDataset;
  }

  const resolvedPath =
    filePath ?? path.resolve(__dirname, '..', '..', 'data', 'service-usage.json');
  const rawJson = fs.readFileSync(resolvedPath, 'utf8');
  const parsed: RawUsageRecord[] = JSON.parse(rawJson);
  const cleaned = processUsageData(parsed);

  if (!filePath) {
    cachedDataset = cleaned;
  }
  return cleaned;
}

export function clearDatasetCache(): void {
  cachedDataset = null;
}
