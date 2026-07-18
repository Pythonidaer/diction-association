from __future__ import annotations

import csv
from pathlib import Path
from typing import Any, Iterator


def _pick(row: dict[str, str], *keys: str) -> str | None:
    lowered = {k.lower(): v for k, v in row.items() if k is not None}
    for key in keys:
        value = lowered.get(key.lower())
        if value not in (None, ""):
            return value
    return None


def iter_strength_rows(
    path: Path,
) -> Iterator[tuple[int, dict[str, Any] | None, str | None]]:
    """
    Parse SWOW associative strength file (tab-delimited).

    Columns from createAssoStrengthTable.R:
      cue, response, R123, N, R123.Strength
    """
    with path.open("r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh, delimiter="\t", quoting=csv.QUOTE_NONE)
        if reader.fieldnames is None:
            raise ValueError("SWOW strength file has no header")

        for index, row in enumerate(reader):
            cue = _pick(row, "cue")
            response = _pick(row, "response")
            if cue is None or response is None:
                yield index, None, "missing cue or response"
                continue

            count_raw = _pick(row, "R123", "freq", "frequency", "n")
            strength_raw = _pick(row, "R123.Strength", "strength", "R1.Strength")

            count: int | None = None
            weight: float | None = None
            try:
                if count_raw is not None:
                    count = int(float(count_raw))
            except ValueError:
                count = None
            try:
                if strength_raw is not None:
                    weight = float(strength_raw)
            except ValueError:
                weight = None

            yield (
                index,
                {
                    "cue": cue,
                    "response": response,
                    "response_count": count,
                    "weight": weight,
                },
                None,
            )
