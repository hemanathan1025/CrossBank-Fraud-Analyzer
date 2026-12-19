# MuleTrace — Frontend (Next.js 14)

Interactive cross-bank fraud investigation dashboard built with Next.js 14, React 18, TypeScript, Cytoscape.js, Recharts, TanStack Query/Table, and Zustand.

---

## Local Setup

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000**.

Other commands:

```bash
npm run lint     # ESLint check
npm test         # Vitest unit & component tests
npm run build    # Production Next.js build
```

---

## Connecting to the Backend

By default (without `.env.local`), the frontend runs in `mock` mode using `/public/mock/*.json`.

To connect to the local Node.js backend, create `frontend/.env.local`:

```env
NEXT_PUBLIC_DATA_SOURCE=api
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_AUTH_MODE=demo
```

If `NEXT_PUBLIC_DATA_SOURCE=api` is set and the backend is unreachable, the app displays a clear notification banner and automatically falls back to `/mock/*.json` so the dashboard remains usable.

---

## Key Pages & Features

- **Login & Verify (`/login`, `/verify`)**: 10-digit phone sign-in with 6-digit OTP verification (`demo` mode auto-fills the code with no SMS sent; set `NEXT_PUBLIC_AUTH_MODE=live` for backend/Firebase verification).
- **Upload (`/upload`)**: Drag-and-drop CSV/JSON upload (up to 10 MB) supporting both canonical columns and real bank headers (`transaction_id`, `from_bank`, `to_bank`, `from_account`, `to_account`, `amount_inr`), with real-time SSE progress streaming.
- **Overview (`/`)**: KPI summary cards, risk distribution, and top flagged accounts.
- **Accounts (`/accounts`)**: Searchable, filterable, sortable table with CSV export and an interactive **Account Drawer** showing AI Assessment & connected neighbors.
- **Network (`/network`)**: Interactive Cytoscape.js cross-bank graph with layout switcher (`Force`, `Concentric`, `Breadth first`), bank/cluster/score filters, and zoom controls.
- **Clusters (`/clusters`)**: Detected mule rings grouped by pattern (`cycle`, `smurfing`, `fan_in`, `layering_chain`, `fan_out`).
- **Evaluation (`/evaluation`)**: Precision-Recall curve, threshold slider, and confusion matrix vs. baseline.
- **History (`/history`)**: Browse and reload past analyses from Firestore, local storage, or demo history.
- **Settings (`/settings`)**: Edit analyst profile (syncs to backend/Firestore), risk threshold, and dark/light theme.
