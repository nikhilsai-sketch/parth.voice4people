# PARTH – Voice for People

A bilingual **Telugu and English** civic complaint assistant ready for **single-URL Vercel deployment**, combining:

- **Unified React + Vite frontend (`frontend/`)** — blue-and-white Voice Assistant, Complaint Registration Form, Confirmation (`PARTH-YYYY-XXXXXX`), and My Demo Complaints Dashboard with **Reference ID lookup bar**.
- **Sarvam Saaras v4 Speech-to-Text (`api/transcribe.js` + `lib/sarvam.js`)** — converts Telugu/English speech (≤ 30s, ≤ 4 MB) to text securely using `SARVAM_API_KEY`.
- **Sarvam 105B Complaint Understanding (`api/analyze.js` + `lib/analyze.js`)** — extracts `category`, `problem`, `location`, `duration`, `priority`, `needs_clarification`, and a polite `citizen_response`.
- **Graceful Demo Mode** — if `SARVAM_API_KEY` is not configured yet, the React app smoothly falls back to simulated speech and AI responses so demos always work.
- **Standalone teammate modules (preserved):**
  - `complaint_ai/` — original Python Sarvam analyzer (`complaint_analyzer.py`)
  - `complaint-service/` — Member 4 standalone Node.js + Express REST API (`PARTH-1001` JSON DB)

## Deploy to Vercel (Single URL)

1. Import **`nikhilsai-sketch/parth.voice4people`** at [vercel.com/new](https://vercel.com/new) (default branch: `setup/initial-app`).
2. Leave **Root Directory** empty — [vercel.json](vercel.json) automatically builds `frontend/` → `frontend/dist` **and** deploys `/api/health`, `/api/transcribe`, and `/api/analyze`.
3. Under **Environment Variables**, add:
   - **`SARVAM_API_KEY`** = your active Sarvam AI API key *(required for Live Mode; optional for Demo Mode)*.
4. Click **Deploy**.

> **Note:** Demo complaints are saved in browser `localStorage` because serverless platforms like Vercel reset local disk files. For shared cloud persistence across devices, connect `complaint-service/src/storage.js` to a hosted database (Supabase, MongoDB Atlas, or Firestore).

## Run Locally

### Option A — Full React + Live APIs (2 terminals)
```bash
# Terminal 1: API backend (http://localhost:3000)
cp .env.example .env   # add your real SARVAM_API_KEY
npm start

# Terminal 2: React frontend (http://localhost:5173, proxies /api -> :3000)
cd frontend
npm install
npm run dev
```

### Option B — Member 4 Standalone Express Service
```bash
cd complaint-service
npm install
npm test
npm start   # http://localhost:4000
```

## API Endpoints (Vercel & Local `server.js`)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns server status, models, and `apiKeyConfigured` boolean |
| `POST` | `/api/transcribe` | `multipart/form-data` audio (`≤ 30s`, `≤ 4 MB`) → Sarvam Saaras v4 transcript |
| `POST` | `/api/analyze` | JSON `{ "complaint": "..." }` → structured complaint analysis via Sarvam 105B |
