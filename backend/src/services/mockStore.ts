import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import type { AnalysisData } from '../types/index.js';

const DATASET_FILES: Record<keyof AnalysisData, string> = {
  accounts: 'accounts.json',
  clusters: 'clusters.json',
  graph: 'graph.json',
  metrics: 'metrics.json',
  pr_curve: 'pr_curve.json',
  reason_codes: 'reason_codes.json',
};

let cachedMockData: AnalysisData | null = null;

async function readJsonWithFallback<T>(filename: string): Promise<T> {
  const primaryPath = path.join(config.mockDataDir, filename);
  try {
    const raw = await fs.readFile(primaryPath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    const fallbackPath = path.join(config.fallbackMockDir, filename);
    const raw = await fs.readFile(fallbackPath, 'utf8');
    return JSON.parse(raw) as T;
  }
}

/**
 * Loads and caches the baseline mock dataset matching the frontend contract.
 */
export async function getMockBaseline(): Promise<AnalysisData> {
  if (cachedMockData) return cachedMockData;

  const entries = await Promise.all(
    (Object.entries(DATASET_FILES) as [keyof AnalysisData, string][]).map(
      async ([key, filename]) => {
        const data = await readJsonWithFallback<AnalysisData[typeof key]>(filename);
        return [key, data] as const;
      }
    )
  );

  cachedMockData = Object.fromEntries(entries) as unknown as AnalysisData;
  return cachedMockData;
}
