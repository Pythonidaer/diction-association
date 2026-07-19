from __future__ import annotations

from typing import Any

import psycopg

from normalize.pos import POS_MAP


SOURCE_DEFS: list[dict[str, Any]] = [
    {
        "name": "another-open-dictionary",
        "slug": "another-open-dictionary",
        "sourceType": "DICTIONARY",
        "homepageUrl": None,
        "repositoryUrl": "https://github.com/ahpxex/another-open-dictionary",
        "licenseName": "No LICENSE file present (unlicensed public repository)",
        "licenseUrl": None,
        "attributionText": (
            "Definitions generated with DeepSeek-V3 by the another-open-dictionary "
            "project. Prototype-only AI-generated content — not human-curated."
        ),
        "contentOrigin": "AI_GENERATED",
        "editorialStatus": "PROTOTYPE",
        "notes": (
            "Phase 1 prototype dictionary. Approximately 20k common English words. "
            "Missing antonyms, syllables, lemmas, and source record IDs."
        ),
    },
    {
        "name": "SWOW-EN18",
        "slug": "swow-en18",
        "sourceType": "ASSOCIATION",
        "homepageUrl": "https://smallworldofwords.org/en/project/research",
        "repositoryUrl": "https://github.com/SimonDeDeyne/SWOWEN-2018",
        "licenseName": "CC BY-NC-ND 3.0",
        "licenseUrl": "https://creativecommons.org/licenses/by-nc-nd/3.0/",
        "attributionText": (
            "De Deyne, S., Navarro, D.J., Perfors, A., Brysbaert, M., & Storms, G. "
            "(2019). The “Small World of Words” English word association norms for "
            "over 12,000 cue words. Behavior Research Methods, 51, 987–1006. "
            "Non-commercial research use only; do not redistribute the raw data."
        ),
        "contentOrigin": "HUMAN_ELICITED",
        "editorialStatus": "AUTHORITATIVE",
        "notes": (
            "Human free-association norms (2011–2018). Imported from "
            "strength.SWOW-EN.R123.csv. Cannot be redistributed or used commercially "
            "without prior permission from the SWOW team."
        ),
    },
    {
        "name": "CMU Pronouncing Dictionary",
        "slug": "cmudict",
        "sourceType": "PRONUNCIATION",
        "homepageUrl": "http://www.speech.cs.cmu.edu/cgi-bin/cmudict",
        "repositoryUrl": "https://github.com/cmusphinx/cmudict",
        "licenseName": "2-clause BSD (Carnegie Mellon University)",
        "licenseUrl": "https://github.com/cmusphinx/cmudict/blob/master/LICENSE",
        "attributionText": (
            "The Carnegie Mellon Pronouncing Dictionary (CMUdict), Copyright (C) "
            "1993-2015 Carnegie Mellon University. Redistributed under the "
            "2-clause BSD license. Maintained by the CMU Speech Group "
            "(https://github.com/cmusphinx/cmudict)."
        ),
        "contentOrigin": "HUMAN_CURATED",
        "editorialStatus": "AUTHORITATIVE",
        "notes": (
            "North American English pronunciations in ARPAbet. CMUdict does not "
            "ship an integer syllable field. This platform stores SYLLABLE_COUNT "
            "WordAttribute values by deterministically counting ARPAbet vowel "
            "nuclei that carry stress digits 0/1/2 (see pipeline "
            "sources.cmudict.syllables). Alternate pronunciations "
            "(HEADWORD vs HEADWORD(n)) are retained as separate sourceRecordId "
            "rows. Coverage of multi-word and rare dictionary headwords is "
            "incomplete; unmatched words remain without syllable attributes. "
            "Does not overwrite another-open-dictionary PRONUNCIATION attributes."
        ),
    },
    {
        "name": "Human syllable review",
        "slug": "human-syllable-review",
        "sourceType": "PRONUNCIATION",
        "homepageUrl": None,
        "repositoryUrl": None,
        "licenseName": "Internal human review (not an upstream dataset)",
        "licenseUrl": None,
        "attributionText": (
            "Syllable counts approved in the local review queue "
            "(data/review/syllable-decisions.json). Human-verified; not "
            "LLM-generated lexical content."
        ),
        "contentOrigin": "HUMAN_CURATED",
        "editorialStatus": "AUTHORITATIVE",
        "notes": (
            "Imports only decisions with status=approved and a positive "
            "syllable count. sourceRecordId is the Word.normalizedText. "
            "Notes from the review UI are recorded on the ImportBatch. "
            "Coexists with cmudict SYLLABLE_COUNT rows; search matches any "
            "variant/source."
        ),
    },
]


def _new_id() -> str:
    import secrets

    return secrets.token_urlsafe(16)


def ensure_part_of_speech(conn: psycopg.Connection) -> dict[str, str]:
    codes: dict[str, str] = {}
    seen: set[str] = set()
    for name, code in POS_MAP.values():
        if code in seen:
            continue
        seen.add(code)
        existing = conn.execute(
            'SELECT id, code FROM "PartOfSpeech" WHERE code = %s', (code,)
        ).fetchone()
        if existing:
            codes[code] = existing["id"]
            continue
        new_id = _new_id()
        conn.execute(
            """
            INSERT INTO "PartOfSpeech" (id, name, code, description)
            VALUES (%s, %s, %s, %s)
            """,
            (new_id, name, code, f"Normalized POS: {name}"),
        )
        codes[code] = new_id
    return codes


def ensure_sources(conn: psycopg.Connection) -> dict[str, str]:
    result: dict[str, str] = {}
    for src in SOURCE_DEFS:
        existing = conn.execute(
            'SELECT id FROM "Source" WHERE slug = %s', (src["slug"],)
        ).fetchone()
        if existing:
            result[src["slug"]] = existing["id"]
            conn.execute(
                """
                UPDATE "Source"
                SET name = %s,
                    "sourceType" = %s::"SourceType",
                    "homepageUrl" = %s,
                    "repositoryUrl" = %s,
                    "licenseName" = %s,
                    "licenseUrl" = %s,
                    "attributionText" = %s,
                    "contentOrigin" = %s::"ContentOrigin",
                    "editorialStatus" = %s::"EditorialStatus",
                    notes = %s,
                    "updatedAt" = NOW()
                WHERE slug = %s
                """,
                (
                    src["name"],
                    src["sourceType"],
                    src["homepageUrl"],
                    src["repositoryUrl"],
                    src["licenseName"],
                    src["licenseUrl"],
                    src["attributionText"],
                    src["contentOrigin"],
                    src["editorialStatus"],
                    src["notes"],
                    src["slug"],
                ),
            )
            continue
        new_id = _new_id()
        conn.execute(
            """
            INSERT INTO "Source" (
              id, name, slug, "sourceType", "homepageUrl", "repositoryUrl",
              "licenseName", "licenseUrl", "attributionText", "contentOrigin",
              "editorialStatus", notes, "createdAt", "updatedAt"
            ) VALUES (
              %s, %s, %s, %s::"SourceType", %s, %s,
              %s, %s, %s, %s::"ContentOrigin",
              %s::"EditorialStatus", %s, NOW(), NOW()
            )
            """,
            (
                new_id,
                src["name"],
                src["slug"],
                src["sourceType"],
                src["homepageUrl"],
                src["repositoryUrl"],
                src["licenseName"],
                src["licenseUrl"],
                src["attributionText"],
                src["contentOrigin"],
                src["editorialStatus"],
                src["notes"],
            ),
        )
        result[src["slug"]] = new_id
    return result


def create_import_batch(
    conn: psycopg.Connection,
    *,
    source_id: str,
    source_version: str | None,
    source_commit: str | None,
    source_checksum: str | None,
    notes: str | None = None,
) -> str:
    batch_id = _new_id()
    conn.execute(
        """
        INSERT INTO "ImportBatch" (
          id, "sourceId", "startedAt", status, "sourceVersion",
          "sourceCommit", "sourceChecksum", notes
        ) VALUES (
          %s, %s, NOW(), 'RUNNING'::"ImportStatus", %s, %s, %s, %s
        )
        """,
        (
            batch_id,
            source_id,
            source_version,
            source_commit,
            source_checksum,
            notes,
        ),
    )
    return batch_id


def finish_import_batch(
    conn: psycopg.Connection,
    batch_id: str,
    *,
    status: str,
    counts: dict[str, int],
    error_report_path: str | None = None,
) -> None:
    conn.execute(
        """
        UPDATE "ImportBatch"
        SET "completedAt" = NOW(),
            status = %s::"ImportStatus",
            "recordCountRead" = %s,
            "recordCountAccepted" = %s,
            "recordCountRejected" = %s,
            "recordCountCreated" = %s,
            "recordCountUpdated" = %s,
            "recordCountSkipped" = %s,
            "errorReportPath" = %s
        WHERE id = %s
        """,
        (
            status,
            counts.get("read", 0),
            counts.get("accepted", 0),
            counts.get("rejected", 0),
            counts.get("created", 0),
            counts.get("updated", 0),
            counts.get("skipped", 0),
            error_report_path,
            batch_id,
        ),
    )


def upsert_word(conn: psycopg.Connection, display: str, normalized: str, multi: bool) -> tuple[str, bool]:
    existing = conn.execute(
        'SELECT id FROM "Word" WHERE "normalizedText" = %s', (normalized,)
    ).fetchone()
    if existing:
        return existing["id"], False
    new_id = _new_id()
    conn.execute(
        """
        INSERT INTO "Word" (id, "normalizedText", "displayText", "isMultiword", "createdAt", "updatedAt")
        VALUES (%s, %s, %s, %s, NOW(), NOW())
        """,
        (new_id, normalized, display, multi),
    )
    return new_id, True
