from __future__ import annotations

import secrets
from typing import Any, Iterable, Sequence

import psycopg


def new_id() -> str:
    return secrets.token_urlsafe(16)


def chunked(items: Sequence[Any], size: int) -> Iterable[Sequence[Any]]:
    for i in range(0, len(items), size):
        yield items[i : i + size]


def fetch_word_ids(
    conn: psycopg.Connection, normalized_texts: Sequence[str]
) -> dict[str, str]:
    result: dict[str, str] = {}
    for batch in chunked(list(dict.fromkeys(normalized_texts)), 1000):
        if not batch:
            continue
        rows = conn.execute(
            'SELECT id, "normalizedText" FROM "Word" WHERE "normalizedText" = ANY(%s)',
            (list(batch),),
        ).fetchall()
        for row in rows:
            result[row["normalizedText"]] = row["id"]
    return result


def insert_words(
    conn: psycopg.Connection,
    words: Sequence[tuple[str, str, bool]],
) -> dict[str, str]:
    """
    Insert words (normalized, display, is_multiword). Returns full id map.
    Idempotent via ON CONFLICT DO NOTHING.
    """
    if not words:
        return {}
    # Dedupe by normalized
    unique: dict[str, tuple[str, str, bool]] = {}
    for normalized, display, multi in words:
        unique.setdefault(normalized, (normalized, display, multi))

    existing = fetch_word_ids(conn, list(unique.keys()))
    to_insert = [
        (new_id(), norm, display, multi)
        for norm, (_, display, multi) in unique.items()
        if norm not in existing
    ]
    for batch in chunked(to_insert, 1000):
        if not batch:
            continue
        with conn.cursor() as cur:
            cur.executemany(
                """
                INSERT INTO "Word" (
                  id, "normalizedText", "displayText", "isMultiword", "createdAt", "updatedAt"
                ) VALUES (%s, %s, %s, %s, NOW(), NOW())
                ON CONFLICT ("normalizedText") DO NOTHING
                """,
                batch,
            )
    existing.update(fetch_word_ids(conn, list(unique.keys())))
    return existing


def insert_rows(
    conn: psycopg.Connection,
    statement: str,
    rows: Sequence[tuple[Any, ...]],
    batch_size: int = 500,
) -> None:
    if not rows:
        return
    with conn.cursor() as cur:
        for batch in chunked(rows, batch_size):
            cur.executemany(statement, batch)


def mark_stale_batches_failed(conn: psycopg.Connection) -> None:
    conn.execute(
        """
        UPDATE "ImportBatch"
        SET status = 'FAILED'::"ImportStatus",
            "completedAt" = NOW(),
            notes = COALESCE(notes, '') || ' [marked failed: interrupted prior run]'
        WHERE status = 'RUNNING'::"ImportStatus"
        """
    )
