from __future__ import annotations

import argparse
import logging

from sources.cmudict.import_cmudict import import_cmudict


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(
        description="Import CMUdict-derived SYLLABLE_COUNT WordAttributes"
    )
    parser.add_argument("--download", action="store_true", help="Download pinned source first")
    parser.add_argument("--limit", type=int, default=None, help="Max source lines to read")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Parse + match against Word table; write report without mutating attributes",
    )
    parser.add_argument(
        "--create-missing-words",
        action="store_true",
        help="Create Word rows for CMU-only headwords (off by default)",
    )
    args = parser.parse_args()
    path = import_cmudict(
        download=args.download,
        limit=args.limit,
        dry_run=args.dry_run,
        create_missing_words=args.create_missing_words,
    )
    print(f"Report written to {path}")


if __name__ == "__main__":
    main()
