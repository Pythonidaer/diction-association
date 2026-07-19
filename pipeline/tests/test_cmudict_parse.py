from sources.cmudict.parse import parse_cmudict_line, split_source_record_id
from sources.cmudict.syllables import (
    ARPABET_VOWELS,
    count_syllables,
    is_vowel_nucleus,
)


def test_split_primary_and_variant():
    assert split_source_record_id("water") == ("water", None)
    assert split_source_record_id("water(1)") == ("water", 1)
    assert split_source_record_id("water(2)") == ("water", 2)
    assert split_source_record_id("a(2)") == ("a", 2)


def test_parse_primary_entry():
    record, issue, skipped = parse_cmudict_line(
        "water W AO1 T ER0", line_number=10
    )
    assert skipped is False
    assert issue is None
    assert record is not None
    assert record.source_record_id == "water"
    assert record.base_headword == "water"
    assert record.variant_number is None
    assert record.phones == ("W", "AO1", "T", "ER0")
    assert count_syllables(list(record.phones)) == 2


def test_parse_numbered_variant():
    record, issue, skipped = parse_cmudict_line(
        "a(2) EY1", line_number=2
    )
    assert skipped is False
    assert issue is None
    assert record is not None
    assert record.source_record_id == "a(2)"
    assert record.base_headword == "a"
    assert record.variant_number == 2
    assert count_syllables(list(record.phones)) == 1


def test_parse_comments_and_blanks():
    assert parse_cmudict_line("")[2] is True
    assert parse_cmudict_line("   ")[2] is True
    assert parse_cmudict_line(";;; comment")[2] is True
    record, issue, skipped = parse_cmudict_line(
        "aalborg AO1 L B AO0 R G # place, danish"
    )
    assert skipped is False
    assert issue is None
    assert record is not None
    assert record.phones == ("AO1", "L", "B", "AO0", "R", "G")
    assert count_syllables(list(record.phones)) == 2


def test_parse_malformed():
    record, issue, skipped = parse_cmudict_line("orphan", line_number=5)
    assert skipped is False
    assert record is None
    assert issue is not None
    assert "phonemes" in issue.reason


def test_arpabet_vowel_detection():
    assert "AH" in ARPABET_VOWELS
    assert is_vowel_nucleus("AH0")
    assert is_vowel_nucleus("iy1")
    assert is_vowel_nucleus("ER2")
    assert not is_vowel_nucleus("AH")  # missing stress digit
    assert not is_vowel_nucleus("AH3")
    assert not is_vowel_nucleus("T1")  # consonant + digit
    assert not is_vowel_nucleus("XX0")


def test_stress_counting_and_variants():
    # equal counts
    assert count_syllables(["D", "AH0", "B", "AH0", "L"]) == 2
    assert count_syllables(["D", "UW1", "B", "AH0", "L"]) == 2
    # different counts (hypothetical)
    assert count_syllables(["K", "AE1", "T"]) == 1
    assert count_syllables(["K", "AE1", "T", "AH0"]) == 2
    # fire-like diphthong still one nucleus per vowel phone
    assert count_syllables(["F", "AY1", "ER0"]) == 2
