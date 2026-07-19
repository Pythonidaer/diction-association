from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator

VARIANT_RE = re.compile(r"^(?P<base>.+)\((?P<variant>\d+)\)$")


@dataclass(frozen=True)
class CmuPronunciation:
    """One CMUdict pronunciation line."""

    source_record_id: str  # exact head token, e.g. water or water(2)
    base_headword: str  # head without (n)
    variant_number: int | None  # None for primary; else n from (n)
    phones: tuple[str, ...]
    line_number: int
    raw_line: str


@dataclass(frozen=True)
class ParseIssue:
    line_number: int
    raw_line: str
    reason: str


def split_source_record_id(source_record_id: str) -> tuple[str, int | None]:
    """Return (base_headword, variant_number)."""
    match = VARIANT_RE.match(source_record_id)
    if not match:
        return source_record_id, None
    return match.group("base"), int(match.group("variant"))


def parse_cmudict_line(
    line: str, *, line_number: int = 0
) -> tuple[CmuPronunciation | None, ParseIssue | None, bool]:
    """
    Parse one CMUdict line.

    Returns (record, issue, is_skip) where is_skip marks blank/comment lines.
    """
    raw = line.rstrip("\n\r")
    stripped = raw.strip()
    if not stripped:
        return None, None, True
    if stripped.startswith(";;;") or stripped.startswith("##"):
        return None, None, True

    # Strip trailing comments (# ...)
    content = stripped.split("#", 1)[0].strip()
    if not content:
        return None, None, True

    parts = content.split()
    if len(parts) < 2:
        return (
            None,
            ParseIssue(line_number, raw, "missing phonemes after headword"),
            False,
        )

    source_record_id = parts[0]
    phones = tuple(p.upper() for p in parts[1:])
    if not source_record_id:
        return None, ParseIssue(line_number, raw, "empty headword"), False

    base, variant = split_source_record_id(source_record_id)
    if not base:
        return None, ParseIssue(line_number, raw, "empty base headword"), False

    return (
        CmuPronunciation(
            source_record_id=source_record_id,
            base_headword=base,
            variant_number=variant,
            phones=phones,
            line_number=line_number,
            raw_line=raw,
        ),
        None,
        False,
    )


def iter_cmudict(
    path: Path,
) -> Iterator[tuple[CmuPronunciation | None, ParseIssue | None, bool]]:
    with path.open("r", encoding="latin-1", errors="replace") as fh:
        for line_number, line in enumerate(fh, start=1):
            yield parse_cmudict_line(line, line_number=line_number)
