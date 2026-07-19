from __future__ import annotations

import argparse
import logging

from sources.human_syllable_review.import_decisions import (
    import_human_syllable_decisions,
)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(
        description="Import approved human syllable review decisions"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Report matches without writing WordAttributes",
    )
    args = parser.parse_args()
    path = import_human_syllable_decisions(dry_run=args.dry_run)
    print(f"Report written to {path}")


if __name__ == "__main__":
    main()
