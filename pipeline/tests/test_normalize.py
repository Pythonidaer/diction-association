from normalize.pos import normalize_pos
from normalize.text import (
    is_multiword,
    is_valid_term,
    normalize_lookup,
    preserve_display_text,
)


def test_unicode_and_lookup():
    assert preserve_display_text("  Café  ") == "Café"
    assert normalize_lookup("  Café  ") == "café"
    assert normalize_lookup("word’s") == "word's"


def test_multiword():
    assert is_multiword("ice cream") is True
    assert is_multiword("party") is False


def test_valid_term():
    assert is_valid_term("party") is True
    assert is_valid_term("#") is False
    assert is_valid_term("") is False


def test_pos_normalization():
    name, code, original = normalize_pos("indefinite_article")
    assert name == "article"
    assert code == "art"
    assert original == "indefinite_article"

    name, code, original = normalize_pos("TotallyUnknown")
    assert name == "other"
    assert code == "other"
    assert original == "TotallyUnknown"
