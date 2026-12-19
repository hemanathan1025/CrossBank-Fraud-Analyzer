import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getMockBaseline } from "./mockStore.js";
import { analyzeTransactionsWithAI } from "./aiService.js";
import {
  getJobFromFirestore,
  isFirestoreEnabled,
  listJobsFromFirestore,
  saveJobToFirestore,
} from "./firestoreService.js";
import type { AnalysisData, AnalyzeJob, TransactionRow } from "../types/index.js";

export const ANALYSIS_STEPS = [
  "Validating",
  "Building graph",
  "Scoring accounts",
  "Detecting clusters",
  "Evaluating",
] as const;

export interface JobSummary extends AnalyzeJob {
  created_at: string;
  file_name?: string;
  account_count?: number;
  cluster_count?: number;
  high_risk_count?: number;
  source?: "firestore" | "local" | "demo";
}

export interface JobRecord extends JobSummary {
  data: AnalysisData | null;
}

const DEMO_HISTORY_JOBS: JobSummary[] = [
  {
    job_id: "demo_job_01",
    status: "done",
    step: "Evaluating",
    file_name: "FIN06_demo_transactions.csv",
    account_count: 300,
    cluster_count: 6,
    high_risk_count: 83,
    source: "demo",
    created_at: "2026-12-19T10:30:00.000Z",
  },
  {
    job_id: "demo_job_02",
    status: "done",
    step: "Evaluating",
    file_name: "sample_transactions.csv",
    account_count: 300,
    cluster_count: 6,
    high_risk_count: 83,
    source: "demo",
    created_at: "2026-12-18T16:15:00.000Z",
  },
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const jobsDir = path.resolve(__dirname, "..", "..", "data", "jobs");

const jobs = new Map<string, JobRecord>();
export const jobEvents = new EventEmitter();

function emitJobUpdate(record: JobRecord): void {
  jobEvents.emit(record.job_id, {
    job_id: record.job_id,
    status: record.status,
    step: record.step,
    ...(record.error ? { error: record.error } : {}),
  } satisfies AnalyzeJob);
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function persistJob(record: JobRecord): Promise<void> {
  if (isFirestoreEnabled()) {
    try {
      await saveJobToFirestore(record);
    } catch (err) {
      console.warn("[jobStore] Firestore save failed, using local disk fallback:", err);
    }
  }

  try {
    await fs.mkdir(jobsDir, { recursive: true });
    await fs.writeFile(path.join(jobsDir, `${record.job_id}.json`), JSON.stringify(record), "utf8");
  } catch (err) {
    console.warn("[jobStore] Failed to persist job locally:", err);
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
      console.warn("[jobStore] Firestore read failed, checking local disk:", err);
    }
  }

  try {
    const raw = await fs.readFile(path.join(jobsDir, `${jobId}.json`), "utf8");
    const parsed = JSON.parse(raw) as JobRecord;
    jobs.set(jobId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function getJob(jobId: string): Promise<JobRecord | null> {
  if (jobId.startsWith("demo_job_")) {
    const demo = DEMO_HISTORY_JOBS.find((j) => j.job_id === jobId);
    if (demo) {
      return { ...demo, data: await getMockBaseline() };
    }
  }
  return jobs.get(jobId) ?? (await loadPersistedJob(jobId));
}

export async function getJobData(jobId: string): Promise<AnalysisData | null> {
  if (jobId.startsWith("demo_job_")) {
    return getMockBaseline();
  }
  const job = await getJob(jobId);
  return job?.data ?? null;
}

export async function listJobs(): Promise<JobSummary[]> {
  if (isFirestoreEnabled()) {
    try {
      const remoteJobs = await listJobsFromFirestore();
      if (remoteJobs.length > 0) {
        return remoteJobs;
      }
    } catch (err) {
      console.warn("[jobStore] Firestore list failed, falling back to local disk:", err);
    }
  }

  try {
    await fs.mkdir(jobsDir, { recursive: true });
    const files = await fs.readdir(jobsDir);
    for (const file of files) {
      if (file.endsWith(".json")) {
        const id = file.slice(0, -5);
        if (!jobs.has(id)) {
          await loadPersistedJob(id);
        }
      }
    }
  } catch {
    // Ignore directory read errors and return in-memory jobs
  }

  const realJobs: JobSummary[] = [...jobs.values()]
    .map(({ job_id, status, step, error, created_at, file_name, account_count, cluster_count, high_risk_count }) => ({
      job_id,
      status,
      step,
      ...(error ? { error } : {}),
      created_at,
      file_name,
      account_count,
      cluster_count,
      high_risk_count,
      source: "local" as const,
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return realJobs.length > 0 ? realJobs : DEMO_HISTORY_JOBS;
}

/**
 * Creates a new analysis job and runs the AI pipeline asynchronously
 * so frontend polling/SSE on GET /analyze/:job_id sees live step transitions.
 */
export function startAnalysisJob(transactions: TransactionRow[], fileName = "transactions.csv"): AnalyzeJob {
  const jobId = `job_${crypto.randomUUID().slice(0, 8)}`;
  const record: JobRecord = {
    job_id: jobId,
    status: "queued",
    step: ANALYSIS_STEPS[0],
    file_name: fileName,
    created_at: new Date().toISOString(),
    data: null,
  };
  jobs.set(jobId, record);

  void (async () => {
    try {
      record.status = "running";
      for (const step of ANALYSIS_STEPS) {
        record.step = step;
        emitJobUpdate(record);
        await sleep(250);
      }

      const baseline = await getMockBaseline();
      const result = await analyzeTransactionsWithAI(transactions, baseline);
      record.data = result;
      record.account_count = result.accounts.length;
      record.cluster_count = result.clusters.length;
      record.high_risk_count = result.accounts.filter((a) => a.risk_score >= 60).length;
      record.status = "done";
      record.step = "Evaluating";
      await persistJob(record);
      emitJobUpdate(record);
    } catch (err) {
      record.status = "failed";
      record.error = err instanceof Error ? err.message : "Analysis failed";
      await persistJob(record);
      emitJobUpdate(record);
    }
  })();

  return {
    job_id: record.job_id,
    status: record.status,
    step: record.step,
  };
}
