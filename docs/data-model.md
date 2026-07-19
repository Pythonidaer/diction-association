# Data model

Normalized PostgreSQL schema via Prisma. Key entities:

| Model | Purpose |
|-------|---------|
| `Source` | Upstream dataset registry (license, origin, attribution) |
| `ImportBatch` | Deterministic import run with counts and checksum |
| `Word` | Shared orthographic form (`normalizedText` unique) |
| `PartOfSpeech` | Internal POS vocabulary |
| `Sense` | One definition/meaning from a dictionary source |
| `WordAttribute` | Optional attributes (pronunciation, lemma, syllables…) |
| `LexicalRelation` | Synonym/antonym/etc. between words |
| `AssociationRelation` | Human-elicited cue→response associations |

## Idempotency keys

- Word: `normalizedText`
- Sense: `(sourceId, sourceRecordId, sourceSenseId, sourceOrder)`
- LexicalRelation: `(sourceId, sourceWordId, targetWordId, relationType, sourceRecordId)`
- AssociationRelation: `(sourceId, sourceWordId, targetKey, relationType, direction)`

## Phase 1 coverage gaps

`another-open-dictionary` does not provide antonyms, syllable counts, lemmas, or native source IDs. Antonyms and lemmas remain null/empty rather than inferred.

Syllable counts are supplied separately by the `cmudict` pronunciation source as `WordAttribute` (`SYLLABLE_COUNT`) rows when a headword matches. See `cmudict-syllables.md`.
