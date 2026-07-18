# Source registry

## another-open-dictionary

| Field | Value |
|-------|-------|
| Slug | `another-open-dictionary` |
| Type | `DICTIONARY` |
| Repository | https://github.com/ahpxex/another-open-dictionary |
| Format | JSON array (`dictionary_cache.json`, ~45 MB) |
| License | **No LICENSE file** in the repository (public unlicensed repo) |
| Content origin | `AI_GENERATED` (DeepSeek-V3 per upstream README) |
| Access | Git clone or raw GitHub download; no registration |
| Fields | `word`, `pronunciation`, `grammatical_forms`, `parts_of_speech`, `meanings` (by POS), optional sense `synonyms`, `etymology`, `usage_notes` |
| Missing | antonyms, syllables, lemmas, prefixes/suffixes, source record IDs |
| Notes | Prototype only; must be labeled AI-generated in UI |

## SWOW-EN18

| Field | Value |
|-------|-------|
| Slug | `swow-en18` |
| Type | `ASSOCIATION` |
| Homepage | https://smallworldofwords.org/en/project/research |
| Processing repo | https://github.com/SimonDeDeyne/SWOWEN-2018 (scripts only; data not redistributed) |
| Import file | `strength.SWOW-EN.R123.csv` (tab-delimited) |
| Columns | `cue`, `response`, `R123`, `N`, `R123.Strength` |
| License | **CC BY-NC-ND 3.0** — personal/research use; no redistribution; no commercial use without permission |
| Content origin | `HUMAN_ELICITED` |
| Access | Direct download from research page; no registration |
| Scale | 12,292 cues; R100 balanced file = 100 participants × up to 3 responses |
| Relation type stored | `FREE_ASSOCIATION` with direction `CUE_TO_RESPONSE` |
| Weight | `R123.Strength` = P(response \| cue) over R1+R2+R3 |
| Citation | De Deyne et al. (2019), Behavior Research Methods |

### License compliance in this repo

- Raw SWOW files are gitignored under `data/raw/swow-en18/`.
- Only tiny synthetic fixtures are committed under `pipeline/tests/fixtures/`.
- Do not publish or redistribute SWOW extracts in this repository.
