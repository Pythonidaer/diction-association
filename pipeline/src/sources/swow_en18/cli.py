from __future__ import annotations

import argparse
import logging

from sources.swow_en18.import_associations import import_swow


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description="Import SWOW-EN18 associations")
    parser.add_argument("--download", action="store_true", help="Download source first")
    parser.add_argument("--limit", type=int, default=None, help="Max source rows to read")
    parser.add_argument(
        "--top-per-cue",
        type=int,
        default=15,
        help="Keep only the strongest N associates per cue (default 15; 0 = all)",
    )
    parser.add_argument(
        "--min-weight",
        type=float,
        default=None,
        help="Skip associates weaker than this R123.Strength",
    )
    args = parser.parse_args()
    top = None if args.top_per_cue == 0 else args.top_per_cue
    path = import_swow(
        download=args.download,
        limit=args.limit,
        top_per_cue=top,
        min_weight=args.min_weight,
    )
    print(f"Report written to {path}")


if __name__ == "__main__":
    main()
