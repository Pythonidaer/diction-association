# CMUdict syllable derivation

## Source

| Field | Value |
|-------|-------|
| Slug | `cmudict` |
| Type | `PRONUNCIATION` |
| Repository | https://github.com/cmusphinx/cmudict |
| Homepage | http://www.speech.cs.cmu.edu/cgi-bin/cmudict |
| License | 2-clause BSD (Carnegie Mellon University) |
| Content origin | `HUMAN_CURATED` |
| Pinned file | `cmudict.dict` at a recorded git commit (see `download-meta.json`) |

CMUdict is a **separate pronunciation source**. It does not replace dictionary senses from another-open-dictionary, and it does not provide association data.

## Syllable algorithm

CMUdict does **not** ship an integer syllable field. This platform derives `WordAttribute` rows with `attributeType = SYLLABLE_COUNT` by counting ARPAbet **vowel nuclei that carry an explicit stress digit** `0`, `1`, or `2`.

Accepted vowel bases (closed set):

`AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW`

Examples:

| Pronunciation | Count |
|---------------|------:|
| `W AO1 T ER0` | 2 |
| `K AE1 T` | 1 |
| `AH0` | 1 |

Invalid or unrecognized phones (consonants with digits, vowels without stress, unknown symbols) are not counted. Records with zero countable nuclei are rejected as malformed.

Implementation: `pipeline/src/sources/cmudict/syllables.py`.

## Alternate pronunciations

Headwords may appear as a primary entry (`water`) and numbered variants (`water(2)`, historically also `water(1)`). Each line becomes its own `sourceRecordId`. If variants disagree on syllable count, **all counts are retained**.

- **Search/filter:** a word matches when *any* imported variant has the requested count/range.
- **Display:** prefer the unnumbered primary `sourceRecordId`; otherwise the lowest numbered variant. The UI may note that alternate pronunciations exist.

## Coverage limitations

- Matching uses `normalize_lookup` against existing `Word.normalizedText` only.
- CMU-only headwords do **not** create Word rows by default.
- Multi-word dictionary entries rarely appear in CMUdict; expect near-zero multi-word coverage.
- Unmatched words remain without syllable attributes — no LLM, spelling heuristic, or hyphenation fallback.

## Provenance

Each `SYLLABLE_COUNT` attribute references:

- `sourceId` → cmudict Source
- `importBatchId` → import run (checksum + commit recorded)
- `sourceRecordId` → exact CMUdict head token

another-open-dictionary `PRONUNCIATION` text attributes are never overwritten or merged with CMUdict rows.
