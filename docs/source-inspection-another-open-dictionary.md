# Source inspection: another-open-dictionary

Inspected from https://github.com/ahpxex/another-open-dictionary (public repository).

## Files

- `dictionary_cache.json` — main dataset (~45 MB JSON array)
- `dictionary_cache.example.json` — small sample
- `src/build_cache.py` — LLM generation script
- No `LICENSE` file (GitHub license API 404)

## Format

JSON array of objects.

## Observed fields

Top-level: `word`, `pronunciation` (`primary`, `alternatives`), `grammatical_forms`, `parts_of_speech`, `meanings` (object keyed by POS → sense arrays), `etymology`, `usage_notes`.

Sense objects: `definition`, optional `example`, `usage_notes`, `countable`, `transitive`, optional `synonyms[]`.

## Feature answers

| Question | Finding |
|----------|---------|
| Definitions by POS? | Yes |
| Synonyms? | Yes, inconsistently on some senses |
| Antonyms? | Not observed |
| Syllables? | No |
| Lemmas? | No |
| Prefix/suffix fields? | No |
| Source record IDs? | No |
| Multiple senses? | Yes |
| Multi-word terms? | Not observed in samples |
| Null handling? | Fields omitted when absent |
| Generator | DeepSeek-V3 (upstream README) |
| Download | Git clone or raw `dictionary_cache.json` |
