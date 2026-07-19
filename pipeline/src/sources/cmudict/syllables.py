"""
Deterministic syllable counting from CMUdict ARPAbet pronunciations.

Algorithm
---------
Count phoneme tokens that are a known ARPAbet vowel nucleus bearing an
explicit lexical stress digit ``0`` (unstressed), ``1`` (primary), or
``2`` (secondary).

Assumptions
-----------
- Input phones follow CMUdict ARPAbet (39 phones; vowels carry stress).
- Only the closed vowel inventory below is accepted as a nucleus.
- Consonants with trailing digits, unknown tokens, or vowels lacking a
  stress digit are not counted (they indicate malformed or nonstandard input).

Source format
-------------
CMUdict lines: ``HEADWORD PHONE PHONE ...`` with optional ``HEADWORD(n)``
variants and optional ``#`` trailing comments.

Limitations
-----------
- Syllable boundaries are not provided by CMUdict; this counts nuclei only.
- Alternate pronunciations may disagree on syllable count; all variants are
  retained separately at import time.
- Multi-word orthography in the lexical DB often does not appear in CMUdict.
"""

from __future__ import annotations

import re

# Closed set of CMUdict ARPAbet vowel bases (no stress digit).
ARPABET_VOWELS: frozenset[str] = frozenset(
    {
        "AA",
        "AE",
        "AH",
        "AO",
        "AW",
        "AY",
        "EH",
        "ER",
        "EY",
        "IH",
        "IY",
        "OW",
        "OY",
        "UH",
        "UW",
    }
)

_VOWEL_NUCLEUS_RE = re.compile(
    r"^(" + "|".join(sorted(ARPABET_VOWELS)) + r")([012])$"
)


def is_vowel_nucleus(phone: str) -> bool:
    """True iff *phone* is a known ARPAbet vowel with stress 0, 1, or 2."""
    return bool(_VOWEL_NUCLEUS_RE.match(phone.upper()))


def count_syllables(phones: list[str]) -> int:
    """
    Return the number of stress-marked ARPAbet vowel nuclei in *phones*.

    Does not invent syllables for empty or unrecognized pronunciations.
    """
    return sum(1 for phone in phones if is_vowel_nucleus(phone))
