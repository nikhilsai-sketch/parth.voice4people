# PARTH – Voice for People

A bilingual **Telugu and English** civic complaint assistant powered by **Sarvam Saaras (`saaras:v4`)** Speech-to-Text — ready to deploy to **Vercel** (and run locally with zero dependencies).

## How It Works (Beginner Overview)

Never put your Sarvam AI API key inside frontend JavaScript (`public/app.js`), because anyone viewing the page could steal it. Instead, this app uses three safe steps:

1. **Frontend (`public/`):** Citizens record audio with their microphone (up to 30 seconds) or upload an audio file, and pick `Auto-detect`, `Telugu (తెలుగు)`, or `English`.
2. **Backend (`api/transcribe.js` on Vercel, or `server.js` locally):** Both reuse `lib/sarvam.js`. It receives the audio at `POST /api/transcribe`, reads `SARVAM_API_KEY` securely from the server's environment variables, and sends the audio to `https://api.sarvam.ai/speech-to-text` (`model: "saaras:v4"`, `mode: "transcribe"`).
3. **Display & Error Handling:** Sends the recognized text and detected language back to the website, or shows a clear, helpful message if something goes wrong.

## Project Structure

- `public/index.html` — bilingual web interface (served on Vercel's CDN)
- `public/styles.css` — responsive, readable styling with Telugu font support
- `public/app.js` — browser microphone recording, file upload, and API calls
- `api/health.js` — Vercel Serverless Function for `GET /api/health`
- `api/transcribe.js` — Vercel Serverless Function for `POST /api/transcribe`
- `lib/sarvam.js` — shared validation, error handling, and Sarvam Saaras v4 call (zero external packages!)
- `vercel.json` — Vercel config (`outputDirectory: "public"`, 30s timeout for `api/transcribe.js`)
- `server.js` — optional local development server reusing `lib/sarvam.js`
- `.env.example` — safe template showing required environment variables
- `.gitignore` — prevents committing `.env` and local secret files

## Deploy to Vercel (Step-by-Step for Beginners)

1. **Push this project to GitHub** (`nikhilsai-sketch/parth.voice4people`).
   - Make sure `.env` is **never** committed (`.gitignore` already blocks it).
2. **Open Vercel** (`https://vercel.com`) and sign in with GitHub.
3. Click **Add New… → Project**, then select **`nikhilsai-sketch/parth.voice4people`**.
4. Leave the Framework Preset as **Other** — `vercel.json` already configures `public/` and `api/`.
5. Expand **Environment Variables** and add:
   - **Name:** `SARVAM_API_KEY`
   - **Value:** your real Sarvam AI API key (from your Sarvam dashboard)
   - Keep it enabled for **Production** (and Preview/Development if desired).
6. Click **Deploy**.
7. Open your live `https://<your-project>.vercel.app` URL — microphone recording works automatically because Vercel provides **HTTPS**!

*(If you ever update `SARVAM_API_KEY` in Vercel Settings → Environment Variables, click **Redeploy** so the serverless function picks up the new value.)*

## Run Locally (Optional)

1. Ensure **Node.js 20+** is installed (no `npm install` needed).
2. Copy `.env.example` to `.env` and add your real Sarvam AI API key:
   ```bash
   cp .env.example .env
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000`.

## API Endpoints

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns server status and whether `SARVAM_API_KEY` is configured (`true`/`false`, never the key) |
| `POST` | `/api/transcribe` | Accepts `multipart/form-data` with `audio` (file, ≤ 30s, ≤ 4 MB) and `language_code` (`unknown`, `te-IN`, or `en-IN`) |

## Supported Audio Limits

- **Max duration:** 30 seconds per request (Sarvam REST API limit)
- **Max file size:** 4 MB (keeps uploads safely under Vercel's 4.5 MB serverless request payload limit; 30s of recorded speech is usually 0.2–1 MB)
- **Formats:** WAV, MP3, OGG/Opus, M4A/MP4, AAC, FLAC, WebM, AMR, WMA
