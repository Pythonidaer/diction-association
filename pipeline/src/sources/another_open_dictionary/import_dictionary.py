from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from config.settings import AOD_DIR, AOD_JSON
from load.bulk import insert_rows, insert_words, mark_stale_batches_failed, new_id
from load.db import connect
from load.seed import (
    create_import_batch,
    ensure_part_of_speech,
    ensure_sources,
    finish_import_batch,
)
from normalize.pos import normalize_pos
from normalize.text import is_multiword, normalize_lookup, preserve_display_text
from reports.writer import write_report
from sources.another_open_dictionary.parse import iter_dictionary_entries
from sources.download import download_another_open_dictionary, file_checksum

logger = logging.getLogger(__name__)


def _load_meta() -> dict[str, Any]:
    meta_path = AOD_DIR / "download-meta.json"
    if meta_path.exists():
        return json.loads(meta_path.read_text(encoding="utf-8"))
    return {}


def import_dictionary(*, download: bool = False, limit: int | None = None) -> Path:
    if download or not AOD_JSON.exists():
        download_another_open_dictionary()
    if not AOD_JSON.exists():
        raise FileNotFoundError(f"Missing dictionary file: {AOD_JSON}")

    meta = _load_meta()
    checksum = meta.get("checksum") or file_checksum(AOD_JSON)
    commit = meta.get("commit")

    counts = {
        "read": 0,
        "accepted": 0,
        "rejected": 0,
        "created": 0,
        "updated": 0,
        "skipped": 0,
        "senses": 0,
        "synonyms": 0,
        "duplicateWords": 0,
    }
    errors: list[dict[str, Any]] = []

    # Pass 1: parse + normalize in memory
    word_rows: list[tuple[str, str, bool]] = []
    sense_specs: list[dict[str, Any]] = []
    synonym_pairs: list[tuple[str, str, str, str]] = []  # src_norm, syn_norm, syn_display, record
    attr_specs: list[dict[str, Any]] = []
    seen_words: set[str] = set()

    for index, entry, raw, error in iter_dictionary_entries(AOD_JSON):
        counts["read"] += 1
        if limit is not None and counts["read"] > limit:
            counts["read"] -= 1
            break
        if error or entry is None:
            counts["rejected"] += 1
            errors.append(
                {"index": index, "error": error, "rawWord": (raw or {}).get("word")}
            )
            continue

        display = preserve_display_text(entry.word)
        normalized = normalize_lookup(display)
        if normalized in seen_words:
            counts["duplicateWords"] += 1
            counts["skipped"] += 1
            continue
        seen_words.add(normalized)
        word_rows.append((normalized, display, is_multiword(display)))

        if entry.pronunciation and entry.pronunciation.primary:
            attr_specs.append(
                {
                    "normalized": normalized,
                    "type": "PRONUNCIATION",
                    "text": entry.pronunciation.primary,
                }
            )
        if entry.etymology:
            attr_specs.append(
                {
                    "normalized": normalized,
                    "type": "ETYMOLOGY",
                    "text": entry.etymology,
                }
            )

        sense_order = 0
        for pos_key, senses in entry.meanings.items():
            pos_name, pos_code, original = normalize_pos(pos_key)
            for sense in senses:
                sense_specs.append(
                    {
                        "normalized": normalized,
                        "pos_code": pos_code,
                        "definition": sense.definition,
                        "example": sense.example,
                        "source_sense_id": f"{normalized}:{pos_code}:{sense_order}",
                        "source_order": sense_order,
                        "original_pos": original or pos_key,
                    }
                )
                for syn in sense.synonyms:
                    syn_display = preserve_display_text(syn)
                    syn_norm = normalize_lookup(syn_display)
                    if not syn_norm or syn_norm == normalized:
                        continue
                    word_rows.append((syn_norm, syn_display, is_multiword(syn_display)))
                    synonym_pairs.append(
                        (
                            normalized,
                            syn_norm,
                            syn_display,
                            f"{normalized}->syn->{syn_norm}",
                        )
                    )
                sense_order += 1

        counts["accepted"] += 1

    logger.info(
        "Parsed dictionary: accepted=%s rejected=%s senses=%s synonyms=%s",
        counts["accepted"],
        counts["rejected"],
        len(sense_specs),
        len(synonym_pairs),
    )

    with connect() as conn:
        mark_stale_batches_failed(conn)
        sources = ensure_sources(conn)
        pos_ids = ensure_part_of_speech(conn)
        source_id = sources["another-open-dictionary"]
        batch_id = create_import_batch(
            conn,
            source_id=source_id,
            source_version="prototype",
            source_commit=commit,
            source_checksum=checksum,
            notes="another-open-dictionary Phase 1 import (batched)",
        )
        conn.commit()

        before = len(
            conn.execute('SELECT id FROM "Word"').fetchall()
        )  # may be large; better count
        before = conn.execute('SELECT COUNT(*) AS n FROM "Word"').fetchone()["n"]

        word_ids = insert_words(conn, word_rows)
        after = conn.execute('SELECT COUNT(*) AS n FROM "Word"').fetchone()["n"]
        counts["created"] = max(0, after - before)
        counts["updated"] = max(0, counts["accepted"] - counts["created"])
        conn.commit()
        logger.info("Upserted words: map_size=%s created≈%s", len(word_ids), counts["created"])

        sense_rows = []
        for spec in sense_specs:
            word_id = word_ids.get(spec["normalized"])
            if not word_id:
                continue
            sense_rows.append(
                (
                    new_id(),
                    word_id,
                    pos_ids.get(spec["pos_code"]),
                    spec["definition"],
                    spec["example"],
                    source_id,
                    batch_id,
                    spec["normalized"],
                    spec["source_sense_id"],
                    spec["source_order"],
                    spec["original_pos"],
                )
            )
        insert_rows(
            conn,
            """
            INSERT INTO "Sense" (
              id, "wordId", "partOfSpeechId", definition, example,
              "sourceId", "importBatchId", "sourceRecordId", "sourceSenseId",
              "sourceOrder", "originalPartOfSpeech", "editorialStatus",
              "createdAt", "updatedAt"
            ) VALUES (
              %s, %s, %s, %s, %s,
              %s, %s, %s, %s,
              %s, %s, 'PROTOTYPE'::"EditorialStatus",
              NOW(), NOW()
            )
            ON CONFLICT ("sourceId", "sourceRecordId", "sourceSenseId", "sourceOrder")
            DO UPDATE SET
              definition = EXCLUDED.definition,
              example = EXCLUDED.example,
              "importBatchId" = EXCLUDED."importBatchId",
              "updatedAt" = NOW()
            """,
            sense_rows,
            batch_size=500,
        )
        counts["senses"] = len(sense_rows)
        conn.commit()
        logger.info("Upserted senses: %s", counts["senses"])

        attr_rows = []
        for spec in attr_specs:
            word_id = word_ids.get(spec["normalized"])
            if not word_id:
                continue
            attr_rows.append(
                (
                    new_id(),
                    word_id,
                    spec["type"],
                    spec["text"],
                    source_id,
                    batch_id,
                    spec["normalized"],
                )
            )
        insert_rows(
            conn,
            """
            INSERT INTO "WordAttribute" (
              id, "wordId", "attributeType", "textValue", "numericValue",
              "sourceId", "importBatchId", "sourceRecordId"
            ) VALUES (%s, %s, %s::"AttributeType", %s, NULL, %s, %s, %s)
            ON CONFLICT ("wordId", "attributeType", "sourceId", "sourceRecordId")
            DO UPDATE SET "textValue" = EXCLUDED."textValue", "importBatchId" = EXCLUDED."importBatchId"
            """,
            attr_rows,
            batch_size=500,
        )
        conn.commit()

        rel_rows = []
        for src_norm, syn_norm, _syn_display, record_id in synonym_pairs:
            src_id = word_ids.get(src_norm)
            syn_id = word_ids.get(syn_norm)
            if not src_id or not syn_id:
                continue
            rel_rows.append(
                (new_id(), src_id, syn_id, source_id, batch_id, record_id)
            )
        insert_rows(
            conn,
            """
            INSERT INTO "LexicalRelation" (
              id, "sourceWordId", "targetWordId", "sourceSenseId", "targetSenseId",
              "relationType", "sourceId", "importBatchId", "sourceRecordId",
              weight, confidence, "createdAt"
            ) VALUES (
              %s, %s, %s, NULL, NULL,
              'SYNONYM'::"LexicalRelationType", %s, %s, %s,
              NULL, NULL, NOW()
            )
            ON CONFLICT ("sourceId", "sourceWordId", "targetWordId", "relationType", "sourceRecordId")
            DO UPDATE SET "importBatchId" = EXCLUDED."importBatchId"
            """,
            rel_rows,
            batch_size=500,
        )
        counts["synonyms"] = len(rel_rows)
        conn.commit()
        logger.info("Upserted synonym relations: %s", counts["synonyms"])

        status = "COMPLETED" if not errors else "PARTIAL"
        report = write_report(
            "dictionary-import",
            {
                "source": "another-open-dictionary",
                "contentOrigin": "AI_GENERATED",
                "checksum": checksum,
                "commit": commit,
                **counts,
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

    logger.info("Dictionary import finished: %s", counts)
    return report
