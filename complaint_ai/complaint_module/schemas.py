"""Pydantic schemas and strict validation for civic complaint analysis."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .config import ALLOWED_CATEGORIES, ALLOWED_PRIORITIES

CategoryType = Literal["garbage", "roads", "drainage", "water", "streetlights"]
PriorityType = Literal["low", "medium", "high", "urgent"]
LanguageType = Literal["te", "en"]


def _normalize_optional_text(value: Optional[str]) -> Optional[str]:
    """Convert blank/whitespace strings or placeholder words to None."""
    if value is None:
        return None
    cleaned = str(value).strip()
    if not cleaned or cleaned.lower() in {"null", "none", "n/a", "unknown", "not mentioned"}:
        return None
    return cleaned


class ComplaintExtraction(BaseModel):
    """Validated structure expected directly from the Sarvam AI model."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    language: LanguageType = Field(
        description="Citizen language code: 'te' for Telugu (or Telugu-English mix), 'en' for English."
    )
    category: Optional[CategoryType] = Field(
        default=None,
        description=(
            "Strictly one of: garbage, roads, drainage, water, streetlights. "
            "Use null if the complaint does not belong to any of these 5 categories. "
            "NEVER use 'other'."
        ),
    )
    priority: Optional[PriorityType] = Field(
        default=None,
        description=(
            "Urgency level: low, medium, high, or urgent. "
            "Use null if the complaint is outside the 5 supported categories."
        ),
    )
    problem_summary: str = Field(
        min_length=1,
        description="Clear, factual summary of the actual problem described without inventing details.",
    )
    location: Optional[str] = Field(
        default=None,
        description="Exact location mentioned by the citizen, or null if not mentioned.",
    )
    duration: Optional[str] = Field(
        default=None,
        description="Exact duration mentioned by the citizen (e.g., '3 days'), or null if not mentioned.",
    )
    citizen_reply: str = Field(
        min_length=1,
        description="Polite acknowledgment written in the citizen's language ('te' or 'en').",
    )

    @field_validator("category", mode="before")
    @classmethod
    def validate_category(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        normalized = str(value).strip().lower()
        if normalized in {"", "null", "none"}:
            return None
        if normalized == "other":
            raise ValueError("Category 'other' is strictly forbidden.")
        if normalized not in ALLOWED_CATEGORIES:
            raise ValueError(
                f"Invalid category '{value}'. Allowed values: {', '.join(ALLOWED_CATEGORIES)}."
            )
        return normalized

    @field_validator("priority", mode="before")
    @classmethod
    def validate_priority(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        normalized = str(value).strip().lower()
        if normalized in {"", "null", "none"}:
            return None
        if normalized not in ALLOWED_PRIORITIES:
            raise ValueError(
                f"Invalid priority '{value}'. Allowed values: {', '.join(ALLOWED_PRIORITIES)}."
            )
        return normalized

    @field_validator("location", "duration", mode="before")
    @classmethod
    def clean_optional_fields(cls, value: Optional[str]) -> Optional[str]:
        return _normalize_optional_text(value)

    @model_validator(mode="after")
    def validate_category_priority_consistency(self) -> "ComplaintExtraction":
        if self.category is not None and self.priority is None:
            raise ValueError("Priority is required when a valid category is assigned.")
        if self.category is None and self.priority is not None:
            self.priority = None
        return self


class ComplaintAnalysisResponse(BaseModel):
    """Final structured JSON returned by analyze_complaint()."""

    success: bool
    language: Optional[LanguageType] = None
    category: Optional[CategoryType] = None
    priority: Optional[PriorityType] = None
    problem_summary: Optional[str] = None
    location: Optional[str] = None
    duration: Optional[str] = None
    citizen_reply: Optional[str] = None
    error: Optional[str] = None
    error_code: Optional[str] = None

    def to_json(self, indent: int = 2) -> str:
        """Serialize the result as pretty UTF-8 JSON (keeps Telugu readable)."""
        return self.model_dump_json(indent=indent)


# JSON Schema passed to Sarvam AI's response_format parameter.
SARVAM_RESPONSE_FORMAT: dict = {
    "type": "json_schema",
    "json_schema": {
        "name": "parth_complaint_analysis",
        "schema": {
            "type": "object",
            "properties": {
                "language": {
                    "type": "string",
                    "enum": ["te", "en"],
                },
                "category": {
                    "type": ["string", "null"],
                    "enum": [*ALLOWED_CATEGORIES, None],
                },
                "priority": {
                    "type": ["string", "null"],
                    "enum": [*ALLOWED_PRIORITIES, None],
                },
                "problem_summary": {"type": "string"},
                "location": {"type": ["string", "null"]},
                "duration": {"type": ["string", "null"]},
                "citizen_reply": {"type": "string"},
            },
            "required": [
                "language",
                "category",
                "priority",
                "problem_summary",
                "location",
                "duration",
                "citizen_reply",
            ],
            "additionalProperties": False,
        },
    },
}
