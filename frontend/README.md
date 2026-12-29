# PARTH – Voice for People (Unified React Frontend)

A modern, blue-and-white, bilingual (**Telugu & English**) React app combining:

1. **Voice Assistant** — centered microphone button (**"Speak Your Complaint"**), pulsing recording state, Stop / Reset controls, 5 civic issue icons (`Roads`, `Garbage`, `Water`, `Drainage`, `Streetlights`), recognized speech box, and simulated AI response.
2. **Complaint Registration Form** — full bilingual form integrated from `feature/complaint-registration` with validation, error summary, smart rule-based follow-up questions, and 1000-character limit.
3. **Confirmation View** — displays a unique demo reference number (`PARTH-YYYY-XXXXXX`), honest demo notice, and full summary including any follow-up answers.
4. **My Demo Complaints Dashboard** — saves demo complaints in browser `localStorage` with malformed-record and quota-error handling, live header count badge, and expandable follow-up details.

> Clicking **"Continue to Complaint Registration →"** on the Voice Assistant tab automatically carries the recognized text, matched category, and suggested location straight into the registration form.

## Run Locally (Beginner Steps)

```bash
cd frontend
npm install
npm run dev
```

Open the URL printed in your terminal (usually `http://localhost:5173`).

## Future Sarvam API Integration

When connecting the live backend (`../api/transcribe.js` / `../server.js`):
1. Replace `simulateVoiceComplaint()` in `src/services/complaintService.js` with `fetch("/api/transcribe", { method: "POST", body: formData })`.
2. Record real browser microphone audio via `MediaRecorder` in `src/components/VoiceRecorder.jsx`.
3. `vite.config.js` already proxies `/api/*` to `http://localhost:3000`.
