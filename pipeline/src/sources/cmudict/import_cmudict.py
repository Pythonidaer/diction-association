from __future__ import annotations

import logging
from collections import defaultdict
from pathlib import Path
from typing import Any

from config.settings import (
    CMUDICT_FILE,
    CMUDICT_IMPORTER_VERSION,
    CMUDICT_PINNED_COMMIT,
)
from load.bulk import insert_rows, mark_stale_batches_failed, new_id
from load.db import connect
from load.seed import create_import_batch, ensure_sources, finish_import_batch
from normalize.text import is_multiword, normalize_lookup
from reports.writer import write_report
from sources.cmudict.download import download_cmudict, load_download_meta
from sources.cmudict.parse import iter_cmudict
from sources.cmudict.syllables import count_syllables
from sources.download import file_checksum

logger = logging.getLogger(__name__)


def _coverage(
    matched_norms: set[str],
    word_meta: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    sense_words = {
        n for n, meta in word_meta.items() if meta.get("hasSense")
    }
    single = {n for n, meta in word_meta.items() if not meta.get("isMultiword")}
    multi = {n for n, meta in word_meta.items() if meta.get("isMultiword")}
    return {
        "dictionaryWordCoverage": {
            "matched": len(matched_norms & sense_words),
            "total": len(sense_words),
        },
        "singleWordCoverage": {
            "matched": len(matched_norms & single),
            "total": len(single),
        },
        "multiWordCoverage": {
            "matched": len(matched_norms & multi),
            "total": len(multi),
        },
    }


def prepare_cmudict_records(
    path: Path,
    *,
    limit: int | None = None,
) -> dict[str, Any]:
    """Parse CMUdict and classify records (no DB writes)."""
    counts = {
        "rawLinesRead": 0,
        "skippedBlankOrComment": 0,
        "validPronunciationRecords": 0,
        "malformedRecords": 0,
        "duplicateRecords": 0,
        "numberedVariants": 0,
        "zeroSyllableRecords": 0,
    }
    malformed: list[dict[str, Any]] = []
    records_by_id: dict[str, dict[str, Any]] = {}
    duplicate_examples: list[str] = []

    for record, issue, skipped in iter_cmudict(path):
        counts["rawLinesRead"] += 1
        if limit is not None and counts["rawLinesRead"] > limit:
            counts["rawLinesRead"] -= 1
            break
        if skipped:
            counts["skippedBlankOrComment"] += 1
            continue
        if issue or record is None:
            counts["malformedRecords"] += 1
            if len(malformed) < 25:
                malformed.append(
                    {
                        "lineNumber": issue.line_number if issue else None,
                        "raw": (issue.raw_line if issue else "")[:200],
                        "reason": issue.reason if issue else "unknown",
                    }
                )
            continue

        syllables = count_syllables(list(record.phones))
        if syllables < 1:
            counts["zeroSyllableRecords"] += 1
            counts["malformedRecords"] += 1
            if len(malformed) < 25:
                malformed.append(
                    {
                        "lineNumber": record.line_number,
                        "raw": record.raw_line[:200],
                        "reason": "no stress-marked ARPAbet vowel nuclei",
                    }
                )
            continue

        if record.source_record_id in records_by_id:
            counts["duplicateRecords"] += 1
            if len(duplicate_examples) < 15:
                duplicate_examples.append(record.source_record_id)
            continue

        if record.variant_number is not None:
            counts["numberedVariants"] += 1

        normalized = normalize_lookup(record.base_headword)
        records_by_id[record.source_record_id] = {
            "sourceRecordId": record.source_record_id,
            "baseHeadword": record.base_headword,
            "variantNumber": record.variant_number,
            "phones": list(record.phones),
            "syllables": syllables,
            "normalized": normalized,
            "lineNumber": record.line_number,
        }
        counts["validPronunciationRecords"] += 1

    unique_bases = {r["normalized"] for r in records_by_id.values()}
    by_norm: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in records_by_id.values():
        by_norm[row["normalized"]].append(row)

    multi_pron = {
        n: rows for n, rows in by_norm.items() if len(rows) > 1
    }
    conflicting = {
        n: sorted({r["syllables"] for r in rows})
        for n, rows in multi_pron.items()
        if len({r["syllables"] for r in rows}) > 1
    }

    return {
        "counts": counts,
        "records": list(records_by_id.values()),
        "uniqueBaseHeadwords": len(unique_bases),
        "wordsWithMultiplePronunciations": len(multi_pron),
        "wordsWithConflictingSyllableCounts": len(conflicting),
        "conflictingExamples": [
            {"normalized": n, "syllableCounts": counts_list}
            for n, counts_list in list(sorted(conflicting.items()))[:20]
        ],
        "duplicateExamples": duplicate_examples,
        "malformedSample": malformed,
        "byNormalized": dict(by_norm),
    }


def import_cmudict(
    *,
    download: bool = False,
    limit: int | None = None,
    dry_run: bool = False,
    create_missing_words: bool = False,
) -> Path:
    """
    Import CMUdict-derived SYLLABLE_COUNT attributes for existing Word rows.

    By default does not create Word rows for CMU-only headwords.
    """
    if download or not CMUDICT_FILE.exists():
        download_cmudict()
    if not CMUDICT_FILE.exists():
        raise FileNotFoundError(f"Missing CMUdict file: {CMUDICT_FILE}")

    meta = load_download_meta()
    checksum = meta.get("checksum") or file_checksum(CMUDICT_FILE)
    commit = meta.get("commit") or CMUDICT_PINNED_COMMIT

    prepared = prepare_cmudict_records(CMUDICT_FILE, limit=limit)
    records = prepared["records"]

    with connect() as conn:
        word_rows = conn.execute(
            """
            SELECT w.id, w."normalizedText", w."isMultiword",
                   EXISTS (
                     SELECT 1 FROM "Sense" s WHERE s."wordId" = w.id
                   ) AS "hasSense"
            FROM "Word" w
            """
        ).fetchall()
        word_meta = {
            row["normalizedText"]: {
                "id": row["id"],
                "isMultiword": row["isMultiword"],
                "hasSense": row["hasSense"],
            }
            for row in word_rows
        }
        word_ids = {n: meta["id"] for n, meta in word_meta.items()}

        matched_records: list[dict[str, Any]] = []
        unmatched_records: list[dict[str, Any]] = []
        for row in records:
            if row["normalized"] in word_ids:
                matched_records.append(row)
            else:
                unmatched_records.append(row)

        matched_norms = {r["normalized"] for r in matched_records}
        unmatched_norms = {r["normalized"] for r in unmatched_records}
        coverage = _coverage(matched_norms, word_meta)

        if dry_run:
            report_payload = {
                "source": "cmudict",
                "dryRun": True,
                "contentOrigin": "HUMAN_CURATED",
                "sourceType": "PRONUNCIATION",
                "checksum": checksum,
                "commit": commit,
                "importerVersion": CMUDICT_IMPORTER_VERSION,
                "downloadUrl": meta.get("downloadUrl"),
                "downloadedAt": meta.get("downloadedAt"),
                "licenseName": meta.get("licenseName"),
                "createMissingWords": create_missing_words,
                **prepared["counts"],
                "uniqueBaseHeadwords": prepared["uniqueBaseHeadwords"],
                "matchedRecords": len(matched_records),
                "matchedUniqueWords": len(matched_norms),
                "unmatchedRecords": len(unmatched_records),
                "unmatchedUniqueWords": len(unmatched_norms),
                "wordsWithMultiplePronunciations": prepared[
                    "wordsWithMultiplePronunciations"
                ],
                "wordsWithConflictingSyllableCounts": prepared[
                    "wordsWithConflictingSyllableCounts"
                ],
                "conflictingExamples": prepared["conflictingExamples"],
                "duplicateExamples": prepared["duplicateExamples"],
                "malformedSample": prepared["malformedSample"],
                "unmatchedExamples": sorted(unmatched_norms)[:25],
                "matchedExamples": sorted(matched_norms)[:25],
                "attributesCreated": 0,
                "attributesUpdated": 0,
                "attributesSkipped": 0,
                "importBatchId": None,
                **coverage,
            }
            report = write_report("cmudict-import-dry-run", report_payload)
            logger.info("CMUdict dry-run report: %s", report)
            return report

        mark_stale_batches_failed(conn)
        sources = ensure_sources(conn)
        source_id = sources["cmudict"]
        batch_id = create_import_batch(
            conn,
            source_id=source_id,
            source_version=f"cmudict@{commit[:12]}",
            source_commit=commit,
            source_checksum=checksum,
            notes=(
                f"CMUdict SYLLABLE_COUNT import (importer {CMUDICT_IMPORTER_VERSION}); "
                "syllables = count of stress-marked ARPAbet vowel nuclei"
            ),
        )
        conn.commit()

        if create_missing_words and unmatched_norms:
            from load.bulk import insert_words

            to_create = [
                (n, n, is_multiword(n))
                for n in unmatched_norms
                if n
            ]
            created_map = insert_words(conn, to_create)
            word_ids.update(created_map)
            for n in unmatched_norms:
                if n in created_map:
                    matched_records.extend(
                        [r for r in unmatched_records if r["normalized"] == n]
                    )
            unmatched_records = [
                r for r in unmatched_records if r["normalized"] not in word_ids
            ]
            matched_norms = {r["normalized"] for r in matched_records}
            unmatched_norms = {r["normalized"] for r in unmatched_records}
            conn.commit()

        existing_rows = conn.execute(
            """
            SELECT "sourceRecordId", "numericValue", "wordId"
            FROM "WordAttribute"
            WHERE "sourceId" = %s AND "attributeType" = 'SYLLABLE_COUNT'
            """,
            (source_id,),
        ).fetchall()
        existing = {
            row["sourceRecordId"]: (
                row["numericValue"],
                row["wordId"],
            )
            for row in existing_rows
            if row["sourceRecordId"]
        }

        attr_rows: list[tuple[Any, ...]] = []
        created = 0
        updated = 0
        skipped = 0
        for row in matched_records:
            word_id = word_ids[row["normalized"]]
            sid = row["sourceRecordId"]
            prev = existing.get(sid)
            if prev is not None:
                prev_val, prev_word = prev
                if prev_word == word_id and float(prev_val) == float(row["syllables"]):
                    skipped += 1
                    continue
                updated += 1
            else:
                created += 1
            attr_rows.append(
                (
                    new_id(),
                    word_id,
                    "SYLLABLE_COUNT",
                    None,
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
              "importBatchId" = EXCLUDED."importBatchId"
            """,
            attr_rows,
            batch_size=500,
        )
        conn.commit()

        batch_counts = {
            "read": prepared["counts"]["rawLinesRead"],
            "accepted": len(matched_records),
            "rejected": (
                prepared["counts"]["malformedRecords"]
                + len(unmatched_records)
            ),
            "created": created,
            "updated": updated,
            "skipped": skipped,
        }

        report_payload = {
            "source": "cmudict",
            "dryRun": False,
            "contentOrigin": "HUMAN_CURATED",
            "sourceType": "PRONUNCIATION",
            "checksum": checksum,
            "commit": commit,
            "importerVersion": CMUDICT_IMPORTER_VERSION,
            "downloadUrl": meta.get("downloadUrl"),
            "downloadedAt": meta.get("downloadedAt"),
            "licenseName": meta.get("licenseName"),
            "createMissingWords": create_missing_words,
            **prepared["counts"],
            "uniqueBaseHeadwords": prepared["uniqueBaseHeadwords"],
            "matchedRecords": len(matched_records),
            "matchedUniqueWords": len(matched_norms),
            "unmatchedRecords": len(unmatched_records),
            "unmatchedUniqueWords": len(unmatched_norms),
            "wordsWithMultiplePronunciations": prepared[
                "wordsWithMultiplePronunciations"
            ],
            "wordsWithConflictingSyllableCounts": prepared[
                "wordsWithConflictingSyllableCounts"
            ],
            "conflictingExamples": prepared["conflictingExamples"],
            "duplicateExamples": prepared["duplicateExamples"],
            "malformedSample": prepared["malformedSample"],
            "unmatchedExamples": sorted(unmatched_norms)[:25],
            "matchedExamples": sorted(matched_norms)[:25],
            "attributesCreated": created,
            "attributesUpdated": updated,
            "attributesSkipped": skipped,
            "importBatchId": batch_id,
            **_coverage(matched_norms, word_meta),
        }
        report = write_report("cmudict-import", report_payload)
        finish_import_batch(
            conn,
            batch_id,
            status="COMPLETED",
            counts=batch_counts,
            error_report_path=str(report),
        )
        conn.commit()
        logger.info(
            "CMUdict import finished created=%s updated=%s skipped=%s matched_words=%s",
            created,
            updated,
            skipped,
            len(matched_norms),
        )
        return report
