from __future__ import annotations

import re
import unicodedata


WHITESPACE_RE = re.compile(r"\s+")


def normalize_unicode(value: str) -> str:
    return unicodedata.normalize("NFC", value)


def preserve_display_text(value: str) -> str:
    return WHITESPACE_RE.sub(" ", normalize_unicode(value)).strip()


def normalize_lookup(value: str) -> str:
    """Lowercase lookup form. Preserves hyphens and apostrophes."""
    text = preserve_display_text(value).lower()
    # Normalize curly apostrophes to straight
    text = text.replace("\u2019", "'").replace("\u2018", "'")
    return text


def is_multiword(value: str) -> bool:
    return " " in preserve_display_text(value)


def is_valid_term(value: str) -> bool:
    text = preserve_display_text(value)
    if not text:
        return False
    # Reject pure punctuation / NA markers used in association norms
    if text in {"#", "##", "NA", "N/A", "xxx", "XXX", "unknown"}:
        return False
    return any(ch.isalnum() for ch in text)
