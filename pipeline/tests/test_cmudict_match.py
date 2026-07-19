from pathlib import Path

from normalize.text import normalize_lookup
from sources.cmudict.import_cmudict import prepare_cmudict_records
from sources.cmudict.parse import parse_cmudict_line
from sources.cmudict.syllables import count_syllables


FIXTURE = """;;; test fixture
water W AO1 T ER0
water(2) W AO1 T AH0
tomato T AH0 M EY1 T OW2
tomato(2) T AH0 M AA1 T OW0
orphan-xyz Z Z Z
;;;

badline
"""


def test_normalization_matches_word_lookup():
    record, _, _ = parse_cmudict_line("Alzheimer's AE1 L T S HH AY2 M ER0 Z")
    assert record is not None
    assert normalize_lookup(record.base_headword) == "alzheimer's"


def test_prepare_classifies_records(tmp_path: Path):
    path = tmp_path / "cmudict.dict"
    # Fix orphan-xyz to be valid phonemes with nuclei for duplicate/malformed tests
    content = """;;; test fixture
water W AO1 T ER0
water(2) W AO1 T AH0
tomato T AH0 M EY1 T OW2
tomato(2) T AH0 M AA1 T OW0
zzz Z IY1 Z IY1 Z IY1
zzz Z IY1 Z IY1 Z IY1

badline
"""
    path.write_text(content, encoding="latin-1")
    prepared = prepare_cmudict_records(path)
    counts = prepared["counts"]
    assert counts["validPronunciationRecords"] == 5
    assert counts["numberedVariants"] == 2
    assert counts["duplicateRecords"] == 1
    assert counts["malformedRecords"] >= 1
    assert prepared["uniqueBaseHeadwords"] == 3
    assert prepared["wordsWithMultiplePronunciations"] == 2
    # water: 2 vs 2 equal; tomato: 3 vs 3 equal in this fixture
    water_counts = {
        r["syllables"]
        for r in prepared["records"]
        if r["normalized"] == "water"
    }
    assert water_counts == {2}


def test_conflicting_syllable_variants(tmp_path: Path):
    path = tmp_path / "cmudict.dict"
    path.write_text(
        "caramel K EH1 R AH0 M AH0 L\n"
        "caramel(2) K AA1 R M AH0 L\n",
        encoding="latin-1",
    )
    prepared = prepare_cmudict_records(path)
    assert prepared["wordsWithConflictingSyllableCounts"] == 1
    example = prepared["conflictingExamples"][0]
    assert example["normalized"] == "caramel"
    assert sorted(example["syllableCounts"]) == [2, 3]


def test_unmatched_classification_via_normalized_keys(tmp_path: Path):
    path = tmp_path / "cmudict.dict"
    path.write_text("water W AO1 T ER0\nrareword R EH1 R\n", encoding="latin-1")
    prepared = prepare_cmudict_records(path)
    norms = {r["normalized"] for r in prepared["records"]}
    assert "water" in norms
    assert "rareword" in norms
    # Matching against Word inventory is done in import_cmudict; here we only
    # assert normalized keys are stable for join.
    assert all(normalize_lookup(r["baseHeadword"]) == r["normalized"] for r in prepared["records"])


def test_provenance_fields_present(tmp_path: Path):
    path = tmp_path / "cmudict.dict"
    path.write_text("water W AO1 T ER0\nwater(2) W AO1 T AH0\n", encoding="latin-1")
    prepared = prepare_cmudict_records(path)
    ids = {r["sourceRecordId"] for r in prepared["records"]}
    assert ids == {"water", "water(2)"}
    for r in prepared["records"]:
        assert r["syllables"] == count_syllables(r["phones"])
        assert r["normalized"] == "water"
