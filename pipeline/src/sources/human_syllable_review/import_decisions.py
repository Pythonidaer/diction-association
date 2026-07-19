from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from config.settings import DATA_DIR, ROOT
from load.bulk import insert_rows, mark_stale_batches_failed, new_id
from load.db import connect
from load.seed import create_import_batch, ensure_sources, finish_import_batch
from reports.writer import write_report

logger = logging.getLogger(__name__)

DECISIONS_PATH = DATA_DIR / "review" / "syllable-decisions.json"
SOURCE_SLUG = "human-syllable-review"


def _load_approved(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        raise FileNotFoundError(
            f"Missing review decisions file: {path}. "
            "Approve rows on /review/syllables first."
        )
    payload = json.loads(path.read_text(encoding="utf-8"))
    decisions = payload.get("decisions") or {}
    approved: list[dict[str, Any]] = []
    for key, row in decisions.items():
        if not isinstance(row, dict):
            continue
        if row.get("status") != "approved":
            continue
        syllables = row.get("syllables")
        if syllables is None or not isinstance(syllables, (int, float)):
            continue
        if int(syllables) < 1:
            continue
        normalized = (row.get("normalizedText") or key).strip().lower()
        if not normalized:
            continue
        approved.append(
            {
                "normalizedText": normalized,
                "displayText": row.get("displayText") or normalized,
                "syllables": int(syllables),
                "notes": (row.get("notes") or "").strip(),
                "bucket": row.get("bucket") or "dictionary",
            }
        )
    return approved


def import_human_syllable_decisions(
    *,
    path: Path | None = None,
    dry_run: bool = False,
) -> Path:
    decisions_path = path or DECISIONS_PATH
    approved = _load_approved(decisions_path)

    with connect() as conn:
        norms = [r["normalizedText"] for r in approved]
        word_rows = []
        if norms:
            word_rows = conn.execute(
                'SELECT id, "normalizedText" FROM "Word" WHERE "normalizedText" = ANY(%s)',
                (norms,),
            ).fetchall()
        word_ids = {r["normalizedText"]: r["id"] for r in word_rows}

        matched = [r for r in approved if r["normalizedText"] in word_ids]
        unmatched = [r for r in approved if r["normalizedText"] not in word_ids]

        if dry_run:
            report = write_report(
                "human-syllable-review-dry-run",
                {
                    "source": SOURCE_SLUG,
                    "dryRun": True,
                    "decisionsPath": str(decisions_path.relative_to(ROOT)),
                    "approvedInFile": len(approved),
                    "matchedWords": len(matched),
                    "unmatchedWords": len(unmatched),
                    "unmatchedExamples": [r["normalizedText"] for r in unmatched[:20]],
                    "matchedExamples": [
                        {
                            "normalizedText": r["normalizedText"],
                            "syllables": r["syllables"],
                            "notes": r["notes"],
                        }
                        for r in matched[:20]
                    ],
                },
            )
            return report

        mark_stale_batches_failed(conn)
        sources = ensure_sources(conn)
        source_id = sources[SOURCE_SLUG]
        notes_sample = "; ".join(
            f"{r['normalizedText']}={r['syllables']}"
            + (f" ({r['notes']})" if r["notes"] else "")
            for r in matched[:30]
        )
        batch_id = create_import_batch(
            conn,
            source_id=source_id,
            source_version="review-queue",
            source_commit=None,
            source_checksum=None,
            notes=f"Human review import: {notes_sample}",
        )
        conn.commit()

        existing = {
            row["sourceRecordId"]: row["numericValue"]
            for row in conn.execute(
                """
                SELECT "sourceRecordId", "numericValue"
                FROM "WordAttribute"
                WHERE "sourceId" = %s AND "attributeType" = 'SYLLABLE_COUNT'
                """,
                (source_id,),
            ).fetchall()
            if row["sourceRecordId"]
        }

        created = 0
        updated = 0
        skipped = 0
        attr_rows: list[tuple[Any, ...]] = []
        for row in matched:
            sid = row["normalizedText"]
            word_id = word_ids[sid]
            prev = existing.get(sid)
            if prev is not None and float(prev) == float(row["syllables"]):
                skipped += 1
                continue
            if prev is not None:
                updated += 1
            else:
                created += 1
            attr_rows.append(
                (
                    new_id(),
                    word_id,
                    "SYLLABLE_COUNT",
                    row["notes"] or None,
                    float(row["syllables"]),
                    source_id,
                    batch_id,
                    sid,
                )
            )

        insert_rows(
            conn,
            """
            INSERT INTO "WordAttribute" (
              id, "wordId", "attributeType", "textValue", "numericValue",
              "sourceId", "importBatchId", "sourceRecordId"
            ) VALUES (%s, %s, %s::"AttributeType", %s, %s, %s, %s, %s)
            ON CONFLICT ("wordId", "attributeType", "sourceId", "sourceRecordId")
            DO UPDATE SET
              "numericValue" = EXCLUDED."numericValue",
              "textValue" = EXCLUDED."textValue",
              "importBatchId" = EXCLUDED."importBatchId"
            """,
            attr_rows,
            batch_size=200,
        )
        conn.commit()

        counts = {
            "read": len(approved),
            "accepted": len(matched),
            "rejected": len(unmatched),
            "created": created,
            "updated": updated,
            "skipped": skipped,
        }
        report = write_report(
            "human-syllable-review-import",
            {
                "source": SOURCE_SLUG,
                "dryRun": False,
                "decisionsPath": str(decisions_path.relative_to(ROOT)),
                "importBatchId": batch_id,
                "approvedInFile": len(approved),
                "matchedWords": len(matched),
                "unmatchedWords": len(unmatched),
                "unmatchedExamples": [r["normalizedText"] for r in unmatched[:20]],
                "attributesCreated": created,
                "attributesUpdated": updated,
                "attributesSkipped": skipped,
                "imported": [
                    {
                        "normalizedText": r["normalizedText"],
                        "syllables": r["syllables"],
                        "notes": r["notes"],
                    }
                    for r in matched
                ],
            },
        )
        finish_import_batch(
            conn,
            batch_id,
            status="COMPLETED" if not unmatched else "PARTIAL",
            counts=counts,
            error_report_path=str(report),
        )
        conn.commit()
        logger.info(
            "Human syllable review import: created=%s updated=%s skipped=%s unmatched=%s",
            created,
            updated,
            skipped,
            len(unmatched),
        )
        return report
