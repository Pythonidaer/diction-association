# Provenance policy

## Rules

1. Never generate dictionary or association content with an LLM inside this product.
2. Never silently invent missing synonyms, antonyms, lemmas, syllables, or associations.
3. Every sense, attribute, lexical relation, and association relation must reference a `Source` and `ImportBatch`.
4. Dictionary provenance and association provenance remain separate.

## Content origins

| Origin | Meaning | Phase 1 example |
|--------|---------|-----------------|
| `AI_GENERATED` | Upstream dataset used an LLM | another-open-dictionary |
| `HUMAN_ELICITED` | Collected from human participants | SWOW-EN18 |
| `HUMAN_CURATED` | Edited by humans / WordNet-style | future wordset |
| `STATISTICALLY_DERIVED` | Computed from corpora | not used yet |

## Why another-open-dictionary is prototype-only

Its definitions were generated with DeepSeek-V3. That is acceptable only to prove ingestion, search, provenance, and UI workflows. The UI must label it as AI-generated and must not present it as authoritative.

## Why associations stay separate

Free-association norms are not dictionary senses. Mixing them into synonym tables would corrupt lexical meaning and obscure license/attribution differences (especially SWOW’s CC BY-NC-ND terms).

## Why pronunciation stays separate

CMUdict is registered as `SourceType.PRONUNCIATION`. Syllable counts are stored as `WordAttribute` rows with cmudict provenance. They must never be written onto `AssociationRelation`, and they must not overwrite another-open-dictionary `PRONUNCIATION` text attributes.

Derived syllable integers are allowed only when they are a **deterministic, documented transform** of an imported pronunciation source (ARPAbet vowel-nucleus counting). Estimating syllables with an LLM, orthographic hyphenation, or other heuristics is forbidden. Unmatched words stay unavailable.

## Future WordNet / wordset data

A later human-curated source may coexist. Prototype senses can be deprecated via `editorialStatus` without deleting association data. See `future-wordnet-migration.md`.
