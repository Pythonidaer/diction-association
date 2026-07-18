from validate.records import validate_dictionary_record


def test_validate_accepts_valid():
    entry, error = validate_dictionary_record(
        {
            "word": "party",
            "meanings": {"noun": [{"definition": "A gathering."}]},
        }
    )
    assert error is None
    assert entry is not None
    assert entry.word == "party"


def test_validate_rejects_empty_word():
    entry, error = validate_dictionary_record({"word": "", "meanings": {}})
    assert entry is None
    assert error is not None
