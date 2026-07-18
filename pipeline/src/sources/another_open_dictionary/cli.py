from __future__ import annotations

import argparse
import logging

from sources.another_open_dictionary.import_dictionary import import_dictionary


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description="Import another-open-dictionary")
    parser.add_argument("--download", action="store_true", help="Download source first")
    parser.add_argument("--limit", type=int, default=None, help="Max entries to import")
    args = parser.parse_args()
    path = import_dictionary(download=args.download, limit=args.limit)
    print(f"Report written to {path}")


if __name__ == "__main__":
    main()
