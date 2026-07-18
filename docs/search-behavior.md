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

## Match reasons

API/UI results include `matchType` and optional `matchedFrom` / `associationWeight` so lexical and associative hits are never conflated silently.

## Empty data

Syllable and lemma filters return empty results when no attributes exist. Antonym mode returns empty for the prototype dictionary source.
