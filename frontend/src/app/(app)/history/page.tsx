'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Database, RefreshCw } from 'lucide-react';
import { PageHeading, State } from '@/components/ui';
import { apiBase, dataSource } from '@/lib/api/client';
import { loadResults } from '@/lib/api/analyze';
import { useAnalysis } from '@/store/analysis';
import { useToast } from '@/store/toast';
import type { AnalyzeJob } from '@/types';

interface HistoryJob extends AnalyzeJob {
  created_at: string;
  file_name?: string;
  account_count?: number;
  cluster_count?: number;
  high_risk_count?: number;
  source?: 'firestore' | 'local' | 'demo';
}

const DEMO_HISTORY: HistoryJob[] = [
  {
    job_id: 'demo_job_01',
    status: 'done',
    step: 'Evaluating',
    file_name: 'FIN06_demo_transactions.csv',
    account_count: 300,
    cluster_count: 6,
    high_risk_count: 83,
    source: 'demo',
    created_at: '2026-12-19T10:30:00.000Z',
  },
  {
    job_id: 'demo_job_02',
    status: 'done',
    step: 'Evaluating',
    file_name: 'sample_transactions.csv',
    account_count: 300,
    cluster_count: 6,
    high_risk_count: 83,
    source: 'demo',
    created_at: '2026-12-18T16:15:00.000Z',
  },
];

async function fetchHistory(): Promise<HistoryJob[]> {
  if (dataSource !== 'api') return DEMO_HISTORY;
  try {
    const res = await fetch(`${apiBase}/jobs`);
    if (res.ok) {
      const list = (await res.json()) as HistoryJob[];
      return list.length > 0 ? list : DEMO_HISTORY;
    }
  } catch {
    // Fall back to demo history when backend is offline
  }
  return DEMO_HISTORY;
}

export default function HistoryPage() {
  const router = useRouter();
  const setRecord = useAnalysis((s) => s.setRecord);
  const toast = useToast((s) => s.show);
  const [loadingJobId, setLoadingJobId] = useState<string | null>(null);

  const history = useQuery({
    queryKey: ['history', dataSource],
    queryFn: fetchHistory,
  });

  const loadJob = async (job: HistoryJob) => {
    setLoadingJobId(job.job_id);
    try {
      const useJobParam = dataSource === 'api' ? job.job_id : undefined;
      const data = await loadResults(useJobParam);
      setRecord({
        currentFileName: job.file_name || `${job.job_id}.csv`,
        uploadedAt: job.created_at,
        status: 'complete',
        jobId: dataSource === 'api' ? job.job_id : null,
        data,
      });
      toast(`Loaded analysis ${job.file_name || job.job_id}`);
      router.push('/');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load job results');
    } finally {
      setLoadingJobId(null);
    }
  };

  if (history.isLoading) {
    return <div className="skeleton" style={{ height: 340 }} />;
  }
  if (history.error) {
    return (
      <State
        error={(history.error as Error).message}
        onRetry={() => void history.refetch()}
      />
    );
  }

  const rows = history.data ?? [];

  return (
    <>
      <PageHeading
        eyebrow="ANALYSIS HISTORY"
        title="Saved investigations"
        description="Browse past cross-bank runs from Firestore or demo history and reopen any result."
        action={
          <button
            className="button secondary"
            onClick={() => void history.refetch()}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        }
      />

      <section className="card table-card">
        <div className="table-head">
          <div>
            <div className="card-title">Recent analysis jobs</div>
            <div className="card-caption">
              {rows.length} {rows.length === 1 ? 'record' : 'records'} available
            </div>
          </div>
          <span className="tag">
            <Database size={12} style={{ display: 'inline', marginRight: 5 }} />
            {rows[0]?.source === 'firestore'
              ? 'Firestore'
              : rows[0]?.source === 'local'
                ? 'Local Storage'
                : 'Demo Mode'}
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Job ID</th>
                <th>Dataset</th>
                <th>Status</th>
                <th>Accounts</th>
                <th>Clusters</th>
                <th>High-Risk</th>
                <th>Source</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((job) => (
                <tr key={job.job_id}>
                  <td className="acct-id">{job.job_id}</td>
                  <td>{job.file_name || 'transactions.csv'}</td>
                  <td>
                    <span
                      className={`risk-badge ${
                        job.status === 'done'
                          ? 'risk-low'
                          : job.status === 'failed'
                            ? 'risk-critical'
                            : 'risk-medium'
                      }`}
                    >
                      <i />
                      {job.status}
                    </span>
                  </td>
                  <td>{job.account_count ?? '—'}</td>
                  <td>{job.cluster_count ?? '—'}</td>
                  <td>{job.high_risk_count ?? '—'}</td>
                  <td>
                    <span className="pattern-pill">{job.source ?? 'local'}</span>
                  </td>
                  <td>{new Date(job.created_at).toLocaleString()}</td>
                  <td>
                    <button
                      className="button primary"
                      disabled={job.status !== 'done' || loadingJobId === job.job_id}
                      onClick={() => void loadJob(job)}
                    >
                      {loadingJobId === job.job_id ? 'Loading…' : 'Load results'}
                      <ArrowRight size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
