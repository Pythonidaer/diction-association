from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path

import httpx

from config.settings import (
    CMUDICT_DICT_URL,
    CMUDICT_DIR,
    CMUDICT_FILE,
    CMUDICT_IMPORTER_VERSION,
    CMUDICT_LICENSE_FILE,
    CMUDICT_LICENSE_URL,
    CMUDICT_PINNED_COMMIT,
    CMUDICT_REPO_URL,
    ensure_data_dirs,
)
from sources.download import file_checksum

logger = logging.getLogger(__name__)


def _write_meta(meta: dict) -> Path:
    path = CMUDICT_DIR / "download-meta.json"
    path.write_text(json.dumps(meta, indent=2, sort_keys=True), encoding="utf-8")
    return path


def download_cmudict(*, force: bool = False) -> dict:
    """
    Download the pinned cmudict.dict (+ LICENSE) into data/raw/cmudict/.

    Pins commit CMUDICT_PINNED_COMMIT. Does not use a live pronunciation API.
    """
    ensure_data_dirs()
    CMUDICT_DIR.mkdir(parents=True, exist_ok=True)

    if CMUDICT_FILE.exists() and not force:
        meta_path = CMUDICT_DIR / "download-meta.json"
        if meta_path.exists():
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            if meta.get("commit") == CMUDICT_PINNED_COMMIT and meta.get("checksum"):
                logger.info(
                    "Using existing CMUdict commit=%s sha256=%s",
                    meta["commit"],
                    meta["checksum"],
                )
                return meta

    downloaded_at = datetime.now(timezone.utc).isoformat()
    logger.info("Downloading CMUdict dict from %s", CMUDICT_DICT_URL)
    with httpx.stream("GET", CMUDICT_DICT_URL, follow_redirects=True, timeout=120.0) as resp:
        resp.raise_for_status()
        with CMUDICT_FILE.open("wb") as out:
            for chunk in resp.iter_bytes():
                out.write(chunk)

    logger.info("Downloading CMUdict LICENSE from %s", CMUDICT_LICENSE_URL)
    license_resp = httpx.get(CMUDICT_LICENSE_URL, follow_redirects=True, timeout=60.0)
    license_resp.raise_for_status()
    CMUDICT_LICENSE_FILE.write_bytes(license_resp.content)

    checksum = file_checksum(CMUDICT_FILE)
    meta = {
        "commit": CMUDICT_PINNED_COMMIT,
        "checksum": checksum,
        "downloadedAt": downloaded_at,
        "downloadUrl": CMUDICT_DICT_URL,
        "licenseUrl": CMUDICT_LICENSE_URL,
        "licenseName": "2-clause BSD (Carnegie Mellon University)",
        "path": str(CMUDICT_FILE),
        "licensePath": str(CMUDICT_LICENSE_FILE),
        "repositoryUrl": CMUDICT_REPO_URL,
        "importerVersion": CMUDICT_IMPORTER_VERSION,
        "sourceFile": "cmudict.dict",
    }
    _write_meta(meta)
    logger.info("Downloaded CMUdict commit=%s sha256=%s", CMUDICT_PINNED_COMMIT, checksum)
    return meta


def load_download_meta() -> dict:
    meta_path = CMUDICT_DIR / "download-meta.json"
    if meta_path.exists():
        return json.loads(meta_path.read_text(encoding="utf-8"))
    return {}
