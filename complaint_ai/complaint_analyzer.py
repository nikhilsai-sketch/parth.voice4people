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
MODEL = (
    os.getenv("SARVAM_CHAT_MODEL", "sarvam-105b-conversations").strip()
    or "sarvam-105b-conversations"
)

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
You are PARTH, a polite civic complaint assistant speaking directly to an Indian citizen.

Understand complaints in Telugu, English, and mixed Telugu-English.

Allowed categories (exact lowercase string, or null if unclear/unrelated; never use "other"):
"garbage", "roads", "drainage", "water", "streetlights"

Allowed priority (exact lowercase string, or null only when category is null):
"low", "normal", "high"

Rules:
- Do not invent missing facts.
- Use null for missing location and duration.
- If location is null, set "needs_clarification": true and politely ask the citizen for their street, area, village, or city.
- Write "citizen_response" AS PARTH speaking TO the citizen (1-2 polite sentences in the citizen's language; never write from the citizen's perspective, never null, never empty, never "N/A").
- Do not claim the complaint was officially registered.
- "needs_clarification" must be a JSON boolean (true or false).
- Return ONLY a valid JSON object matching this exact schema:
{
  "language": "English",
  "category": "garbage",
  "problem": "Garbage not collected for three days",
  "location": "Duvvada Railway Colony",
  "duration": "3 days",
  "priority": "normal",
  "citizen_response": "Thank you for reporting this issue. Please review the details below before saving your demo complaint.",
  "needs_clarification": false
}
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

    # Validate required non-empty text fields.
    for field in ("language", "problem", "citizen_response"):
        value = result[field]
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"Field '{field}' must be a non-empty string")
        result[field] = value.strip()

    # Validate category (strictly one of the 5 allowed categories or null; never "other").
    category = result["category"]
    if category is not None:
        if not isinstance(category, str):
            raise ValueError(f"Invalid complaint category type: {type(category).__name__}")
        normalized_category = category.strip().lower()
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
        if not isinstance(priority, str):
            raise ValueError(f"Invalid priority type: {type(priority).__name__}")
        normalized_priority = priority.strip().lower()
        if normalized_priority not in PRIORITIES:
            raise ValueError(f"Invalid priority: {priority}")
        result["priority"] = normalized_priority

    # Validate and normalize optional text fields (must be string or null).
    for field in ("location", "duration"):
        value = result[field]
        if value is None:
            continue
        if not isinstance(value, str):
            raise ValueError(f"Field '{field}' must be a string or null")
        stripped = value.strip()
        result[field] = stripped if stripped else None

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
        "Authorization": f"Bearer {api_key}",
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

    # sarvam-105b-conversations runs with reasoning off by design (recommended).
    # If someone explicitly selects sarvam-105b, keep low reasoning + larger token budget.
    if MODEL == "sarvam-105b":
        payload["reasoning_effort"] = "low"
        payload["max_tokens"] = 2048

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
        if status == 404:
            raise RuntimeError(
                f"Sarvam AI model '{MODEL}' was not found. Check SARVAM_CHAT_MODEL in your .env file."
            ) from error
        if status == 429:
            raise RuntimeError(
                "Too many requests sent to Sarvam AI. Please wait a few seconds and try again."
            ) from error
        if status == 503:
            raise RuntimeError(
                "Sarvam AI is temporarily overloaded. Please try again in a moment."
            ) from error
        raise RuntimeError(
            f"Sarvam AI API returned HTTP {status}."
        ) from error
    except requests.exceptions.RequestException as error:
        raise RuntimeError(
            f"Request to Sarvam AI failed: {error}"
        ) from error

    try:
        data = response.json()
        ai_result = data["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError) as error:
        raise ValueError("Unexpected response format received from Sarvam AI") from error

    if not isinstance(ai_result, str) or not ai_result.strip():
        raise ValueError("Sarvam AI returned an empty or non-text message content")

    try:
        result = json.loads(_strip_code_fences(ai_result))
    except (TypeError, json.JSONDecodeError) as error:
        raise ValueError("AI response was not valid JSON") from error

    return _validate_result(result)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    try:
        complaint = input("Enter complaint in Telugu or English: ")
    except (EOFError, KeyboardInterrupt):
        print("\nCancelled.")
        sys.exit(0)

    try:
        result = understand_complaint(complaint)

        print("\nPARTH Complaint Understanding Result\n")
        print(json.dumps(result, indent=4, ensure_ascii=False))
    except Exception as error:
        print("Error:", error)
