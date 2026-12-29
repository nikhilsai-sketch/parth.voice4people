# PARTH – AI Complaint Understanding (Python Module)

This folder contains the **AI Complaint Understanding** module for **PARTH – Voice for People**, powered by the **Sarvam AI Python SDK** (`sarvamai` with `sarvam-105b` on `/v2/chat/completions`).

## What It Does

1. Understands civic complaints in **Telugu**, **English**, and mixed **Telugu-English (Tenglish)**.
2. Classifies complaints into **ONLY** these 5 categories:
   - `garbage`
   - `roads`
   - `drainage`
   - `water`
   - `streetlights`
3. Summarizes the actual problem described.
4. Extracts `location` and `duration` **only when explicitly mentioned** (never invents missing values — returns `null`).
5. Generates a polite response (`citizen_reply`) in the citizen's language.
6. Returns strict, validated **JSON** (never uses an `"other"` category; unsupported complaints return `"category": null` and `"priority": null`).
7. Loads `SARVAM_API_KEY` securely from `.env` and handles API/input/validation errors gracefully.

## Folder Structure

```text
complaint_ai/
├── README.md                  # This beginner guide
├── requirements.txt           # Python dependencies
├── main.py                    # Demo script with Telugu & English examples
└── complaint_module/
    ├── __init__.py            # Public exports (analyze_complaint)
    ├── config.py              # Loads .env, validates SARVAM_API_KEY & constants
    ├── schemas.py             # Pydantic validation & Sarvam JSON schema
    ├── prompts.py             # System instructions sent to Sarvam AI
    └── analyzer.py            # Sarvam AI call, JSON parsing & error handling
```

## Setup & Run (Step-by-Step)

1. **Install Python 3.10+** if you don't have it installed yet.
2. **Open a terminal** inside `complaint_ai/`:
   ```bash
   cd complaint_ai
   ```
3. **Create a virtual environment and install packages:**
   ```bash
   python -m venv .venv
   # Windows (PowerShell):
   .venv\Scripts\Activate.ps1
   # macOS / Linux:
   source .venv/bin/activate

   pip install -r requirements.txt
   ```
4. **Configure your API key in `.env`:**
   - Copy the repository root `.env.example` to `.env` (in either the repo root or `complaint_ai/.env`).
   - Replace `your_sarvam_api_key_here` with your real key from the Sarvam AI dashboard.
   - Never commit `.env` to GitHub (`.gitignore` already blocks it).
5. **Run the demo:**
   ```bash
   python main.py
   ```

## Use Inside Another Python File

```python
from complaint_module import analyze_complaint, analyze_complaint_json

result = analyze_complaint("No water supply in Ward 5 since yesterday.")
print(result.to_json())
```

## Example Output JSON

```json
{
  "success": true,
  "language": "te",
  "category": "water",
  "priority": "high",
  "problem_summary": "Drinking water pipeline leakage on the street.",
  "location": "Ward 12, near Hanuman temple",
  "duration": "3 days",
  "citizen_reply": "మీ ఫిర్యాదు నమోదు చేయబడింది. వార్డు 12 లో హనుమాన్ గుడి దగ్గర త్రాగునీటి పైప్ లీకేజీ సమస్యను సంబంధిత అధికారుల దృష్టికి తీసుకువెళ్తాము.",
  "error": null,
  "error_code": null
}
```
