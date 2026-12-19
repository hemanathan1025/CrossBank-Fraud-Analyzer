'use client';
import { apiBase, dataSource } from '@/lib/api/client';
import { useAnalysis } from '@/store/analysis';
import type { Account, GraphData } from '@/types';
import { ArrowDownLeft, ArrowUpRight, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ReasonChips, RiskBadge } from './ui';

interface AiAssessment {
  summary: string;
  recommended_action: string;
}

function buildLocalDummyAssessment(account: Account): AiAssessment {
  return {
    summary: `Offline AI heuristic assessment (local mode): Account ${account.id} (${account.bank}) scored ${account.risk_score}/100 (${account.risk_level} risk) with reason codes ${account.reason_codes.join(', ') || 'none'}.`,
    recommended_action:
      account.risk_score >= 80
        ? 'Immediate SAR review and temporary outbound hold recommended.'
        : account.risk_score >= 60
          ? 'Escalate to cross-bank AML analyst queue.'
          : 'Continue standard automated monitoring.',
  };
}

export default function AccountDrawer({
  account,
  all: _all,
  graph,
  onClose,
  descriptions = {},
}: {
  account: Account;
  all: Account[];
  graph?: GraphData;
  onClose: () => void;
  descriptions?: Record<string, string>;
}) {
  const jobId = useAnalysis((s) => s.record?.jobId ?? null);
  const [assessment, setAssessment] = useState<AiAssessment>(() =>
    buildLocalDummyAssessment(account)
  );

  useEffect(() => {
    let active = true;
    const fallback = buildLocalDummyAssessment(account);
    setAssessment(fallback);

    if (dataSource !== 'api') return;

    const query = jobId ? `?job_id=${encodeURIComponent(jobId)}` : '';
    fetch(`${apiBase}/ai/explain/${encodeURIComponent(account.id)}${query}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AiAssessment | null) => {
        if (active && data?.summary) {
          setAssessment(data);
        }
      })
      .catch(() => {
        // Keep local dummy assessment if backend explain endpoint is unavailable
      });

    return () => {
      active = false;
    };
  }, [account, jobId]);

  const inNeighbors =
    graph?.edges
      .filter((e) => e.target === account.id)
      .map((e) => ({ id: e.source, amount: e.amount }))
      .slice(0, 5) ?? [];
  const outNeighbors =
    graph?.edges
      .filter((e) => e.source === account.id)
      .map((e) => ({ id: e.target, amount: e.amount }))
      .slice(0, 5) ?? [];

  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <section
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`Account ${account.id}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="drawer-head">
          <span>ACCOUNT PROFILE</span>
          <button
            className="icon-button"
            aria-label="Close account details"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <h2>{account.id}</h2>
        <p className="subtle">
          {account.bank} · {account.customer_type}
        </p>
        <div className="drawer-score">
          <div>
            <span>Risk score</span>
            <strong>
              {account.risk_score}
              <small>/100</small>
            </strong>
          </div>
          <RiskBadge level={account.risk_level} />
        </div>
        <div className="section-title">
          <Sparkles size={13} style={{ display: 'inline', marginRight: 6 }} />
          AI ASSESSMENT
        </div>
        <div className="subtle" style={{ marginBottom: 12, lineHeight: 1.5 }}>
          <p style={{ margin: '0 0 6px 0' }}>{assessment.summary}</p>
          <p style={{ margin: 0 }}>
            <strong>Next step:</strong> {assessment.recommended_action}
          </p>
        </div>
        <div className="section-title">DETECTION SIGNALS</div>
        <ReasonChips codes={account.reason_codes} lookup={descriptions} />
        <div className="drawer-grid">
          <div>
            <span>Cluster</span>
            <b>{account.cluster_id ?? 'None detected'}</b>
          </div>
          <div>
            <span>Ground truth</span>
            <b>
              {account.label === undefined
                ? 'Not available'
                : account.label
                  ? 'Confirmed mule'
                  : 'Legitimate'}
            </b>
          </div>
          <div>
            <span>Incoming flow</span>
            <b>${account.total_in.toLocaleString()}</b>
          </div>
          <div>
            <span>Outgoing flow</span>
            <b>${account.total_out.toLocaleString()}</b>
          </div>
        </div>
        <div className="section-title">CONNECTED ACCOUNTS</div>
        <div className="neighbor-list">
          <div>
            <b>
              <ArrowDownLeft size={15} /> Inbound ({account.in_degree})
            </b>
            {inNeighbors.map((n) => (
              <span key={n.id}>
                {n.id}
                <small>${n.amount.toLocaleString()}</small>
              </span>
            ))}
          </div>
          <div>
            <b>
              <ArrowUpRight size={15} /> Outbound ({account.out_degree})
            </b>
            {outNeighbors.map((n) => (
              <span key={n.id}>
                {n.id}
                <small>${n.amount.toLocaleString()}</small>
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
