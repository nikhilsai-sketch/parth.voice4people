# PARTH – AI Complaint Understanding (Python Module)

A beginner-friendly Python module for **PARTH – Voice for People** that understands civic complaints in **Telugu**, **English**, and mixed **Telugu-English** using the **Sarvam AI API** (`https://api.sarvam.ai/v2/chat/completions`, model `sarvam-105b`).

## What It Does

- Understands complaints in **Telugu** and **English** (including mixed Tenglish).
- Classifies complaints into **ONLY** these 5 categories:
  - `garbage`
  - `roads`
  - `drainage`
  - `water`
  - `streetlights`
- Never uses an `"other"` category (`category` is `null` if unclear or outside these 5).
- Extracts: `language`, `category`, `problem`, `location`, `duration`, `priority`, `citizen_response`, `needs_clarification`.
- Validates `category` and `priority` (`low`, `normal`, `high`, or `null` when `category` is `null`).
- Never invents missing facts (`null` for missing `location` and `duration`).
- Generates a polite response in the citizen's language without claiming the complaint was registered.
- Loads `SARVAM_API_KEY` from `.env` and handles API, timeout, network, JSON, and validation errors clearly.

## Folder Structure

```text
complaint_ai/
├── README.md                 # Beginner setup guide
├── requirements.txt          # requests, python-dotenv
└── complaint_analyzer.py     # Main script & understand_complaint() function
```

## Setup & Run

1. Make sure **Python 3.10+** is installed.
2. Open a terminal inside `complaint_ai/`:
   ```bash
   cd complaint_ai
   python -m venv .venv
   # Windows PowerShell:
   .venv\Scripts\Activate.ps1
   # macOS / Linux:
   source .venv/bin/activate

   pip install -r requirements.txt
   ```
3. Copy `.env.example` (from the repo root) to `.env` (in the repo root or inside `complaint_ai/`) and add your real `SARVAM_API_KEY`.
   - Never commit `.env` to GitHub (`.gitignore` already blocks it).
4. Run the script:
   ```bash
   python complaint_analyzer.py
   ```
5. Enter a complaint in Telugu or English when prompted.
