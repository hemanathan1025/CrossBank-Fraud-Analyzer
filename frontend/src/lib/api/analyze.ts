import { api, apiBase, dataSource } from './client';
import type { AnalysisData, AnalyzeJob } from '@/types';

export const analysisSteps = [
  'Validating',
  'Building graph',
  'Scoring accounts',
  'Detecting clusters',
  'Evaluating',
] as const;

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      return reject(new DOMException('Analysis cancelled', 'AbortError'));
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Analysis cancelled', 'AbortError'));
      },
      { once: true }
    );
  });

export async function loadResults(jobId?: string): Promise<AnalysisData> {
  const [accounts, clusters, graph, metrics, pr_curve, reason_codes] = await Promise.all([
    api.accounts(jobId),
    api.clusters(jobId),
    api.graph(jobId),
    api.metrics(jobId),
    api.prCurve(jobId),
    api.reasonCodes(jobId),
  ]);
  return { accounts, clusters, graph, metrics, pr_curve, reason_codes };
}

function streamJobUntilDone(
  jobId: string,
  signal: AbortSignal,
  onStep: (step: string) => void
): Promise<AnalyzeJob> {
  return new Promise((resolve, reject) => {
    if (typeof EventSource === 'undefined') {
      return reject(new Error('SSE_UNAVAILABLE'));
    }

    const source = new EventSource(`${apiBase}/analyze/${encodeURIComponent(jobId)}/stream`);
    const cleanup = () => {
      source.close();
      signal.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException('Analysis cancelled', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });

    source.onmessage = (event) => {
      const job = JSON.parse(event.data) as AnalyzeJob;
      if (job.status === 'failed') {
        cleanup();
        return reject(new Error(job.error ?? 'Analysis failed'));
      }
      if (job.step) onStep(job.step);
      if (job.status === 'done') {
        cleanup();
        resolve(job);
      }
    };

    source.onerror = () => {
      cleanup();
      reject(new Error('SSE_UNAVAILABLE'));
    };
  });
}

export async function analyzeFile(
  file: File,
  signal: AbortSignal,
  onStep: (step: string) => void
): Promise<{ jobId: string | null; data: AnalysisData }> {
  if (dataSource !== 'api') {
    for (const step of analysisSteps) {
      if (signal.aborted) {
        throw new DOMException('Analysis cancelled', 'AbortError');
      }
      onStep(step);
      await wait(380, signal);
    }
    return { jobId: null, data: await loadResults() };
  }

  const form = new FormData();
  form.append('file', file);
  let response: Response;
  try {
    response = await fetch(`${apiBase}/analyze`, { method: 'POST', body: form, signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new Error(
      `Cannot connect to the backend server (${apiBase}). Please make sure the backend is running and try again.`
    );
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || `Could not start analysis (${response.status})`);
  }

  let job = (await response.json()) as AnalyzeJob;
  const jobId = job.job_id;
  if (!jobId) {
    throw new Error('The analysis service did not return a job ID');
  }

  try {
    job = await streamJobUntilDone(jobId, signal, onStep);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    if (err instanceof Error && err.message !== 'SSE_UNAVAILABLE') throw err;

    // Fallback to polling if SSE stream is unavailable
    while (job.status !== 'done') {
      if (job.status === 'failed') {
        throw new Error(job.error ?? 'Analysis failed');
      }
      onStep(job.step ?? 'Building graph');
      await wait(1000, signal);
      let status: Response;
      try {
        status = await fetch(`${apiBase}/analyze/${encodeURIComponent(jobId)}`, { signal });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        throw new Error(
          `Lost connection to the backend server (${apiBase}) while checking analysis progress.`
        );
      }
      if (!status.ok) {
        throw new Error(`Could not read analysis status (${status.status})`);
      }
      job = (await status.json()) as AnalyzeJob;
    }
  }

  onStep('Evaluating');
  return { jobId, data: await loadResults(jobId) };
}
