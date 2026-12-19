import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getMockBaseline } from './mockStore.js';
import { analyzeTransactionsWithAI } from './aiService.js';
import {
  getJobFromFirestore,
  isFirestoreEnabled,
  listJobsFromFirestore,
  saveJobToFirestore,
} from './firestoreService.js';
import type { AnalysisData, AnalyzeJob, TransactionRow } from '../types/index.js';

export const ANALYSIS_STEPS = [
  'Validating',
  'Building graph',
  'Scoring accounts',
  'Detecting clusters',
  'Evaluating',
] as const;

export interface JobRecord extends AnalyzeJob {
  created_at: string;
  data: AnalysisData | null;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const jobsDir = path.resolve(__dirname, '..', '..', 'data', 'jobs');

const jobs = new Map<string, JobRecord>();

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function persistJob(record: JobRecord): Promise<void> {
  if (isFirestoreEnabled()) {
    try {
      await saveJobToFirestore(record);
    } catch (err) {
      console.warn('[jobStore] Firestore save failed, using local disk fallback:', err);
    }
  }

  try {
    await fs.mkdir(jobsDir, { recursive: true });
    await fs.writeFile(
      path.join(jobsDir, `${record.job_id}.json`),
      JSON.stringify(record),
      'utf8'
    );
  } catch (err) {
    console.warn('[jobStore] Failed to persist job locally:', err);
  }
}

async function loadPersistedJob(jobId: string): Promise<JobRecord | null> {
  if (!/^[a-zA-Z0-9_-]+$/.test(jobId)) return null;

  if (isFirestoreEnabled()) {
    try {
      const remote = await getJobFromFirestore(jobId);
      if (remote) {
        jobs.set(jobId, remote);
        return remote;
      }
    } catch (err) {
      console.warn('[jobStore] Firestore read failed, checking local disk:', err);
    }
  }

  try {
    const raw = await fs.readFile(path.join(jobsDir, `${jobId}.json`), 'utf8');
    const parsed = JSON.parse(raw) as JobRecord;
    jobs.set(jobId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function getJob(jobId: string): Promise<JobRecord | null> {
  return jobs.get(jobId) ?? (await loadPersistedJob(jobId));
}

export async function getJobData(jobId: string): Promise<AnalysisData | null> {
  const job = await getJob(jobId);
  return job?.data ?? null;
}

export async function listJobs(): Promise<Array<AnalyzeJob & { created_at: string }>> {
  if (isFirestoreEnabled()) {
    try {
      return await listJobsFromFirestore();
    } catch (err) {
      console.warn('[jobStore] Firestore list failed, falling back to local disk:', err);
    }
  }

  try {
    await fs.mkdir(jobsDir, { recursive: true });
    const files = await fs.readdir(jobsDir);
    for (const file of files) {
      if (file.endsWith('.json')) {
        const id = file.slice(0, -5);
        if (!jobs.has(id)) {
          await loadPersistedJob(id);
        }
      }
    }
  } catch {
    // Ignore directory read errors and return in-memory jobs
  }

  return [...jobs.values()]
    .map(({ job_id, status, step, error, created_at }) => ({
      job_id,
      status,
      step,
      ...(error ? { error } : {}),
      created_at,
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/**
 * Creates a new analysis job and runs the dummy AI pipeline asynchronously
 * so frontend polling on GET /analyze/:job_id sees realistic step transitions.
 */
export function startAnalysisJob(transactions: TransactionRow[]): AnalyzeJob {
  const jobId = `job_${crypto.randomUUID().slice(0, 8)}`;
  const record: JobRecord = {
    job_id: jobId,
    status: 'queued',
    step: ANALYSIS_STEPS[0],
    created_at: new Date().toISOString(),
    data: null,
  };
  jobs.set(jobId, record);

  void (async () => {
    try {
      record.status = 'running';
      for (const step of ANALYSIS_STEPS) {
        record.step = step;
        await sleep(250);
      }

      const baseline = await getMockBaseline();
      record.data = await analyzeTransactionsWithAI(transactions, baseline);
      record.status = 'done';
      record.step = 'Evaluating';
      await persistJob(record);
    } catch (err) {
      record.status = 'failed';
      record.error = err instanceof Error ? err.message : 'Analysis failed';
      await persistJob(record);
    }
  })();

  return {
    job_id: record.job_id,
    status: record.status,
    step: record.step,
  };
}
