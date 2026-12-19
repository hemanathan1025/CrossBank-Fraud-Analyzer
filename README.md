# CrossBank Fraud Analyzer (MuleTrace)

**Follow the money across banks.** An end-to-end cross-bank mule network detection and AML investigation platform built to uncover hidden multi-institution fraud rings while reducing false alerts on legitimate high-volume businesses.

---

## 1. Problem Statement

1. **Hidden Cross-Bank Fraud Networks**: Fraudsters move illicit funds across multiple accounts and institutions (fan-in, smurfing, layering chains, and circular flows) so no single bank sees the complete ring.
2. **False Fraud Alerts**: Naive threshold rules frequently flag legitimate high-volume entities (utilities, payroll accounts, marketplaces) as suspicious, creating alert fatigue.
3. **Slow Manual Investigations**: Analysts spend excessive time manually tracing linked transactions and accounts across spreadsheets.

---

## 2. Proposed Solution & Key Features

- **Cross-Bank Transaction Graph**: Connects `source_account` (`source_bank`) → `target_account` (`target_bank`) across institutions in an interactive Cytoscape.js network graph (`/network`) with layout switching, bank/cluster/risk filters, and node search.
- **Multi-Signal Risk Scoring & Hub Dampening**: Scores accounts (`0–100`: `low <30`, `medium 30–59`, `high 60–79`, `critical >=80`) using explainable reason codes (`MULE_001`–`MULE_009`) and applies `MULE_008` dampening to legitimate high-volume hubs (`is_legit_hub`) to cut false positives.
- **Automated Cluster Detection**: Groups flagged accounts into connected fraud rings (`CL-01`, `CL-02`, …) and classifies each ring's pattern (`cycle`, `smurfing`, `fan_in`, `layering_chain`, `fan_out`).
- **Real-Time Upload & Investigation Flow**: Upload CSV/JSON transaction files (`/upload`) with live SSE progress streaming, inspect individual accounts & AI assessments in the **Account Drawer**, compare Precision/Recall/FPR against a baseline on `/evaluation`, and reload past runs on `/history`.

---

## 3. Target Users

- **AML / Fraud Analysts**: Investigate flagged accounts, trace cross-bank money movement, and review cluster patterns and AI-generated next steps.
- **Compliance & Risk Admins**: Tune risk thresholds, evaluate precision/recall trade-offs, and manage workspace settings.

---

## 4. Architecture & Tech Stack

```text
CrossBank-Fraud-Analyzer/
├── frontend/   # Next.js 14 (React 18, TypeScript, Tailwind, Cytoscape.js, Recharts, TanStack, Zustand)
├── backend/    # Node.js + Express + TypeScript (csv-parse, Multer, SSE streaming, Firebase Admin)
└── package.json
```

- **Frontend (`frontend/`)**: Runs on `http://localhost:3000`. Supports `mock` mode (`/public/mock/*.json`) and `api` mode (`http://localhost:8000`) with automatic crash-proof fallback to local mock data if the backend is offline.
- **Backend (`backend/`)**: Runs on `http://localhost:8000`. Provides `AI_MODE=offline` (local graph heuristics) with a `AI_MODE=realtime` adapter (`AI_SERVER_URL`), `AUTH_MODE=demo|live`, and **Firebase Firestore** persistence with automatic local JSON fallback (`backend/data/jobs/`).

---

## 5. Quick Start

### Start the Backend (`http://localhost:8000`)

```bash
cd backend
npm install
npm run dev
```

_(No `.env` file is required to run locally — defaults to `PORT=8000`, `AI_MODE=offline`, `AUTH_MODE=demo`, and local storage.)_

### Start the Frontend (`http://localhost:3000`)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Or from the root directory (after installing dependencies in both folders):

```bash
npm run dev:backend
npm run dev:frontend
```

---

## 6. Configuration & Fallback Modes

| Setting                  | Default (no `.env`)                         | Production / Live Option                                                                                       |
| ------------------------ | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Frontend Data Source** | `mock` (local `/mock/*.json`)               | `NEXT_PUBLIC_DATA_SOURCE=api` + `NEXT_PUBLIC_API_URL=http://localhost:8000` in `frontend/.env.local`           |
| **Frontend Auth Mode**   | `demo` (local 6-digit demo OTP)             | `NEXT_PUBLIC_AUTH_MODE=live` in `frontend/.env.local`                                                          |
| **Backend AI Mode**      | `offline` (local graph/velocity heuristics) | `AI_MODE=realtime` + `AI_SERVER_URL=...` in `backend/.env`                                                     |
| **Backend Auth Mode**    | `demo`                                      | `AUTH_MODE=live` in `backend/.env`                                                                             |
| **Backend Storage**      | `local` (`backend/data/jobs/*.json`)        | Add `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` in `backend/.env` for **Firestore** |

---

## 7. Supported CSV Formats

Both canonical and real-world bank transaction headers are accepted:

- **Canonical**: `txn_id`, `timestamp`, `source_account`, `target_account`, `amount`, `source_bank`, `target_bank`
- **Bank Aliases**: `transaction_id`, `from_account`, `to_account`, `amount_inr`, `from_bank`, `to_bank`

---

## 8. Running Tests

```bash
# Backend: TypeScript build + API integration tests
npm run build:backend
npm run test:backend

# Frontend: Vitest unit & component tests
npm run test:frontend
```

---

## 9. Detailed Docs & Future Scope

- See **[frontend/README.md](frontend/README.md)** for UI pages and client configuration.
- See **[backend/README.md](backend/README.md)** for the full REST/SSE API contract and Firestore setup.
- **Future Scope**: Connect a trained GNN/XGBoost model behind `AI_SERVER_URL`, stream live inter-bank transaction feeds via Kafka/WebSockets, and export SAR investigation reports.
