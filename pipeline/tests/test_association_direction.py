from pathlib import Path

from sources.swow_en18.parse import iter_strength_rows

FIXTURE = Path(__file__).parent / "fixtures" / "swow_strength_sample.csv"


def test_cue_to_response_not_symmetric():
    rows = [r[1] for r in iter_strength_rows(FIXTURE) if r[1] is not None]
    party_to_celebration = any(
        r["cue"] == "party" and r["response"] == "celebration" for r in rows
    )
    celebration_to_party = any(
        r["cue"] == "celebration" and r["response"] == "party" for r in rows
    )
    assert party_to_celebration is True
    assert celebration_to_party is False
