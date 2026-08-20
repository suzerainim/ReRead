from __future__ import annotations

from pathlib import Path

INCLUDE_LINE = 'include "./cfg/glass-manager.kdl"'


def ensure_include(config_path: Path, include_line: str = INCLUDE_LINE) -> bool:
    config_path.parent.mkdir(parents=True, exist_ok=True)
    if not config_path.exists():
        config_path.write_text(include_line + "\n", encoding="utf-8")
        return True
    text = config_path.read_text(encoding="utf-8")
    if include_line in text:
        return False
    suffix = "" if text.endswith("\n") or not text else "\n"
    config_path.write_text(text + suffix + include_line + "\n", encoding="utf-8")
    return True
