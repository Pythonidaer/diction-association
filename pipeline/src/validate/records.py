from __future__ import annotations

from models.dictionary import DictionaryEntry
from pydantic import ValidationError


def validate_dictionary_record(raw: object) -> tuple[DictionaryEntry | None, str | None]:
    if not isinstance(raw, dict):
        return None, "record is not an object"
    try:
        return DictionaryEntry.model_validate(raw), None
    except ValidationError as exc:
        return None, str(exc)
