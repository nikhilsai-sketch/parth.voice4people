# PARTH – Complaint Details & Registration Service (Member 4)

A standalone **Node.js + Express** backend API for **PARTH – Voice for People**.

> **Demo Disclaimer:** This service stores complaints locally in `data/complaints.json` for hackathon demonstration only. Complaints are **NOT** officially submitted to any government authority.

## What This Module Does

1. Receives structured complaint JSON from the AI module (`category`, `problem`, `location`, `language`, optional `citizenName`).
2. Treats `citizenName` as **optional** (displays `"Anonymous"` when omitted).
3. Returns a bilingual **English + Telugu prompt** (`422`) when `location` is missing so the AI/voice teammate can ask the citizen.
4. Accepts either a single `location` string **or** separate `street`, `area`, `village`, and `city` fields.
5. Saves complaints in a beginner-friendly JSON file (`data/complaints.json`) with atomic writes (no corrupted files).
6. Generates unique sequential IDs starting at **`PARTH-1001`**.
7. Returns both structured JSON fields and a readable `summaryText` block.
8. Sets status to **`Received (Demo)`** (and supports updating to **`Pending`**).
9. Lets users look up any complaint by its reference number (`GET /api/complaints/PARTH-1001`).

## Folder Structure

```text
complaint-service/
├── package.json        # Express dependency & scripts
├── server.js           # Express API server & routes
├── test-module.js      # Automated feature test script (no Express needed)
├── src/
│   ├── config.js       # Port, statuses, languages, prefix & demo disclaimer
│   ├── validation.js   # Features 1–4: validation & missing-location prompt
│   ├── storage.js      # Features 5–6: JSON DB & PARTH-1001 ID generator
│   └── formatter.js    # Features 7–8: organized response & summaryText
└── data/
    └── .gitkeep        # complaints.json is created automatically at runtime
```

## Step-by-Step Setup

1. Open a terminal inside **`complaint-service/`**:
   ```bash
   cd complaint-service
   ```
2. Install Express:
   ```bash
   npm install
   ```
3. Run the automated logic tests:
   ```bash
   npm test
   ```
4. Start the API server:
   ```bash
   npm start
   ```
   You will see:
   ```text
   PARTH Complaint Service running at http://localhost:4000
   ```

## Step-by-Step Testing Guide (with `curl`)

You can run these commands in a second terminal (or paste the same URLs + JSON bodies into Postman / Thunder Client):

### 1. Health Check
```bash
curl http://localhost:4000/api/health
```

### 2. Test Missing Location (Feature 3 — should return HTTP `422`)
```bash
curl -X POST http://localhost:4000/api/complaints \
  -H "Content-Type: application/json" \
  -d '{
    "category": "Garbage collection",
    "problem": "Garbage not collected for three days",
    "language": "Telugu"
  }'
```
Returns `needsMoreInfo: true`, `missingFields: ["location"]`, and a bilingual `prompt` (`en` + `te`).

### 3. Register the Example Complaint (should return HTTP `201`, ID `PARTH-1001`)
```bash
curl -X POST http://localhost:4000/api/complaints \
  -H "Content-Type: application/json" \
  -d '{
    "category": "Garbage collection",
    "problem": "Garbage not collected for three days",
    "location": "Duvvada Railway Colony",
    "language": "Telugu"
  }'
```
Expected fields in `complaint`:
- `complaintId`: `"PARTH-1001"`
- `category`: `"Garbage collection"`
- `location`: `"Duvvada Railway Colony"`
- `status`: `"Received (Demo)"`

### 4. Register With Separate Address Fields & Optional Name
```bash
curl -X POST http://localhost:4000/api/complaints \
  -H "Content-Type: application/json" \
  -d '{
    "citizenName": "Lakshmi Devi",
    "category": "Water shortage",
    "problem": "No drinking water since yesterday morning",
    "street": "4th Lane",
    "area": "Gandhi Nagar",
    "city": "Visakhapatnam",
    "language": "English"
  }'
```

### 5. View a Complaint by Reference Number (Feature 9)
```bash
curl http://localhost:4000/api/complaints/PARTH-1001
```
*(Case-insensitive: `parth-1001` works too!)*

### 6. List All Complaints (with optional filters)
```bash
curl http://localhost:4000/api/complaints
curl "http://localhost:4000/api/complaints?category=Garbage"
curl "http://localhost:4000/api/complaints?status=Pending"
```

### 7. Update Status (`Received (Demo)` → `Pending`)
```bash
curl -X PATCH http://localhost:4000/api/complaints/PARTH-1001/status \
  -H "Content-Type: application/json" \
  -d '{ "status": "Pending" }'
```

### 8. Inspect Saved Data
Open `complaint-service/data/complaints.json` to see all stored demo complaints!

## How Teammates Connect to This Module

- **AI / Voice teammate:** Once you extract `category`, `problem`, and `location` from the transcript, send a `POST http://localhost:4000/api/complaints` request. If you receive HTTP `422` with `needsMoreInfo: true`, speak/display `prompt.en` or `prompt.te` to ask the citizen for their location, then send the request again!
- **Frontend teammate:** Call `GET http://localhost:4000/api/complaints/:id` for tracking lookup and `GET http://localhost:4000/api/complaints` for the dashboard. CORS headers are already enabled for local development.
