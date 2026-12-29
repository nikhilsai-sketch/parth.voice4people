"""Core Sarvam AI complaint analyzer with validation and error handling."""

from __future__ import annotations

import json
import re
from typing import Any, Optional

from pydantic import ValidationError
from sarvamai import SarvamAI
from sarvamai.core.api_error import ApiError

from .config import (
    DEFAULT_MODEL,
    DEFAULT_TIMEOUT_SECONDS,
    MAX_COMPLAINT_LENGTH,
    ConfigurationError,
    get_sarvam_api_key,
)
from .prompts import SYSTEM_PROMPT
from .schemas import (
    SARVAM_RESPONSE_FORMAT,
    ComplaintAnalysisResponse,
    ComplaintExtraction,
)

# Regex to strip accidental ```json ... ``` fences around a JSON reply.
_CODE_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*(.*?)\s*```\s*$", re.DOTALL | re.IGNORECASE)


def _error_response(error_code: str, message: str) -> ComplaintAnalysisResponse:
    """Build a safe, consistent JSON error payload."""
    return ComplaintAnalysisResponse(
        success=False,
        error=message,
        error_code=error_code,
    )


def _extract_json_text(raw_content: Any) -> str:
    """Extract clean JSON text from the model's message content."""
    if not isinstance(raw_content, str):
        raise ValueError("Model response content was not text.")
    cleaned = raw_content.strip()
    match = _CODE_FENCE_RE.match(cleaned)
    if match:
        cleaned = match.group(1).strip()
    return cleaned


def _map_api_error(err: ApiError) -> ComplaintAnalysisResponse:
    """Convert Sarvam SDK ApiError into a beginner-friendly error response."""
    status_code = getattr(err, "status_code", None)
    if status_code in (401, 403):
        return _error_response(
            "INVALID_API_KEY",
            "Sarvam AI rejected the API key. Check SARVAM_API_KEY in your .env file.",
        )
    if status_code == 429:
        return _error_response(
            "RATE_LIMITED",
            "Too many requests sent to Sarvam AI. Please wait a few seconds and try again.",
        )
    if status_code is not None and status_code >= 500:
        return _error_response(
            "SERVICE_UNAVAILABLE",
            "Sarvam AI is temporarily unavailable. Please try again shortly.",
        )
    return _error_response(
        "SARVAM_API_ERROR",
        f"Sarvam AI returned an error (status {status_code}). Please check your request and try again.",
    )


def _create_client(api_key: str, timeout: float) -> SarvamAI:
    """Initialize the Sarvam AI SDK client."""
    return SarvamAI(api_subscription_key=api_key, timeout=timeout)


def analyze_complaint(
    complaint_text: str,
    *,
    model: str = DEFAULT_MODEL,
    timeout: float = DEFAULT_TIMEOUT_SECONDS,
    client: Optional[SarvamAI] = None,
) -> ComplaintAnalysisResponse:
    """Analyze a Telugu or English civic complaint using Sarvam AI.

    Always returns a validated ComplaintAnalysisResponse object (convertible to JSON
    via `.to_json()` or `.model_dump()`) instead of crashing on bad input or API errors.
    """
    # 1. Validate citizen input text before making any API call.
    if not isinstance(complaint_text, str):
        return _error_response("INVALID_INPUT", "Complaint text must be a string.")

    cleaned_text = complaint_text.strip()
    if not cleaned_text:
        return _error_response(
            "EMPTY_COMPLAINT",
            "Complaint text is empty. Please enter a Telugu or English complaint.",
        )

    if len(cleaned_text) > MAX_COMPLAINT_LENGTH:
        return _error_response(
            "COMPLAINT_TOO_LONG",
            f"Complaint is too long (max {MAX_COMPLAINT_LENGTH} characters). Please shorten it.",
        )

    # 2. Load and validate API key from .env (unless a pre-built client is passed for testing).
    if client is None:
        try:
            api_key = get_sarvam_api_key()
        except ConfigurationError as exc:
            return _error_response("MISSING_API_KEY", str(exc))
        client = _create_client(api_key=api_key, timeout=timeout)

    # 3. Call Sarvam AI v2 Chat Completions with strict JSON schema output.
    try:
        response = client.chat.completions_v2(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Citizen complaint:\n{cleaned_text}"},
            ],
            temperature=0.1,
            max_tokens=800,
            response_format=SARVAM_RESPONSE_FORMAT,
        )
    except ApiError as err:
        return _map_api_error(err)
    except TimeoutError:
        return _error_response(
            "REQUEST_TIMEOUT",
            "The request to Sarvam AI timed out. Please try again in a moment.",
        )
    except ConnectionError:
        return _error_response(
            "NETWORK_ERROR",
            "Could not connect to Sarvam AI. Check your internet connection and try again.",
        )
    except Exception:
        return _error_response(
            "UNEXPECTED_API_ERROR",
            "An unexpected error occurred while calling Sarvam AI. Please try again.",
        )

    # 4. Extract response content safely.
    try:
        raw_content = response.choices[0].message.content
        json_text = _extract_json_text(raw_content)
    except (AttributeError, IndexError, TypeError, ValueError):
        return _error_response(
            "EMPTY_MODEL_RESPONSE",
            "Sarvam AI returned an empty or unreadable response.",
        )

    # 5. Parse JSON and strictly validate category, priority, and fields with Pydantic.
    try:
        parsed_data = json.loads(json_text)
    except json.JSONDecodeError:
        return _error_response(
            "INVALID_JSON_OUTPUT",
            "The AI response was not valid JSON. Please try again.",
        )

    try:
        validated = ComplaintExtraction.model_validate(parsed_data)
    except ValidationError as exc:
        first_issue = exc.errors()[0].get("msg", "Validation failed.") if exc.errors() else "Validation failed."
        return _error_response(
            "VALIDATION_ERROR",
            f"AI output failed validation: {first_issue}",
        )

    # 6. Return clean structured JSON response.
    return ComplaintAnalysisResponse(
        success=True,
        language=validated.language,
        category=validated.category,
        priority=validated.priority,
        problem_summary=validated.problem_summary,
        location=validated.location,
        duration=validated.duration,
        citizen_reply=validated.citizen_reply,
    )


def analyze_complaint_json(complaint_text: str, *, indent: int = 2) -> str:
    """Convenience helper that returns the structured JSON string directly."""
    return analyze_complaint(complaint_text).to_json(indent=indent)
