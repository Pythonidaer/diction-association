from pathlib import Path

from normalize.text import is_valid_term, normalize_lookup
from sources.swow_en18.parse import iter_strength_rows

FIXTURE = Path(__file__).parent / "fixtures" / "swow_strength_sample.csv"


def test_strength_rows_preserve_direction_and_weight():
    rows = list(iter_strength_rows(FIXTURE))
    assert len(rows) == 6
    first = rows[0][1]
    assert first is not None
    assert first["cue"] == "party"
    assert first["response"] == "celebration"
    assert first["response_count"] == 42
    assert abs(first["weight"] - 0.14) < 1e-9


def test_invalid_association_terms():
    rows = [r for r in iter_strength_rows(FIXTURE) if r[1] is not None]
    invalid = [
        r
        for r in rows
        if not is_valid_term(r[1]["cue"]) or not is_valid_term(r[1]["response"])
    ]
    assert len(invalid) >= 1
    assert normalize_lookup("celebration") == "celebration"
