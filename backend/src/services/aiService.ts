import { config } from '../config.js';
import type {
  Account,
  AiExplanation,
  AnalysisData,
  Cluster,
  CustomerType,
  GraphEdge,
  Pattern,
  RiskLevel,
  TransactionRow,
} from '../types/index.js';

const CUSTOMER_TYPES: CustomerType[] = [
  'individual',
  'merchant',
  'payroll',
  'utility',
  'marketplace',
];

interface AccountAccumulator {
  id: string;
  bank: string;
  banksTouched: Set<string>;
  in_degree: number;
  out_degree: number;
  total_in: number;
  total_out: number;
  txCount: number;
  structuringHits: number;
}

function getRiskLevel(score: number): RiskLevel {
  if (score >= 80) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

function clampScore(value: number): number {
  return Math.max(1, Math.min(99, Math.round(value)));
}

function pickCustomerType(accountId: string, inDegree: number, outDegree: number): CustomerType {
  if (inDegree >= 5 && outDegree <= 1) return 'merchant';
  if (outDegree >= 5 && inDegree <= 1) return 'payroll';
  const hash = [...accountId].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return CUSTOMER_TYPES[hash % CUSTOMER_TYPES.length];
}

function hasDirectedCycle(nodeIds: Set<string>, edges: GraphEdge[]): boolean {
  const adj = new Map<string, string[]>();
  for (const id of nodeIds) adj.set(id, []);
  for (const e of edges) {
    if (nodeIds.has(e.source) && nodeIds.has(e.target)) {
      adj.get(e.source)?.push(e.target);
    }
  }

  const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const dfs = (u: string): boolean => {
    state.set(u, 1);
    for (const v of adj.get(u) ?? []) {
      const s = state.get(v) ?? 0;
      if (s === 1) return true;
      if (s === 0 && dfs(v)) return true;
    }
    state.set(u, 2);
    return false;
  };

  for (const id of nodeIds) {
    if ((state.get(id) ?? 0) === 0 && dfs(id)) return true;
  }
  return false;
}

/**
 * Placeholder for future real-time AI/ML service integration.
 * Activate by setting AI_MODE=realtime and AI_SERVER_URL in .env.
 */
async function callRealtimeAI(transactions: TransactionRow[]): Promise<AnalysisData> {
  const response = await fetch(`${config.aiServerUrl.replace(/\/$/, '')}/analyze`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(config.aiApiKey ? { Authorization: `Bearer ${config.aiApiKey}` } : {}),
    },
    body: JSON.stringify({ transactions }),
  });

  if (!response.ok) {
    throw new Error(`Real-time AI service returned ${response.status}`);
  }

  return (await response.json()) as AnalysisData;
}

/**
 * Dummy AI implementation that scores uploaded CSV transactions using local
 * graph/velocity heuristics, detects connected fraud clusters, and aligns
 * output with the frontend data contract.
 */
function runDummyAI(transactions: TransactionRow[], mockBaseline: AnalysisData): AnalysisData {
  if (!transactions.length) {
    return mockBaseline;
  }

  const accountStats = new Map<string, AccountAccumulator>();
  const edgeMap = new Map<string, GraphEdge>();

  const ensureAccount = (id: string, bank: string): AccountAccumulator => {
    const existing = accountStats.get(id);
    if (!existing) {
      const created: AccountAccumulator = {
        id,
        bank: bank || 'Unknown Bank',
        banksTouched: new Set(bank ? [bank] : []),
        in_degree: 0,
        out_degree: 0,
        total_in: 0,
        total_out: 0,
        txCount: 0,
        structuringHits: 0,
      };
      accountStats.set(id, created);
      return created;
    }
    if (bank) {
      existing.banksTouched.add(bank);
    }
    return existing;
  };

  for (const row of transactions) {
    const srcId = String(row.source_account).trim();
    const tgtId = String(row.target_account).trim();
    const srcBank = String(row.source_bank).trim();
    const tgtBank = String(row.target_bank).trim();
    const amount = Number(row.amount) || 0;
    const ts = String(row.timestamp).trim() || new Date().toISOString();

    const src = ensureAccount(srcId, srcBank);
    const tgt = ensureAccount(tgtId, tgtBank);

    src.out_degree += 1;
    src.total_out += amount;
    src.txCount += 1;
    src.banksTouched.add(tgtBank);

    tgt.in_degree += 1;
    tgt.total_in += amount;
    tgt.txCount += 1;
    tgt.banksTouched.add(srcBank);

    if ((amount >= 9000 && amount < 10000) || (amount >= 4500 && amount < 5000)) {
      src.structuringHits += 1;
      tgt.structuringHits += 1;
    }

    const edgeKey = `${srcId}->${tgtId}`;
    let edge = edgeMap.get(edgeKey);
    if (!edge) {
      edge = {
        source: srcId,
        target: tgtId,
        amount: 0,
        count: 0,
        first_ts: ts,
        last_ts: ts,
      };
      edgeMap.set(edgeKey, edge);
    }
    edge.amount = Math.round((edge.amount + amount) * 100) / 100;
    edge.count += 1;
    if (ts < edge.first_ts) edge.first_ts = ts;
    if (ts > edge.last_ts) edge.last_ts = ts;
  }

  const accounts: Account[] = [];
  const accountById = new Map<string, Account>();

  for (const stat of accountStats.values()) {
    const reasonCodes: string[] = [];
    let score = 22;

    if (stat.in_degree >= 2) {
      reasonCodes.push('MULE_001');
      score += Math.min(28, stat.in_degree * 9);
    }
    if (stat.in_degree >= 1 && stat.out_degree >= 1) {
      reasonCodes.push('MULE_002');
      score += 22;
    }
    if (stat.banksTouched.size >= 2) {
      reasonCodes.push('MULE_003');
      score += Math.min(20, stat.banksTouched.size * 7);
    }
    if (stat.structuringHits > 0) {
      reasonCodes.push('MULE_005');
      score += 15;
    }
    if (stat.txCount >= 3) {
      reasonCodes.push('MULE_009');
      score += 10;
    }

    const customerType = pickCustomerType(stat.id, stat.in_degree, stat.out_degree);
    const isLegitHub =
      (customerType === 'utility' || customerType === 'marketplace') &&
      stat.in_degree >= 4 &&
      stat.structuringHits === 0;
    if (isLegitHub) {
      reasonCodes.push('MULE_008');
      score = Math.max(12, score - 25);
    }

    if (reasonCodes.length === 0) {
      reasonCodes.push('MULE_006');
    }

    const riskScore = clampScore(score);
    const account: Account = {
      id: stat.id,
      bank: stat.bank,
      customer_type: customerType,
      risk_score: riskScore,
      risk_level: getRiskLevel(riskScore),
      reason_codes: [...new Set(reasonCodes)],
      cluster_id: null,
      is_legit_hub: isLegitHub,
      in_degree: stat.in_degree,
      out_degree: stat.out_degree,
      total_in: Math.round(stat.total_in * 100) / 100,
      total_out: Math.round(stat.total_out * 100) / 100,
      label: riskScore >= 60 ? 1 : 0,
    };
    accounts.push(account);
    accountById.set(account.id, account);
  }

  // Multi-cluster connected-component detection over flagged accounts (risk_score >= 60)
  const edges = [...edgeMap.values()];
  const flaggedIds = new Set(accounts.filter((a) => a.risk_score >= 60).map((a) => a.id));
  const undirectedAdj = new Map<string, Set<string>>();
  for (const id of flaggedIds) undirectedAdj.set(id, new Set());
  for (const e of edges) {
    if (flaggedIds.has(e.source) && flaggedIds.has(e.target)) {
      undirectedAdj.get(e.source)?.add(e.target);
      undirectedAdj.get(e.target)?.add(e.source);
    }
  }

  const visited = new Set<string>();
  const clusters: Cluster[] = [];
  let clusterIdx = 1;

  for (const startId of flaggedIds) {
    if (visited.has(startId)) continue;
    const componentIds: string[] = [];
    const queue = [startId];
    visited.add(startId);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      componentIds.push(curr);
      for (const next of undirectedAdj.get(curr) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    const clusterId = `CL-${String(clusterIdx).padStart(2, '0')}`;
    clusterIdx += 1;

    const componentSet = new Set(componentIds);
    const componentAccounts = componentIds
      .map((id) => accountById.get(id)!)
      .filter(Boolean);

    for (const acc of componentAccounts) {
      acc.cluster_id = clusterId;
    }

    const componentEdges = edges.filter(
      (e) => componentSet.has(e.source) && componentSet.has(e.target)
    );
    const totalAmount = componentEdges.reduce((sum, e) => sum + e.amount, 0);
    const avgRisk =
      componentAccounts.reduce((sum, a) => sum + a.risk_score, 0) / componentAccounts.length;

    const hasCycle = hasDirectedCycle(componentSet, componentEdges);
    const hasStructuring = componentAccounts.some((a) => a.reason_codes.includes('MULE_005'));
    const hasFanIn = componentAccounts.some((a) => a.in_degree >= 2);
    const hasPassThrough = componentAccounts.some(
      (a) => a.in_degree >= 1 && a.out_degree >= 1
    );

    const pattern: Pattern = hasCycle
      ? 'cycle'
      : hasStructuring
        ? 'smurfing'
        : hasFanIn
          ? 'fan_in'
          : hasPassThrough
            ? 'layering_chain'
            : 'fan_out';

    clusters.push({
      id: clusterId,
      pattern,
      account_ids: componentIds,
      banks: [...new Set(componentAccounts.map((a) => a.bank))],
      total_amount: Math.round(totalAmount * 100) / 100,
      avg_risk: Math.round(avgRisk * 100) / 100,
      size: componentAccounts.length,
    });
  }

  accounts.sort((a, b) => b.risk_score - a.risk_score);

  return {
    accounts,
    clusters,
    graph: {
      nodes: accounts.map((a) => ({
        id: a.id,
        bank: a.bank,
        risk_score: a.risk_score,
        cluster_id: a.cluster_id,
        is_legit_hub: a.is_legit_hub,
        label: a.label,
      })),
      edges,
    },
    metrics: mockBaseline.metrics,
    pr_curve: mockBaseline.pr_curve,
    reason_codes: mockBaseline.reason_codes,
  };
}

/**
 * Runs fraud analysis using real-time AI if configured, otherwise dummy AI.
 */
export async function analyzeTransactionsWithAI(
  transactions: TransactionRow[],
  mockBaseline: AnalysisData
): Promise<AnalysisData> {
  if (config.aiMode === 'realtime' && config.aiServerUrl) {
    try {
      return await callRealtimeAI(transactions);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn('[aiService] Real-time AI failed, falling back to dummy AI:', message);
    }
  }

  return runDummyAI(transactions, mockBaseline);
}

/**
 * Dummy AI explanation helper for individual accounts (future real-time LLM hook).
 */
export function explainAccountWithAI(account: Account): AiExplanation {
  const modeNote =
    config.aiMode === 'realtime'
      ? 'Real-time AI assessment'
      : 'Offline AI heuristic assessment (local mode)';

  return {
    account_id: account.id,
    mode: config.aiMode,
    summary: `${modeNote}: Account ${account.id} (${account.bank}) scored ${account.risk_score}/100 (${account.risk_level} risk) with reason codes ${account.reason_codes.join(', ') || 'none'}.`,
    recommended_action:
      account.risk_score >= 80
        ? 'Immediate SAR review and temporary outbound hold recommended.'
        : account.risk_score >= 60
          ? 'Escalate to cross-bank AML analyst queue.'
          : 'Continue standard automated monitoring.',
  };
}
