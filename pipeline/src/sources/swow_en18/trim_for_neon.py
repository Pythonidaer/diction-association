"""Reclaim Neon storage by removing association rows and orphan words."""

from __future__ import annotations

import logging

from load.db import connect

logger = logging.getLogger(__name__)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    with connect() as conn:
        assoc = conn.execute('SELECT COUNT(*) AS n FROM "AssociationRelation"').fetchone()[
            "n"
        ]
        logger.info("Deleting %s association relations…", assoc)
        conn.execute('DELETE FROM "AssociationRelation"')
        conn.commit()

        # Words with no senses and no lexical relations are SWOW-only orphans
        deleted = conn.execute(
            """
            DELETE FROM "Word" w
            WHERE NOT EXISTS (SELECT 1 FROM "Sense" s WHERE s."wordId" = w.id)
              AND NOT EXISTS (
                SELECT 1 FROM "LexicalRelation" lr
                WHERE lr."sourceWordId" = w.id OR lr."targetWordId" = w.id
              )
              AND NOT EXISTS (
                SELECT 1 FROM "WordAttribute" a WHERE a."wordId" = w.id
              )
            """
        ).rowcount
        conn.commit()
        logger.info("Deleted %s orphan words", deleted)

        # Mark failed/running SWOW batches
        conn.execute(
            """
            UPDATE "ImportBatch" b
            SET status = 'FAILED'::"ImportStatus",
                "completedAt" = NOW(),
                notes = COALESCE(b.notes,'') || ' [trimmed for Neon size limit]'
            FROM "Source" s
            WHERE b."sourceId" = s.id
              AND s.slug = 'swow-en18'
              AND b.status IN (
                'RUNNING'::"ImportStatus",
                'PARTIAL'::"ImportStatus",
                'COMPLETED'::"ImportStatus"
              )
            """
        )
        conn.commit()

        for table in ["Word", "Sense", "AssociationRelation"]:
            n = conn.execute(f'SELECT COUNT(*) AS n FROM "{table}"').fetchone()["n"]
            logger.info("%s: %s", table, n)


if __name__ == "__main__":
    main()
