"""Configuration loader for PARTH AI Complaint Understanding module."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

# Paths used to locate the .env file cleanly whether run from
# complaint_ai/ or from the repository root.
MODULE_DIR = Path(__file__).resolve().parent
COMPLAINT_AI_DIR = MODULE_DIR.parent
REPO_ROOT_DIR = COMPLAINT_AI_DIR.parent

# Load .env from complaint_ai/ first (if present), otherwise from repo root.
_local_env = COMPLAINT_AI_DIR / ".env"
_root_env = REPO_ROOT_DIR / ".env"
if _local_env.is_file():
    load_dotenv(dotenv_path=_local_env)
elif _root_env.is_file():
    load_dotenv(dotenv_path=_root_env)
else:
    load_dotenv()

# Current flagship Sarvam AI chat model (supports Telugu/English & JSON schemas).
DEFAULT_MODEL = os.getenv("SARVAM_CHAT_MODEL", "sarvam-105b").strip() or "sarvam-105b"
DEFAULT_TIMEOUT_SECONDS = float(os.getenv("SARVAM_TIMEOUT_SECONDS", "30"))
MAX_COMPLAINT_LENGTH = 2000

# Strictly allowed values (NEVER include "other").
ALLOWED_CATEGORIES: tuple[str, ...] = (
    "garbage",
    "roads",
    "drainage",
    "water",
    "streetlights",
)
ALLOWED_PRIORITIES: tuple[str, ...] = (
    "low",
    "medium",
    "high",
    "urgent",
)

# Common placeholder strings we reject so beginners catch unedited .env files.
_PLACEHOLDER_KEYS = {
    "your_sarvam_api_key_here",
    "your_api_key_here",
    "your_key_here",
    "change_me",
}


class ConfigurationError(Exception):
    """Raised when required environment configuration is missing or invalid."""


def get_sarvam_api_key() -> str:
    """Return SARVAM_API_KEY from the environment or raise ConfigurationError."""
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key or api_key.lower() in _PLACEHOLDER_KEYS:
        raise ConfigurationError(
            "SARVAM_API_KEY is missing or still set to a placeholder. "
            "Copy .env.example to .env and paste your real Sarvam AI API key."
        )
    return api_key
