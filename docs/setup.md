# Setup

## Requirements

- Node.js 20+
- Python 3.9+
- PostgreSQL 16 (Docker Compose provided; Neon for hosted)

## Local application

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

Open http://localhost:3000

## Pipeline

See `import-process.md`. For pronunciation-derived syllables after dictionary words exist:

```bash
cd pipeline && source .venv/bin/activate
python -m sources.download cmudict
python -m sources.cmudict.cli --dry-run
python -m sources.cmudict.cli
```

No Prisma migration is required for CMUdict syllable attributes (`WordAttribute` + `SourceType.PRONUNCIATION` already exist).

## Fixture smoke import (no full dataset download)

After Postgres is up and migrated:

```bash
cd pipeline && source .venv/bin/activate
python -m sources.load_fixtures
```

This loads only synthetic test fixtures labeled as such. It is not SWOW-EN18 or the full dictionary.

## Hosted deployment (blocked until credentials)

### Neon

Provide:

- `DATABASE_URL` (pooled)
- `DIRECT_URL` (direct)

Then run migrations against Neon and set the same vars on Vercel.

### Vercel

Suggested project settings for this monorepo:

- **Root Directory:** `apps/web`
- Install / Build: use repo `vercel.json` (installs from monorepo root so `@diction/database` resolves)
- Framework: Next.js

If install runs only inside `apps/web` without the workspace root, you get `Module not found: Can't resolve '@diction/database'`.

Inject `DATABASE_URL`, `DIRECT_URL`, and `NEXT_PUBLIC_APP_URL`. Do not claim deploy success until this is completed with real credentials.
