# Import process

## Prerequisites

1. PostgreSQL running (Docker Compose or Neon)
2. Root `.env` with `DATABASE_URL` and `DIRECT_URL`
3. Node deps installed; Prisma migrated
4. Python 3.9+ with pipeline deps

## Commands

```bash
# Database
cp .env.example .env
docker compose up -d   # if Docker is available
npm install
npm run db:generate
npm run db:migrate

# Python pipeline
cd pipeline
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

# Download sources
python -m sources.download dictionary
python -m sources.download swow
# If SWOW auto-download fails, manually place strength.SWOW-EN.R123.csv in
# ../data/raw/swow-en18/ after fetching the zip from the research page.

# Import
python -m sources.another_open_dictionary.cli --download
python -m sources.swow_en18.cli --download

# Optional smoke imports
python -m sources.another_open_dictionary.cli --limit 100
python -m sources.swow_en18.cli --limit 1000
```

## Determinism

- Checksums and commit SHAs recorded on `ImportBatch`
- Upserts keyed by natural unique constraints
- Re-running an import updates in place rather than duplicating rows
- Reports written under `data/reports/`

## SWOW redistribution warning

Do not commit SWOW raw/processed files. They are gitignored. Test fixtures are synthetic.
