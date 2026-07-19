from __future__ import annotations

import argparse
import hashlib
import logging
import shutil
import subprocess
import zipfile
from pathlib import Path

import httpx

from config.settings import (
    AOD_DIR,
    AOD_JSON,
    AOD_RAW_URL,
    AOD_REPO_URL,
    SWOW_DIR,
    SWOW_RESEARCH_PAGE,
    SWOW_STRENGTH_FILE,
    SWOW_STRENGTH_NAME_PREFIXES,
    SWOW_ZIP_CANDIDATES,
    ensure_data_dirs,
)
logger = logging.getLogger(__name__)


def file_checksum(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download_another_open_dictionary() -> dict[str, str]:
    ensure_data_dirs()
    AOD_DIR.mkdir(parents=True, exist_ok=True)
    commit = "unknown"

    # Prefer git clone for commit pinning when git is available
    if shutil.which("git"):
        repo_dir = AOD_DIR / "repo"
        if (repo_dir / ".git").exists():
            subprocess.run(["git", "-C", str(repo_dir), "pull", "--ff-only"], check=False)
        else:
            if repo_dir.exists():
                shutil.rmtree(repo_dir)
            subprocess.run(
                ["git", "clone", "--depth", "1", AOD_REPO_URL, str(repo_dir)],
                check=True,
            )
        result = subprocess.run(
            ["git", "-C", str(repo_dir), "rev-parse", "HEAD"],
            check=True,
            capture_output=True,
            text=True,
        )
        commit = result.stdout.strip()
        src = repo_dir / "dictionary_cache.json"
        if not src.exists():
            raise FileNotFoundError(f"dictionary_cache.json missing in clone: {src}")
        shutil.copy2(src, AOD_JSON)
    else:
        logger.info("git unavailable; downloading raw dictionary_cache.json")
        with httpx.stream("GET", AOD_RAW_URL, follow_redirects=True, timeout=120.0) as resp:
            resp.raise_for_status()
            with AOD_JSON.open("wb") as out:
                for chunk in resp.iter_bytes():
                    out.write(chunk)

    checksum = file_checksum(AOD_JSON)
    meta = {"commit": commit, "checksum": checksum, "path": str(AOD_JSON)}
    (AOD_DIR / "download-meta.json").write_text(
        __import__("json").dumps(meta, indent=2), encoding="utf-8"
    )
    logger.info("Downloaded another-open-dictionary commit=%s sha256=%s", commit, checksum)
    return meta


def _extract_swow_zip(zip_path: Path) -> Path | None:
    """Extract R123 strength CSV (dated release names like strength.SWOW-EN.R123.20180827.csv)."""
    with zipfile.ZipFile(zip_path, "r") as zf:
        candidates: list[str] = []
        for name in zf.namelist():
            base = Path(name).name
            if base == "strength.SWOW-EN.R123.csv" or (
                base.startswith("strength.SWOW-EN.R123.") and base.endswith(".csv")
            ):
                candidates.append(name)
        if not candidates:
            # Fallback: any strength R123 file
            for name in zf.namelist():
                base = Path(name).name
                if base.startswith(SWOW_STRENGTH_NAME_PREFIXES[0]) and base.endswith(
                    ".csv"
                ):
                    candidates.append(name)
        if not candidates:
            return None
        # Prefer the lexicographically last dated file if multiple
        name = sorted(candidates)[-1]
        target = SWOW_STRENGTH_FILE
        target.parent.mkdir(parents=True, exist_ok=True)
        with zf.open(name) as src, target.open("wb") as dst:
            shutil.copyfileobj(src, dst)
        logger.info("Extracted %s -> %s", name, target)
        return target


def _download_swow_via_research_form(zip_path: Path) -> str:
    """
    SWOW-EN18 is gated behind the research-page agreement form (POST).
    Submits the non-commercial research acknowledgement with a project name.
    """
    import re

    download_action = "https://smallworldofwords.org/en/project/research/download"
    with httpx.Client(follow_redirects=True, timeout=300.0) as client:
        page = client.get(SWOW_RESEARCH_PAGE)
        page.raise_for_status()
        token_match = re.search(
            r'name="_token"\s+value="([^"]+)"', page.text
        ) or re.search(r'name="_token".*?value="([^"]+)"', page.text, re.S)
        if not token_match:
            raise RuntimeError("Could not find CSRF token on SWOW research page")
        token = token_match.group(1)
        data = {
            "_token": token,
            "name": "Diction Association research prototype",
            "email": "",
            "message": (
                "Non-commercial research/prototype import for local dictionary "
                "association platform. Data will not be redistributed."
            ),
            "dataset": "SWOW-EN18",
        }
        logger.info("Requesting SWOW-EN18 via research download form")
        with client.stream("POST", download_action, data=data) as resp:
            if resp.status_code >= 400:
                raise RuntimeError(
                    f"SWOW form download failed: HTTP {resp.status_code}"
                )
            content_type = resp.headers.get("content-type", "")
            # Some responses redirect to a file URL; stream may be HTML error
            with zip_path.open("wb") as out:
                for chunk in resp.iter_bytes():
                    out.write(chunk)
        if zip_path.stat().st_size < 1_000_000:
            # Likely an HTML error page rather than the 80MB zip
            preview = zip_path.read_text(encoding="utf-8", errors="replace")[:300]
            raise RuntimeError(
                f"SWOW download too small ({zip_path.stat().st_size} bytes); "
                f"content-type={content_type}; preview={preview!r}"
            )
    return download_action


def download_swow_en18() -> dict[str, str]:
    """
    Attempt automated download of SWOW-EN18.

    Official distribution uses a research-page form POST (not a bare zip URL).
    If that fails, place strength.SWOW-EN.R123.csv manually in:
      data/raw/swow-en18/
    after downloading the zip from the research page.
    """
    ensure_data_dirs()
    SWOW_DIR.mkdir(parents=True, exist_ok=True)

    if SWOW_STRENGTH_FILE.exists():
        checksum = file_checksum(SWOW_STRENGTH_FILE)
        meta = {
            "checksum": checksum,
            "path": str(SWOW_STRENGTH_FILE),
            "source": "local",
            "version": "SWOW-EN18",
            "researchPage": SWOW_RESEARCH_PAGE,
        }
        (SWOW_DIR / "download-meta.json").write_text(
            __import__("json").dumps(meta, indent=2), encoding="utf-8"
        )
        logger.info("Using existing SWOW strength file sha256=%s", checksum)
        return meta

    zip_path = SWOW_DIR / "SWOW-EN18.zip"
    last_error: Exception | None = None

    # Preferred: research form POST
    try:
        source = _download_swow_via_research_form(zip_path)
        extracted = _extract_swow_zip(zip_path)
        if extracted is None:
            raise FileNotFoundError(
                "strength.SWOW-EN.R123.csv not found inside downloaded zip"
            )
        checksum = file_checksum(extracted)
        meta = {
            "checksum": checksum,
            "path": str(extracted),
            "source": source,
            "version": "SWOW-EN18",
            "researchPage": SWOW_RESEARCH_PAGE,
        }
        (SWOW_DIR / "download-meta.json").write_text(
            __import__("json").dumps(meta, indent=2), encoding="utf-8"
        )
        logger.info("Downloaded SWOW-EN18 sha256=%s", checksum)
        return meta
    except Exception as exc:  # noqa: BLE001
        last_error = exc
        logger.warning("SWOW form download failed: %s", exc)

    for url in SWOW_ZIP_CANDIDATES:
        try:
            logger.info("Trying SWOW download: %s", url)
            with httpx.stream("GET", url, follow_redirects=True, timeout=180.0) as resp:
                if resp.status_code >= 400:
                    last_error = RuntimeError(f"{url} -> HTTP {resp.status_code}")
                    continue
                with zip_path.open("wb") as out:
                    for chunk in resp.iter_bytes():
                        out.write(chunk)
            extracted = _extract_swow_zip(zip_path)
            if extracted is None:
                last_error = FileNotFoundError(
                    "strength.SWOW-EN.R123.csv not found inside zip"
                )
                continue
            checksum = file_checksum(extracted)
            meta = {
                "checksum": checksum,
                "path": str(extracted),
                "source": url,
                "version": "SWOW-EN18",
                "researchPage": SWOW_RESEARCH_PAGE,
            }
            (SWOW_DIR / "download-meta.json").write_text(
                __import__("json").dumps(meta, indent=2), encoding="utf-8"
            )
            logger.info("Downloaded SWOW-EN18 sha256=%s", checksum)
            return meta
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            continue

    raise RuntimeError(
        "Could not download SWOW-EN18 automatically. "
        f"Download the English zip from {SWOW_RESEARCH_PAGE}, extract "
        f"strength.SWOW-EN.R123.csv into {SWOW_DIR}/, then re-run. "
        f"Last error: {last_error}"
    )


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description="Download pinned source datasets")
    parser.add_argument(
        "dataset",
        choices=["dictionary", "swow", "cmudict", "all"],
        help="Which dataset to download",
    )
    args = parser.parse_args()
    if args.dataset in {"dictionary", "all"}:
        download_another_open_dictionary()
    if args.dataset in {"swow", "all"}:
        download_swow_en18()
    if args.dataset in {"cmudict", "all"}:
        from sources.cmudict.download import download_cmudict

        download_cmudict()


if __name__ == "__main__":
    main()
