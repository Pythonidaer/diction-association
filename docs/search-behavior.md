# Search behavior

This document describes search **modes**, the **homepage /search form** (shown vs hidden fields), and query-param behavior that still works when fields are hidden from the UI.

## Form fields (UI inventory)

### Shown

| Field | Param(s) | Options / input | Purpose | Expected outcome |
|-------|----------|-----------------|---------|------------------|
| **Search** | `q` | Free text. Wildcards: plain `party` (substring), `a*` (starts with), `*ing` (ends with), `*phon*` (contains) | Primary spelling / text needle | Expands into orthographic filters on `Word.normalizedText` (WORD) or into cue/response text (ASSOCIATION). Bare `a` ≠ Browse letter A (Browse is prefix-only). |
| **Mode** | `mode` | `WORD`, `DEFINITION`, `SYNONYM`, `ANTONYM`, `ASSOCIATION`, `ALL` (`LEMMA` omitted from UI) | Chooses which index / relation table to query | See [Modes](#modes). Empty / invalid → `WORD`. |
| **Part of speech** | `partOfSpeech` | Dropdown: empty (any), `n`, `v`, `adj`, `adv`, `pron`, `prep`, `conj`, `interj`, `det`, `art`, `num`, `other` | Require at least one sense with that POS code | Words without a matching sense drop out. Result cards show a **matching** sense snippet (not an arbitrary first sense). Names like `noun` / `verb` also accepted via query param. |
| **Syllables** | `syllables`, `syllablesMin`, `syllablesMax` | One row: exact **or** min–max (integers ≥ 1) | Filter by imported `SYLLABLE_COUNT` | Exact wins over range. `min > max` → no rows. Words with no syllable attribute never match. In ASSOCIATION mode, syllables apply to the **displayed** associate, not only the cue that matched spelling. |

### Hidden from the form (API / future UI still supported)

| Field | Param(s) | Options / values | Purpose | Expected outcome | Why hidden |
|-------|----------|------------------|---------|------------------|------------|
| **Source** | `source` | `another-open-dictionary`, `swow-en18` (empty = any) | Narrow hits to one imported Source slug | WORD/DEFINITION/etc.: filters **senses** by dictionary source. ASSOCIATION: filters **association** rows by association source. Syllable facts may still come from `cmudict` / `human-syllable-review` — source does **not** require one Source to own both definition and syllables. | Only two content sources today; “Any” is the useful default. Still works as `?source=…`. |
| **Lemma** | `lemma` or `mode=LEMMA` | Free text (citation form) | Match `WordAttribute` `LEMMA` | Empty results until a lemma-bearing source is imported. | No Phase 1 lemmas. |
| **Starts with** | `startsWith` | Orthographic prefix string | Prefix filter on `normalizedText` | Same as typing `prefix*` in Search. | Covered by `q` wildcards. |
| **Ends with** | `endsWith` | Orthographic suffix string | Suffix filter | Same as `*suffix` in Search. | Covered by `q` wildcards. |
| **Contains** | `contains` | Orthographic substring | Contains filter | Same as `*needle*` or plain substring `q`. | Covered by `q` wildcards. |

Normalizer-only POS codes **not** offered in the UI (zero imported senses today): `aux`, `mod`, `part`. They remain valid if present later.

## Browse form fields

Same POS dropdown and compact syllables control as Search. Source slug is hidden (still accepted as `?source=…`).

| Field | Param(s) | Options / input | Purpose | Expected outcome |
|-------|----------|-----------------|---------|------------------|
| **Letter** | `letter` | Single character A–Z (also letter-nav links) | Prefix browse | Words whose `normalizedText` starts with that letter (same as Search `a*`). |
| **Part of speech** | `partOfSpeech` | Same dropdown as Search | Require a matching sense POS | Words without that POS drop out; snippet uses a matching sense when possible. |
| **Associations** | `hasAssociations` | empty / `yes` / `no` | Presence of association rows | `yes` = has ≥1 association; `no` = none. |
| **Syllables** | `syllables`, `syllablesMin`, `syllablesMax` | exact **or** min–max | Same syllable attribute filter as Search | Exact wins; no attribute → no match. |
| **Source** *(hidden)* | `source` | e.g. `another-open-dictionary` | Filter senses by Source slug | Same semantics as Search `source`. |

## Modes

| Mode | Behavior |
|------|----------|
| `WORD` | Match `Word.normalizedText` |
| `DEFINITION` | Substring match on sense definitions |
| `SYNONYM` / `ANTONYM` | LexicalRelation lookup |
| `LEMMA` | WordAttribute `LEMMA` (empty for Phase 1 dictionary; hidden from form) |
| `ASSOCIATION` | AssociationRelation cue/response lookup |
| `ALL` | Word matches plus a capped association sample |

## Spelling patterns

`startsWith`, `endsWith`, and `contains` are orthographic filters on `normalizedText`. They are **not** morphological prefix/suffix analyses.

| Query in `q` | Meaning |
|--------------|---------|
| `party` | substring / contains (default) |
| `a*` | starts with `a` — same idea as Browse → letter A |
| `*ing` | ends with `ing` |
| `*phon*` | contains `phon` |

Browse letter links use prefix match only; they are not the same as typing a bare letter into Search.

### Association mode + syllables

In `ASSOCIATION` mode, spelling matches the cue **or** response side of a relation. Syllable filters apply to the **displayed** word (the associate shown in results), not only the side that matched the spelling query. That way `a*` + exact syllables `1` does not surface multi-syllable responses merely because the cue was monosyllabic.

## Syllable filters

| Param | Behavior |
|-------|----------|
| `syllables` | Exact `WordAttribute` `SYLLABLE_COUNT.numericValue` (any matching pronunciation variant) |
| `syllablesMin` | `numericValue >= N` |
| `syllablesMax` | `numericValue <= N` |

Exact `syllables` takes precedence over min/max when all are supplied. If `syllablesMin > syllablesMax`, the query is treated as contradictory and returns no rows.

Syllable constraints **combine** with spelling filters, `partOfSpeech`, optional `source`, and `q`. Results are distinct Word rows (multiple CMUdict variants do not duplicate a word).

## Match reasons

API/UI results include `matchType` and optional `matchedFrom` / `associationWeight` so lexical and associative hits are never conflated silently.

## Empty data

Syllable and lemma filters return empty results when no attributes exist. Antonym mode returns empty for the prototype dictionary source. Unmatched CMUdict coverage leaves syllable count unavailable on the word page — never a fabricated zero.
