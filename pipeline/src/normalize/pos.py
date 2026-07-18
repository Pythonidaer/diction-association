from __future__ import annotations

POS_MAP: dict[str, tuple[str, str]] = {
    "noun": ("noun", "n"),
    "verb": ("verb", "v"),
    "adjective": ("adjective", "adj"),
    "adverb": ("adverb", "adv"),
    "pronoun": ("pronoun", "pron"),
    "preposition": ("preposition", "prep"),
    "conjunction": ("conjunction", "conj"),
    "interjection": ("interjection", "interj"),
    "determiner": ("determiner", "det"),
    "article": ("article", "art"),
    "indefinite_article": ("article", "art"),
    "definite_article": ("article", "art"),
    "numeral": ("numeral", "num"),
    "auxiliary": ("auxiliary", "aux"),
    "modal": ("modal", "mod"),
    "participle": ("participle", "part"),
    "other": ("other", "other"),
}


def normalize_pos(raw: str | None) -> tuple[str, str, str | None]:
    """Return (name, code, original). Unknown values map to other."""
    if raw is None:
        return ("other", "other", None)
    original = raw.strip()
    key = original.lower().replace(" ", "_").replace("-", "_")
    mapped = POS_MAP.get(key)
    if mapped is None:
        return ("other", "other", original)
    return (mapped[0], mapped[1], original)
