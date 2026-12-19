# Backend owned by teammate

This folder contains no backend implementation. The frontend expects the following contract and endpoint behavior from the teammate-owned service.

## Endpoints

- `POST /analyze`: multipart file upload; returns an `AnalyzeJob` with `job_id` and status.
- `GET /analyze/{job_id}`: returns job status and optional current step or error.
- `GET /accounts?job_id=…`, `/clusters?job_id=…`, `/graph?job_id=…`, `/metrics?job_id=…`, `/pr-curve?job_id=…`, `/reason-codes?job_id=…`: return the corresponding JSON contracts below.

## Shared data contract

```ts
type CustomerType = "individual" | "merchant" | "payroll" | "utility" | "marketplace";
type RiskLevel = "low" | "medium" | "high" | "critical";
type Pattern = "fan_in" | "fan_out" | "layering_chain" | "cycle" | "smurfing";
interface Account {
  id: string;
  bank: string;
  customer_type: CustomerType;
  risk_score: number;
  risk_level: RiskLevel;
  reason_codes: string[];
  cluster_id: string | null;
  is_legit_hub: boolean;
  in_degree: number;
  out_degree: number;
  total_in: number;
  total_out: number;
  label?: 0 | 1;
}
interface Cluster {
  id: string;
  pattern: Pattern;
  account_ids: string[];
  banks: string[];
  total_amount: number;
  avg_risk: number;
  size: number;
}
interface GraphData {
  nodes: {
    id: string;
    bank: string;
    risk_score: number;
    cluster_id: string | null;
    is_legit_hub: boolean;
    label?: 0 | 1;
  }[];
  edges: { source: string; target: string; amount: number; count: number; first_ts: string; last_ts: string }[];
}
interface Metrics {
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  pr_auc: number;
  precision_at_k: { k: number; value: number }[];
  confusion: { tp: number; fp: number; tn: number; fn: number };
  baseline: { precision: number; recall: number; f1: number; fpr: number; pr_auc: number };
  threshold: number;
}
interface ReasonCode {
  code: "MULE_001";
  title: string;
  description: string;
  severity: "low" | "medium" | "high" | "critical";
}
interface PRCurve {
  points: { precision: number; recall: number; threshold: number }[];
  baseline_points: { precision: number; recall: number; threshold: number }[];
}
interface AnalyzeJob {
  job_id: string;
  status: "queued" | "running" | "done" | "failed";
  step?: string;
  error?: string;
}
interface UserProfile {
  phone: string;
  name: string;
  email: string;
  organization: string;
  role: "analyst" | "admin";
}
```

Required upload columns: `txn_id`, `timestamp`, `source_account`, `target_account`, `amount`, `source_bank`, and `target_bank`. Risk bands: low <30, medium 30–59, high 60–79, critical ≥80.

## Firebase Firestore

To persist analysis jobs in **Firebase Firestore** instead of local `backend/data/jobs/` JSON files, add your service account credentials to `backend/.env`:

```env
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project-id.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIRESTORE_JOBS_COLLECTION=analysis_jobs
```

If these variables are omitted, the backend automatically falls back to local storage (`storage: "local"` on `GET /health`).
