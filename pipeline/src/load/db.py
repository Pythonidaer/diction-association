from __future__ import annotations

from contextlib import contextmanager
from typing import Iterator
from urllib.parse import urlparse, unquote

import psycopg
from psycopg.rows import dict_row

from config.settings import DATABASE_URL


def _to_psycopg_dsn(url: str) -> str:
    """Strip Prisma-only query params like schema=public."""
    parsed = urlparse(url)
    # Rebuild without query for psycopg; schema handled via search_path if needed
    user = unquote(parsed.username or "")
    password = unquote(parsed.password or "")
    host = parsed.hostname or "localhost"
    port = parsed.port or 5432
    dbname = (parsed.path or "/diction").lstrip("/") or "diction"
    if user and password:
        return f"postgresql://{user}:{password}@{host}:{port}/{dbname}"
    if user:
        return f"postgresql://{user}@{host}:{port}/{dbname}"
    return f"postgresql://{host}:{port}/{dbname}"


@contextmanager
def connect() -> Iterator[psycopg.Connection]:
    with psycopg.connect(_to_psycopg_dsn(DATABASE_URL), row_factory=dict_row) as conn:
        yield conn
