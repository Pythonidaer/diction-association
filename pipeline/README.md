# Offline ETL pipeline

Python importers for dictionary and association sources.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
pytest

python -m sources.download dictionary
python -m sources.download swow
python -m sources.download cmudict
python -m sources.another_open_dictionary.cli
python -m sources.swow_en18.cli
python -m sources.cmudict.cli --dry-run
python -m sources.cmudict.cli
```

Requires `DATABASE_URL` in the repo-root `.env`. CMUdict writes `SYLLABLE_COUNT` attributes only; see `docs/cmudict-syllables.md`.
