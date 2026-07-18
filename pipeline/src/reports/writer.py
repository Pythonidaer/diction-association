from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from config.settings import REPORTS_DIR, ensure_data_dirs


def write_report(name: str, payload: dict[str, Any]) -> Path:
    ensure_data_dirs()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = REPORTS_DIR / f"{name}-{stamp}.json"
    payload = {**payload, "generatedAt": stamp}
    path.write_text(json.dumps(payload, indent=2, sort_keys=True), encoding="utf-8")
    md_path = path.with_suffix(".md")
    lines = [f"# Import report: {name}", "", f"Generated: {stamp}", ""]
    for key, value in payload.items():
        if key == "generatedAt":
            continue
        lines.append(f"- **{key}**: `{value}`")
    md_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path
