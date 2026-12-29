"""PARTH – Voice for People | AI Complaint Understanding (Sarvam AI).

Usage:
    cd complaint_ai
    python complaint_analyzer.py
"""

import json
import os
import re
import sys
from pathlib import Path

import requests
from dotenv import load_dotenv

# Load .env from complaint_ai/ if present, otherwise from the repository root.
_SCRIPT_DIR = Path(__file__).resolve().parent
_LOCAL_ENV = _SCRIPT_DIR / ".env"
_ROOT_ENV = _SCRIPT_DIR.parent / ".env"
if _LOCAL_ENV.is_file():
    load_dotenv(dotenv_path=_LOCAL_ENV)
elif _ROOT_ENV.is_file():
    load_dotenv(dotenv_path=_ROOT_ENV)
else:
    load_dotenv()

API_URL = "https://api.sarvam.ai/v2/chat/completions"
MODEL = os.getenv("SARVAM_CHAT_MODEL", "sarvam-105b").strip() or "sarvam-105b"

CATEGORIES = [
    "garbage",
    "roads",
    "drainage",
    "water",
    "streetlights",
]

PRIORITIES = [
    "low",
    "normal",
    "high",
]

REQUIRED_FIELDS = (
    "language",
    "category",
    "problem",
    "location",
    "duration",
    "priority",
    "citizen_response",
    "needs_clarification",
)

_PLACEHOLDER_KEYS = {
    "your_sarvam_api_key_here",
    "your_api_key_here",
    "your_key_here",
    "change_me",
}

_CODE_FENCE_RE = re.compile(
    r"^\s*```(?:json)?\s*(.*?)\s*```\s*$",
    re.DOTALL | re.IGNORECASE,
)

SYSTEM_PROMPT = """
You are PARTH, a civic complaint understanding AI.

Understand complaints in Telugu, English,
and mixed Telugu-English.

Allowed categories:
garbage, roads, drainage, water, streetlights.

Never return any other category (never use "other").
If the complaint is unclear or outside these 5 categories, category must be null.

Extract:
language, category, problem, location,
duration, priority, citizen_response,
needs_clarification.

Priority: low, normal, high (or null if category is null).

Do not invent missing facts.
Use null for missing location and duration.
Respond politely in the citizen's language.
Do not claim the complaint was registered.
Return valid JSON only.

Required JSON fields:
language, category, problem, location,
duration, priority, citizen_response,
needs_clarification
""".strip()


def _get_api_key():
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key or api_key.lower() in _PLACEHOLDER_KEYS:
        raise ValueError(
            "Sarvam API key is missing or still set to a placeholder. "
            "Copy .env.example to .env and paste your real SARVAM_API_KEY."
        )
    return api_key


def _strip_code_fences(text):
    cleaned = text.strip()
    match = _CODE_FENCE_RE.match(cleaned)
    if match:
        return match.group(1).strip()
    return cleaned


def _validate_result(result):
    if not isinstance(result, dict):
        raise ValueError("AI response must be a JSON object")

    missing_fields = [field for field in REQUIRED_FIELDS if field not in result]
    if missing_fields:
        raise ValueError(
            f"AI response is missing required field(s): {', '.join(missing_fields)}"
        )

    # Validate category (strictly one of the 5 allowed categories or null; never "other").
    category = result["category"]
    if category is not None:
        normalized_category = str(category).strip().lower()
        if normalized_category == "other":
            raise ValueError("Invalid complaint category: 'other' is not allowed")
        if normalized_category not in CATEGORIES:
            raise ValueError(f"Invalid complaint category: {category}")
        result["category"] = normalized_category

    # Validate priority (low, normal, high — or null only when category is null).
    priority = result["priority"]
    if priority is None:
        if result["category"] is not None:
            raise ValueError("Priority is required when category is provided")
    else:
        normalized_priority = str(priority).strip().lower()
        if normalized_priority not in PRIORITIES:
            raise ValueError(f"Invalid priority: {priority}")
        result["priority"] = normalized_priority

    # Normalize empty optional text fields to null.
    for field in ("location", "duration"):
        value = result[field]
        if isinstance(value, str) and not value.strip():
            result[field] = None

    # Validate needs_clarification flag.
    if not isinstance(result["needs_clarification"], bool):
        raise ValueError("Field 'needs_clarification' must be true or false")

    return result


def understand_complaint(complaint):
    """Analyze a Telugu or English civic complaint via Sarvam AI and return validated JSON."""
    if not isinstance(complaint, str) or not complaint.strip():
        raise ValueError("Complaint text cannot be empty")

    api_key = _get_api_key()

    headers = {
        "api-subscription-key": api_key,
        "Content-Type": "application/json",
    }

    payload = {
        "model": MODEL,
        "messages": [
            {
                "role": "system",
                "content": SYSTEM_PROMPT,
            },
            {
                "role": "user",
                "content": complaint.strip(),
            },
        ],
        "response_format": {
            "type": "json_object",
        },
        "temperature": 0.1,
        "max_tokens": 1000,
    }

    try:
        response = requests.post(
            API_URL,
            headers=headers,
            json=payload,
            timeout=60,
        )
        response.raise_for_status()
    except requests.exceptions.Timeout as error:
        raise RuntimeError(
            "Request to Sarvam AI timed out. Please try again."
        ) from error
    except requests.exceptions.ConnectionError as error:
        raise RuntimeError(
            "Could not connect to Sarvam AI. Check your internet connection."
        ) from error
    except requests.exceptions.HTTPError as error:
        status = response.status_code
        if status in (401, 403):
            raise RuntimeError(
                "Sarvam AI rejected the API key. Check SARVAM_API_KEY in your .env file."
            ) from error
        if status == 429:
            raise RuntimeError(
                "Too many requests sent to Sarvam AI. Please wait a few seconds and try again."
            ) from error
        raise RuntimeError(
            f"Sarvam AI API returned HTTP {status}."
        ) from error

    try:
        data = response.json()
        ai_result = data["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError) as error:
        raise ValueError("Unexpected response format received from Sarvam AI") from error

    try:
        result = json.loads(_strip_code_fences(ai_result))
    except (TypeError, json.JSONDecodeError) as error:
        raise ValueError("AI response was not valid JSON") from error

    return _validate_result(result)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    complaint = input("Enter complaint in Telugu or English: ")

    try:
        result = understand_complaint(complaint)

        print("\nPARTH Complaint Understanding Result\n")
        print(json.dumps(result, indent=4, ensure_ascii=False))
    except Exception as error:
        print("Error:", error)
