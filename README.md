# Diction Association

Source-traceable English dictionary and word-association platform.

This is **not** an AI-generated dictionary product. The application never invents definitions, synonyms, antonyms, or associations with an LLM. Phase 1 imports:

1. **another-open-dictionary** — AI-generated prototype definitions (DeepSeek-V3 upstream)
2. **SWOW-EN18** (**S**mall **W**orld **o**f **W**ords, English 2018 release) — human-elicited free associations (CC BY-NC-ND 3.0)
3. **CMU Pronouncing Dictionary (cmudict)** — human-curated pronunciations (2-clause BSD); syllable counts are deterministically derived from ARPAbet vowel nuclei and stored as `WordAttribute` (`SYLLABLE_COUNT`)

## Current imported counts

| Dataset | Count | Notes |
|---------|------:|-------|
| Dictionary words | **24,761** | Headwords with at least one imported sense |
| Associations | **183,240** | SWOW cue→response pairs (top 15 per cue; Neon free-tier size limit) |

Total `Word` rows may be higher (~37k) because association responses and synonym targets create word records without dictionary senses.

## Prototype limitations

- Dictionary content is AI-generated and must be labeled as such
- No antonyms or lemmas in the prototype dictionary source
- Syllable counts come from CMUdict when a headword matches; unmatched words stay unavailable (no estimates)
- Multi-word CMUdict coverage is limited
- SWOW data cannot be redistributed or used commercially without permission
- Full SWOW R123 strength file exceeds Neon free **512 MB**; import defaults to `--top-per-cue 15`
- WordNet / wordset migration is documented but not implemented

## Nice to have / future UI

- **Lemma search** — a lemma is the dictionary citation form of a word (e.g. *run* for *runs* / *ran*). Schema supports `WordAttribute` `LEMMA`, but no Phase 1 source provides lemmas, so the search field is hidden until a lemma-bearing source (e.g. WordNet/wordset) is imported.
- **Source filter** — hidden for now (few sources); still accepted as `?source=…`. See the form inventory in [docs/search-behavior.md](docs/search-behavior.md).
- Dedicated starts-with / ends-with / contains fields were removed from the search form in favor of `q` wildcards (`a*`, `*ing`, `*phon*`); query-param API support remains.

## Architecture

- `apps/web` — Next.js App Router UI + API
- `packages/database` — Prisma schema / client
- `packages/shared` — shared enums/types
- `pipeline/` — offline Python ETL
- `docs/` — architecture, provenance, sources, setup

See [docs/architecture.md](docs/architecture.md).

## Quick start

```bash
cp .env.example .env
docker compose up -d          # requires Docker
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

Pipeline import:

```bash
cd pipeline
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
python -m sources.download all
python -m sources.another_open_dictionary.cli
python -m sources.swow_en18.cli
python -m sources.cmudict.cli --dry-run   # review coverage report first
python -m sources.cmudict.cli            # write SYLLABLE_COUNT attributes
```

See [docs/cmudict-syllables.md](docs/cmudict-syllables.md) for the syllable algorithm and provenance rules.

If SWOW auto-download fails, download **SWOW-EN18** from
https://smallworldofwords.org/en/project/research and place
`strength.SWOW-EN.R123.csv` in `data/raw/swow-en18/`.

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start Next.js |
| `npm run build` | Build packages + web |
| `npm test` | Web unit tests |
| `npm run db:migrate` | Prisma migrate |
| `cd pipeline && pytest` | Pipeline tests |

## Environment

See `.env.example`:

- `DATABASE_URL`
- `DIRECT_URL`
- `NEXT_PUBLIC_APP_URL`

## Deployment

Designed for **Vercel** + **Neon**.

Vercel settings that matter for this monorepo:

- **Root Directory:** `apps/web`
- Install / build commands come from `vercel.json` (they `cd` to the repo root so workspaces resolve)
- Env vars: `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_APP_URL`

## License

Application code: MIT (see `LICENSE`).

Upstream datasets retain their own licenses — especially SWOW-EN18 (CC BY-NC-ND 3.0). Raw SWOW files are not stored in git.
