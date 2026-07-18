from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[3]
load_dotenv(ROOT / ".env")

DATA_DIR = ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
REPORTS_DIR = DATA_DIR / "reports"

AOD_DIR = RAW_DIR / "another-open-dictionary"
AOD_JSON = AOD_DIR / "dictionary_cache.json"
AOD_REPO_URL = "https://github.com/ahpxex/another-open-dictionary.git"
AOD_RAW_URL = (
    "https://raw.githubusercontent.com/ahpxex/another-open-dictionary/"
    "main/dictionary_cache.json"
)

SWOW_DIR = RAW_DIR / "swow-en18"
# Canonical local path used by the importer (copied from the dated release file).
SWOW_STRENGTH_FILE = SWOW_DIR / "strength.SWOW-EN.R123.csv"
SWOW_RESEARCH_PAGE = "https://smallworldofwords.org/en/project/research"
# Official zip is linked from the research page form POST, not a bare URL.
# Prefer placing the extracted file manually if automated download fails.
SWOW_ZIP_CANDIDATES = [
    "https://smallworldofwords.org/data/SWOW-EN18.zip",
    "https://smallworldofwords.org/project/data/SWOW-EN18.zip",
]
SWOW_STRENGTH_NAME_PREFIXES = (
    "strength.SWOW-EN.R123",
    "strength.SWOW-EN.R123.csv",
)

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://diction:diction@localhost:5432/diction?schema=public",
)


def ensure_data_dirs() -> None:
    for path in (RAW_DIR, PROCESSED_DIR, REPORTS_DIR, AOD_DIR, SWOW_DIR):
        path.mkdir(parents=True, exist_ok=True)
