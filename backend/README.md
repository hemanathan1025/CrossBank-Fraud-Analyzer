# CrossBank Fraud Analyzer — Backend Service

Node.js, Express, and TypeScript backend for **MuleTrace**, providing CSV transaction ingestion, cross-bank graph clustering, explainable risk scoring, real-time SSE job updates, and optional Firebase Firestore persistence.

---

## Quick Start

```bash
cd backend
npm install
npm run dev      # Development with hot reload (tsx watch)
```

For production build & run:

```bash
npm run build    # Compiles src/ to dist/
npm start        # Runs node dist/server.js
```

Run tests:

```bash
npm test         # Runs TypeScript API integration tests (tsx --test tests/api.test.ts)
```

---

## Environment Variables (Optional)

Copy `.env.example` to `.env` only when you want to customize defaults. **If `.env` is missing or values are omitted, local defaults apply automatically.**

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8000` | HTTP server port |
| `HOST` | `0.0.0.0` | Bind host |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed frontend origin(s), comma-separated |
| `AI_MODE` | `offline` | `offline` (local heuristics) or `realtime` (external ML/AI service) |
| `AI_SERVER_URL` | `""` | External real-time AI endpoint (used when `AI_MODE=realtime`) |
| `AI_API_KEY` | `""` | Optional bearer token for `AI_SERVER_URL` |
| `AUTH_MODE` | `demo` | `demo` (returns `demoOtp`) or `live` (hides `demoOtp`, enables `/auth/firebase`) |
| `FIREBASE_PROJECT_ID` | `""` | Firebase project ID for Firestore |
| `FIREBASE_CLIENT_EMAIL` | `""` | Firebase service account email |
| `FIREBASE_PRIVATE_KEY` | `""` | Firebase private key (`\n` escaped inside quotes) |
| `FIRESTORE_JOBS_COLLECTION` | `analysis_jobs` | Firestore collection name for saved jobs |

---

## Supported CSV Columns

`POST /analyze` accepts both canonical column names and real-world bank CSV headers:

- **Canonical**: `txn_id`, `timestamp`, `source_account`, `target_account`, `amount`, `source_bank`, `target_bank`
- **Supported Aliases**: `transaction_id`, `from_account`, `to_account`, `amount_inr`, `from_bank`, `to_bank`

Risk bands: **low** `< 30`, **medium** `30–59`, **high** `60–79`, **critical** `>= 80`.

---

## API Endpoints

- `GET /health` — Returns `{ status, ai_mode, auth_mode, storage, port }`
- `POST /analyze` — Multipart CSV upload (`file` field); returns `{ job_id, status, step }`
- `GET /analyze/:jobId` — Current job status (`queued` | `running` | `done` | `failed`)
- `GET /analyze/:jobId/stream` — Server-Sent Events (SSE) stream for real-time step updates
- `GET /jobs` — Lists saved jobs from Firestore / local disk (or seeded demo history if none exist)
- `GET /accounts?job_id=...` — Scored accounts list
- `GET /clusters?job_id=...` — Detected fraud ring clusters (`cycle`, `smurfing`, `fan_in`, `layering_chain`, `fan_out`)
- `GET /graph?job_id=...` — Network nodes and edges
- `GET /metrics?job_id=...` — Precision, recall, F1, FPR, PR-AUC, and confusion matrix
- `GET /pr-curve?job_id=...` — Precision-Recall curve points
- `GET /reason-codes?job_id=...` — Reason code catalog (`MULE_001`–`MULE_009`)
- `GET /ai/explain/:accountId?job_id=...` — AI risk summary and recommended analyst action
- `GET /users/:phone` & `POST /users` — Fetches/inserts user profile on first login and saves updates
- `POST /auth/send-otp`, `POST /auth/verify-otp`, `POST /auth/firebase` — OTP and Firebase ID token verification
