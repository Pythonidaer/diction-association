# Future WordNet / wordset migration

## Not in Phase 1

Replacing the prototype dictionary with `wordset-dictionary` (WordNet-derived) is intentionally deferred.

## Compatibility

The current schema already uses:

- Sense-oriented definitions with POS
- Separate lexical relations that can later gain sense-level FKs
- Source + import batch provenance
- `editorialStatus` for deprecating prototype senses

## Planned strategy

1. Register `wordset-dictionary` as a new `Source` with `HUMAN_CURATED`.
2. Import senses and relations under a new `ImportBatch`.
3. Prefer human-curated senses in API/UI when both exist (source priority rule).
4. Keep SWOW associations unchanged.
5. Mark another-open-dictionary senses `DEPRECATED` or hide them behind an explicit prototype flag rather than hard-deleting history.

## Sense-level upgrades

When the future source supports reliable sense IDs, populate `LexicalRelation.sourceSenseId` / `targetSenseId`. Phase 1 synonym links remain word-level because the prototype source lacks stable sense identifiers.
