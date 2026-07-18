# Offline ETL pipeline

Python importers for dictionary and association sources.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
pytest

python -m sources.download dictionary
python -m sources.download swow
python -m sources.another_open_dictionary.cli
python -m sources.swow_en18.cli
```

Requires `DATABASE_URL` in the repo-root `.env`.
