# FIN06 Cross-Bank Mule Network Detection

This monorepo contains the FIN06 demo frontend and a backend handoff location. The frontend runs on mock data by default; the backend is owned by a teammate and is intentionally not implemented here.

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. Frontend setup, data contracts, and mock/API switching are documented in [frontend/README.md](frontend/README.md).

## Backend

The `backend/` folder contains only the teammate handoff and API contract in [backend/README.md](backend/README.md). Run the frontend and backend separately. To connect them, set `NEXT_PUBLIC_DATA_SOURCE=api` and `NEXT_PUBLIC_API_URL` in `frontend/.env.local` to the backend base URL.
