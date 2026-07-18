from __future__ import annotations

import json
import logging
from collections import defaultdict
from pathlib import Path
from typing import Any

from config.settings import SWOW_DIR, SWOW_STRENGTH_FILE
from load.bulk import insert_rows, insert_words, mark_stale_batches_failed, new_id
from load.db import connect
from load.seed import create_import_batch, ensure_sources, finish_import_batch
from normalize.text import (
    is_multiword,
    is_valid_term,
    normalize_lookup,
    preserve_display_text,
)
from reports.writer import write_report
from sources.download import download_swow_en18, file_checksum
from sources.swow_en18.parse import iter_strength_rows

logger = logging.getLogger(__name__)

FLUSH_EVERY = 5000


def _load_meta() -> dict[str, Any]:
    meta_path = SWOW_DIR / "download-meta.json"
    if meta_path.exists():
        return json.loads(meta_path.read_text(encoding="utf-8"))
    return {}


def import_swow(
    *,
    download: bool = False,
    limit: int | None = None,
    top_per_cue: int | None = 15,
    min_weight: float | None = None,
) -> Path:
    if download or not SWOW_STRENGTH_FILE.exists():
        download_swow_en18()
    if not SWOW_STRENGTH_FILE.exists():
        raise FileNotFoundError(
            f"Missing SWOW strength file: {SWOW_STRENGTH_FILE}. "
            "Download SWOW-EN18 from the research page and extract "
            "strength.SWOW-EN.R123.csv into data/raw/swow-en18/."
        )

    meta = _load_meta()
    checksum = meta.get("checksum") or file_checksum(SWOW_STRENGTH_FILE)

    counts = {
        "read": 0,
        "accepted": 0,
        "rejected": 0,
        "created": 0,
        "updated": 0,
        "skipped": 0,
        "duplicateRelations": 0,
        "matchedTargets": 0,
        "createdTargetWords": 0,
        "unresolvedTargets": 0,
        "invalidTerms": 0,
        "totalCues": 0,
        "totalResponses": 0,
    }
    errors: list[dict[str, Any]] = []
    cues_seen: set[str] = set()
    seen_pairs: set[tuple[str, str]] = set()
    rank_by_cue: dict[str, int] = defaultdict(int)

    with connect() as conn:
        mark_stale_batches_failed(conn)
        sources = ensure_sources(conn)
        source_id = sources["swow-en18"]
        batch_id = create_import_batch(
            conn,
            source_id=source_id,
            source_version="SWOW-EN18",
            source_commit=None,
            source_checksum=checksum,
            notes=(
                f"SWOW-EN18 strength.SWOW-EN.R123.csv (batched; "
                f"top_per_cue={top_per_cue}; min_weight={min_weight})"
            ),
        )
        conn.commit()

        pending_words: list[tuple[str, str, bool]] = []
        pending_assoc: list[dict[str, Any]] = []

        def flush() -> None:
            nonlocal pending_words, pending_assoc
            if not pending_assoc and not pending_words:
                return
            before = conn.execute('SELECT COUNT(*) AS n FROM "Word"').fetchone()["n"]
            word_ids = insert_words(conn, pending_words)
            after = conn.execute('SELECT COUNT(*) AS n FROM "Word"').fetchone()["n"]
            created = max(0, after - before)
            counts["created"] += created
            counts["createdTargetWords"] += created

            rows = []
            for item in pending_assoc:
                cue_id = word_ids.get(item["cue_norm"])
                resp_id = word_ids.get(item["resp_norm"])
                if not cue_id:
                    continue
                rows.append(
                    (
                        new_id(),
                        cue_id,
                        resp_id,
                        item["resp_norm"],
                        None,
                        source_id,
                        batch_id,
                        f"{item['cue_norm']}->{item['resp_norm']}",
                        item["weight"],
                        item["response_count"],
                        item["rank"],
                    )
                )
                if resp_id:
                    counts["matchedTargets"] += 1
                else:
                    counts["unresolvedTargets"] += 1

            insert_rows(
                conn,
                """
                INSERT INTO "AssociationRelation" (
                  id, "sourceWordId", "targetWordId", "targetKey",
                  "unresolvedTargetText", "relationType", "sourceId", "importBatchId",
                  "sourceRecordId", direction, weight, "responseCount", rank,
                  confidence, "createdAt"
                ) VALUES (
                  %s, %s, %s, %s,
                  %s, 'FREE_ASSOCIATION'::"AssociationRelationType", %s, %s,
                  %s, 'CUE_TO_RESPONSE'::"AssociationDirection", %s, %s, %s,
                  NULL, NOW()
                )
                ON CONFLICT ("sourceId", "sourceWordId", "targetKey", "relationType", direction)
                DO UPDATE SET
                  weight = EXCLUDED.weight,
                  "responseCount" = EXCLUDED."responseCount",
                  rank = EXCLUDED.rank,
                  "importBatchId" = EXCLUDED."importBatchId",
                  "targetWordId" = EXCLUDED."targetWordId",
                  "unresolvedTargetText" = EXCLUDED."unresolvedTargetText"
                """,
                rows,
                batch_size=500,
            )
            conn.commit()
            logger.info(
                "Flushed associations: accepted=%s created_words=%s",
                counts["accepted"],
                counts["created"],
            )
            pending_words = []
            pending_assoc = []

        logger.info(
            "SWOW import filters: top_per_cue=%s min_weight=%s limit=%s",
            top_per_cue,
            min_weight,
            limit,
        )

        for index, row, error in iter_strength_rows(SWOW_STRENGTH_FILE):
            counts["read"] += 1
            if limit is not None and counts["read"] > limit:
                counts["read"] -= 1
                break
            if error or row is None:
                counts["rejected"] += 1
                if len(errors) < 50:
                    errors.append({"index": index, "error": error})
                continue

            cue_display = preserve_display_text(row["cue"])
            resp_display = preserve_display_text(row["response"])
            cue_norm = normalize_lookup(cue_display)
            resp_norm = normalize_lookup(resp_display)

            if not is_valid_term(cue_display) or not is_valid_term(resp_display):
                counts["invalidTerms"] += 1
                counts["rejected"] += 1
                continue

            weight = row.get("weight")
            if min_weight is not None and (weight is None or weight < min_weight):
                counts["skipped"] += 1
                continue

            # Strength file is pre-sorted by cue then -strength; rank tracks kept rows.
            if top_per_cue is not None and rank_by_cue[cue_norm] >= top_per_cue:
                counts["skipped"] += 1
                continue

            pair = (cue_norm, resp_norm)
            if pair in seen_pairs:
                counts["duplicateRelations"] += 1
                counts["skipped"] += 1
                continue
            seen_pairs.add(pair)

            cues_seen.add(cue_norm)
            rank_by_cue[cue_norm] += 1

            pending_words.append((cue_norm, cue_display, is_multiword(cue_display)))
            pending_words.append((resp_norm, resp_display, is_multiword(resp_display)))
            pending_assoc.append(
                {
                    "cue_norm": cue_norm,
                    "resp_norm": resp_norm,
                    "weight": weight,
                    "response_count": row.get("response_count"),
                    "rank": rank_by_cue[cue_norm],
                }
            )
            counts["accepted"] += 1
            counts["totalResponses"] += 1

            if len(pending_assoc) >= FLUSH_EVERY:
                flush()

        flush()
        counts["totalCues"] = len(cues_seen)

        dict_words = conn.execute(
            """
            SELECT COUNT(DISTINCT w.id) AS n
            FROM "Word" w
            JOIN "Sense" s ON s."wordId" = w.id
            """
        ).fetchone()
        assoc_words = conn.execute(
            """
            SELECT COUNT(DISTINCT "sourceWordId") AS n
            FROM "AssociationRelation"
            WHERE "sourceId" = %s
            """,
            (source_id,),
        ).fetchone()
        dict_count = (dict_words or {}).get("n") or 0
        assoc_count = (assoc_words or {}).get("n") or 0
        coverage = {
            "dictionaryWordsWithSenses": dict_count,
            "associationCueWords": assoc_count,
            "dictionaryCoveragePct": (
                round(100.0 * assoc_count / dict_count, 2) if dict_count else None
            ),
        }

        status = "COMPLETED" if not errors else "PARTIAL"
        report = write_report(
            "swow-import",
            {
                "source": "swow-en18",
                "contentOrigin": "HUMAN_ELICITED",
                "license": "CC BY-NC-ND 3.0",
                "checksum": checksum,
                **counts,
                **coverage,
                "errorCount": len(errors),
                "errorsSample": errors[:50],
            },
        )
        finish_import_batch(
            conn,
            batch_id,
            status=status,
            counts=counts,
            error_report_path=str(report),
        )
        conn.commit()

    logger.info("SWOW import finished: %s", counts)
    return report
