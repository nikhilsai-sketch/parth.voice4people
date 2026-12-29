# PARTH – Voice for People (React Frontend)

A modern, blue-and-white, bilingual (**Telugu & English**) React frontend prototype for reporting civic issues like damaged roads, garbage collection, water shortages, drainage, and broken streetlights.

> **Important:** This frontend currently uses **sample text and simulated AI responses**. No Sarvam API calls are made here — it is cleanly separated inside `src/services/complaintService.js` so your teammate can connect the voice backend later with minimal changes.

## Folder Structure

```text
frontend/
├── index.html                        # Page title, metadata & Google Fonts
├── package.json                      # React + Vite scripts & dependencies
├── vite.config.js                    # Vite dev server (+ /api proxy ready)
└── src/
    ├── main.jsx                      # React entry point
    ├── index.css                     # Blue & white responsive design system
    ├── App.jsx                       # Connects state & all reusable components
    ├── data/
    │   └── mockData.js               # Telugu/English UI labels & sample complaints
    ├── services/
    │   └── complaintService.js       # Placeholder API layer (swap in Sarvam later)
    └── components/
        ├── Icons.jsx                 # Icons for Roads, Garbage, Water, Drainage, Streetlights + UI
        ├── Header.jsx                # Title, tagline & language selector
        ├── LanguageSelector.jsx      # English / తెలుగు toggle
        ├── VoiceRecorder.jsx         # Centered mic button, pulsing state, Stop & Clear/Reset
        ├── CategoryGrid.jsx          # 5 civic issue category cards
        ├── TranscriptCard.jsx        # Recognized speech text box + Copy button
        ├── AiResponseCard.jsx        # Simulated AI response + Reference ID & department
        ├── ComplaintDetails.jsx      # Simple complaint details form & demo submit
        └── Footer.jsx                # Footer
```

## How to Run Locally (Beginner Steps)

1. Make sure **Node.js 18 or higher** is installed on your computer.
2. Open a terminal inside the **`frontend`** folder:
   ```bash
   cd frontend
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open the link shown in your terminal (usually `http://localhost:5173`).

## Future Sarvam API Integration

When your teammate's backend endpoint (`POST /api/transcribe`) is ready:
1. Capture real browser microphone audio with `MediaRecorder` in `VoiceRecorder.jsx`.
2. Replace `simulateVoiceComplaint()` in `src/services/complaintService.js` with a `fetch("/api/transcribe", { method: "POST", body: formData })` call.
3. Because `vite.config.js` already proxies `/api/*` to `http://localhost:3000`, frontend and backend will work together smoothly in local development.
