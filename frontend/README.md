# FIN06 frontend

Next.js 14 App Router + TypeScript frontend for cross-bank mule network analysis. The app runs end to end without a backend using the committed mock fixtures.

## Local setup

```bash
npm install
copy .env.example .env.local
npm run dev
```

Run checks with `npm run build`, `npm run lint`, and `npm test`. Regenerate fixtures and the sample transaction file with `npm run generate:mock`.

## Demo authentication

Sign in with any 10-digit phone number. The verification page generates, displays, auto-fills, and verifies a six-digit demo OTP in client memory. No SMS is sent; the auto-filled OTP is for demonstration only and is not real security. The signed-in session, profile, and analysis record are persisted in browser storage for this demo.

## Upload-first analysis

The app does not request or display analysis results until an authenticated user uploads a valid transaction file and clicks **Analyze**. CSV and JSON files are accepted up to 10 MB. CSVs must contain `txn_id`, `timestamp`, `source_account`, `target_account`, `amount`, `source_bank`, and `target_bank`. Selecting a file only parses a local preview; it does not start analysis. Mock mode simulates the progress stages, then loads the mock fixtures.

## Data source and API contract

The data types are defined in `src/types/index.ts`. The JSON fixtures live in `public/mock/`: `accounts.json`, `clusters.json`, `graph.json`, `metrics.json`, `pr_curve.json`, and `reason_codes.json`. Risk levels are mapped by `src/lib/utils/colors.ts` (low <30, medium 30–59, high 60–79, critical ≥80).

Mock mode is the default:

```env
NEXT_PUBLIC_DATA_SOURCE=mock
NEXT_PUBLIC_API_URL=http://localhost:8000
```

To use the teammate API, set `NEXT_PUBLIC_DATA_SOURCE=api` and point `NEXT_PUBLIC_API_URL` at its base URL. The upload flow sends `POST /analyze` as multipart form data, polls `GET /analyze/{job_id}`, and then reads `/accounts`, `/clusters`, `/graph`, `/metrics`, `/pr-curve`, and `/reason-codes` with `job_id` as a query parameter. The client adapter is in `src/lib/api`; components use the same analysis store and query hooks in either mode.

See `../backend/README.md` for the shared response contract.
