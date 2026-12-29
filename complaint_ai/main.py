"""Beginner-friendly demo script to test PARTH AI Complaint Understanding.

Usage:
    cd complaint_ai
    python main.py
"""

from __future__ import annotations

import sys

from complaint_module import analyze_complaint

# Ensure Telugu characters print properly on Windows terminals.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

SAMPLE_COMPLAINTS = [
    (
        "Telugu (water, with location & duration)",
        "మా వార్డు 12 లో హనుమాన్ గుడి దగ్గర 3 రోజులుగా త్రాగునీటి పైప్ లీక్ అవుతోంది.",
    ),
    (
        "English (roads, missing location & duration)",
        "There is a big pothole in the middle of the road and bikes are slipping.",
    ),
    (
        "English (streetlights, with location)",
        "The streetlights near Gandhi Park have stopped working since last night.",
    ),
    (
        "Out-of-scope (must NOT use 'other')",
        "My electricity meter bill is higher than usual this month.",
    ),
]


def main() -> None:
    print("PARTH – Voice for People | AI Complaint Understanding Demo\n")
    for label, text in SAMPLE_COMPLAINTS:
        print("=" * 64)
        print(f"TEST: {label}")
        print(f"INPUT: {text}")
        result = analyze_complaint(text)
        print("OUTPUT JSON:")
        print(result.to_json(indent=2))
        print()


if __name__ == "__main__":
    main()
