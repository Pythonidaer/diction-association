from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any, Iterator

from models.dictionary import DictionaryEntry
from pydantic import ValidationError

logger = logging.getLogger(__name__)


def _iter_json_objects(text: str) -> Iterator[tuple[int, dict[str, Any] | None, str | None]]:
    """
    Recover top-level JSON objects from a (possibly corrupt) JSON array.

    Upstream dictionary_cache.json is usually a JSON array, but the published
    file contains at least one mid-object corruption. We scan for objects that
    look like dictionary entries (`"word"` key) and raw-decode them.
    """
    decoder = json.JSONDecoder()
    index = 0
    # Prefer starting at array open, but tolerate leading junk
    start = text.find("[")
    pos = start + 1 if start != -1 else 0
    object_index = 0

    while pos < len(text):
        while pos < len(text) and text[pos] in " \t\r\n,[":
            pos += 1
        if pos >= len(text) or text[pos] == "]":
            break
        if text[pos] != "{":
            # Skip forward to next plausible object start
            next_obj = text.find("\n{", pos)
            if next_obj == -1:
                next_obj = text.find("{", pos + 1)
            if next_obj == -1:
                break
            pos = next_obj
            continue
        try:
            obj, end = decoder.raw_decode(text, pos)
            if isinstance(obj, dict) and "word" in obj:
                yield object_index, obj, None
            else:
                yield object_index, None, "object missing word field"
            object_index += 1
            pos = end
        except json.JSONDecodeError as exc:
            # Advance past this broken region to the next entry-looking object
            logger.warning("Skipping corrupt JSON near offset %s: %s", pos, exc)
            match = re.search(r'\n\s*\{\s*"word"\s*:', text[pos + 1 :])
            if not match:
                break
            pos = pos + 1 + match.start()
            object_index += 1
            yield object_index - 1, None, f"corrupt JSON skipped: {exc}"


def iter_dictionary_entries(
    path: Path,
) -> Iterator[tuple[int, DictionaryEntry | None, dict[str, Any] | None, str | None]]:
    """
    Yield (index, entry|None, raw|None, error|None).

    Tolerates a corrupted upstream JSON array by recovering individual objects.
    """
    text = path.read_text(encoding="utf-8")

    # Fast path: valid JSON array
    try:
        data = json.loads(text)
        if isinstance(data, list):
            for index, raw in enumerate(data):
                if not isinstance(raw, dict):
                    yield index, None, None, "record is not an object"
                    continue
                try:
                    entry = DictionaryEntry.model_validate(raw)
                    yield index, entry, raw, None
                except ValidationError as exc:
                    yield index, None, raw, str(exc)
            return
    except json.JSONDecodeError:
        logger.warning(
            "dictionary_cache.json is not valid JSON; recovering objects from corrupt file"
        )

    for index, raw, scan_error in _iter_json_objects(text):
        if scan_error or raw is None:
            yield index, None, raw, scan_error
            continue
        try:
            entry = DictionaryEntry.model_validate(raw)
            yield index, entry, raw, None
        except ValidationError as exc:
            yield index, None, raw, str(exc)
