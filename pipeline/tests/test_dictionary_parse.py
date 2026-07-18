from pathlib import Path

from sources.another_open_dictionary.parse import iter_dictionary_entries

FIXTURE = Path(__file__).parent / "fixtures" / "dictionary_sample.json"


def test_parse_valid_and_invalid():
    rows = list(iter_dictionary_entries(FIXTURE))
    assert len(rows) == 3
    ok = [r for r in rows if r[1] is not None]
    bad = [r for r in rows if r[1] is None]
    assert len(ok) == 2
    assert len(bad) == 1
    able = ok[0][1]
    assert able is not None
    assert able.word == "able"
    assert "adjective" in able.meanings
    assert able.meanings["adjective"][0].synonyms == ["capable", "competent"]


def test_synonyms_optional():
    rows = list(iter_dictionary_entries(FIXTURE))
    party = rows[1][1]
    assert party is not None
    sense = party.meanings["noun"][0]
    assert sense.synonyms == []
