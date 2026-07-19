# Search behavior

## Modes

| Mode | Behavior |
|------|----------|
| `WORD` | Match `Word.normalizedText` |
| `DEFINITION` | Substring match on sense definitions |
| `SYNONYM` / `ANTONYM` | LexicalRelation lookup |
| `LEMMA` | WordAttribute `LEMMA` (empty for Phase 1 dictionary) |
| `ASSOCIATION` | AssociationRelation cue/response lookup |
| `ALL` | Word matches plus a capped association sample |

## Spelling patterns

`startsWith`, `endsWith`, and `contains` are orthographic filters on `normalizedText`. They are **not** morphological prefix/suffix analyses.

The main `q` box also accepts simple wildcards (WORD / spelling filters):

| Query | Meaning |
|-------|---------|
| `party` | substring / contains (default) |
| `a*` | starts with `a` — same idea as Browse → letter A |
| `*ing` | ends with `ing` |
| `*phon*` | contains `phon` |

Browse letter links use prefix match only; they are not the same as typing a bare letter into Search.

## Syllable filters

| Param | Behavior |
|-------|----------|
| `syllables` | Exact `WordAttribute` `SYLLABLE_COUNT.numericValue` (any matching pronunciation variant) |
| `syllablesMin` | `numericValue >= N` |
| `syllablesMax` | `numericValue <= N` |

Exact `syllables` takes precedence over min/max when all are supplied. If `syllablesMin > syllablesMax`, the query is treated as contradictory and returns no rows.

Syllable constraints **combine** with spelling filters, `partOfSpeech`, dictionary `source`, and `q` (word mode). Results are distinct Word rows (multiple CMUdict variants do not duplicate a word).

### Source-filter semantics

A `source` query param filters **dictionary senses** (or association source when `mode=ASSOCIATION`). Syllable facts may still originate from `cmudict`. The API does **not** require the same Source to provide both the definition and the syllable attribute.

### Part-of-speech filter + result snippets

`partOfSpeech` (codes like `n` / `v` / `adj`, or names like `noun`) requires the word to have **at least one matching sense**. Search/browse result cards then show a **matching** sense’s POS + definition — not an arbitrary first sense (so filtering `n` will not display a verb gloss for a noun/verb word like *ask*). The word detail page still lists every imported sense.

## Match reasons

API/UI results include `matchType` and optional `matchedFrom` / `associationWeight` so lexical and associative hits are never conflated silently.

## Empty data

Syllable and lemma filters return empty results when no attributes exist. Antonym mode returns empty for the prototype dictionary source. Unmatched CMUdict coverage leaves syllable count unavailable on the word page — never a fabricated zero.
