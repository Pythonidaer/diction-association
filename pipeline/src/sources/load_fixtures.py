"""Load synthetic fixtures into the database for local UI smoke tests.

These fixtures are NOT the real SWOW or dictionary datasets.
"""

from __future__ import annotations

import logging
import shutil
from pathlib import Path

from config.settings import AOD_DIR, AOD_JSON, SWOW_DIR, SWOW_STRENGTH_FILE, ensure_data_dirs
from sources.another_open_dictionary.import_dictionary import import_dictionary
from sources.swow_en18.import_associations import import_swow

logger = logging.getLogger(__name__)
FIXTURES = Path(__file__).resolve().parents[2] / "tests" / "fixtures"


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    ensure_data_dirs()
    AOD_DIR.mkdir(parents=True, exist_ok=True)
    SWOW_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copy2(FIXTURES / "dictionary_sample.json", AOD_JSON)
    shutil.copy2(FIXTURES / "swow_strength_sample.csv", SWOW_STRENGTH_FILE)
    (AOD_DIR / "download-meta.json").write_text(
        '{"commit":"fixture","checksum":"fixture","note":"TEST FIXTURE — not production data"}',
        encoding="utf-8",
    )
    (SWOW_DIR / "download-meta.json").write_text(
        '{"version":"fixture","checksum":"fixture","note":"TEST FIXTURE — not real SWOW-EN18"}',
        encoding="utf-8",
    )
    logger.warning("Loading TEST FIXTURES only — not production datasets")
    import_dictionary(download=False)
    import_swow(download=False)
    logger.info("Fixture import complete")


if __name__ == "__main__":
    main()
