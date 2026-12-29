# PARTH – Voice for People

A bilingual **Telugu and English** civic complaint assistant combining a **Sarvam Saaras (`saaras:v4`)** backend with a unified **React + Vite** frontend (Voice Assistant, Complaint Registration, Confirmation, and My Demo Complaints Dashboard).

## Project Structure

- **`frontend/`** — Unified modern blue-and-white **React + Vite** app combining:
  - Voice Assistant UI (`Speak Your Complaint`, simulated responses, Sarvam-ready `src/services/complaintService.js`)
  - Complaint Details & Registration Form (integrated from `feature/complaint-registration` with all bug fixes applied)
  - Confirmation view (`PARTH-YYYY-XXXXXX` reference number)
  - My Demo Complaints dashboard (`localStorage` persistence)
- **`api/`** — Vercel Serverless Functions (`GET /api/health`, `POST /api/transcribe`)
- **`lib/sarvam.js`** — Shared zero-dependency Sarvam Saaras v4 handler (reads `SARVAM_API_KEY` from environment variables, never in frontend code)
- **`public/`** — Zero-dependency static voice transcription page wired directly to `/api/transcribe`
- **`server.js`** — Optional local Node.js server reusing `lib/sarvam.js`
- **`vercel.json`** — Vercel configuration
- **`.env.example`** / **`.gitignore`** — Safe secret configuration

## Quick Start

### 1. Run the Unified React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 2. Run the Sarvam Voice Backend (Optional)
```bash
cp .env.example .env
# Add your real SARVAM_API_KEY inside .env
npm start
```
Runs at `http://localhost:3000` (proxies cleanly with `frontend/vite.config.js`).

## Deploy to Vercel

- To deploy the **Sarvam voice backend + `public/` app**: import the repo with default root directory and add `SARVAM_API_KEY` in Vercel Environment Variables.
- To deploy the **unified React `frontend/` app**: set Vercel **Root Directory** to `frontend` (Vite is auto-detected).

## Branch Summary

- **`setup/initial-app`** (default branch) — Unified repo with backend + integrated React frontend.
- **`feature/complaint-registration`** — Preserved standalone registration module branch with bug fixes (`6880fd5`).
