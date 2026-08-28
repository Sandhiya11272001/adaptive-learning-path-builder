"""Loads the shared JSON Schema contract files and exposes validators.

Using the same schema files supplied in the assessment as the single
source of truth means the API is provably compliant with the documented
contract instead of us re-describing the shape by hand.
"""

import json
from pathlib import Path

from jsonschema import Draft202012Validator

BASE_DIR = Path(__file__).resolve().parent.parent
SCHEMA_DIR = BASE_DIR / "schemas"


def _load_schema(filename: str) -> dict:
    with open(SCHEMA_DIR / filename, encoding="utf-8") as f:
        return json.load(f)


LEARNING_PATH_SCHEMA = _load_schema("learning-path.schema.json")
AVAILABLE_CONTENT_SCHEMA = _load_schema("available-content.schema.json")

_learning_path_validator = Draft202012Validator(LEARNING_PATH_SCHEMA)
_available_content_validator = Draft202012Validator(AVAILABLE_CONTENT_SCHEMA)


def validate_learning_path(data: dict) -> None:
    """Raises jsonschema.ValidationError on the first schema violation."""
    _learning_path_validator.validate(data)


def validate_available_content(data: dict) -> None:
    _available_content_validator.validate(data)
