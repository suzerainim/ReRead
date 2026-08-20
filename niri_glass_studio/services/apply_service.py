from __future__ import annotations

import os
import tempfile
from dataclasses import dataclass
from pathlib import Path

from niri_glass_studio.domain.models import GlassRule
from niri_glass_studio.niri.client import NiriClient
from niri_glass_studio.niri.config_loader import ensure_include
from niri_glass_studio.niri.kdl_generator import generate_rules


@dataclass(slots=True)
class ApplyResult:
    ok: bool
    message: str
    generated_kdl: str = ""


class ApplyService:
    def __init__(self, niri: NiriClient, config_path: Path, generated_path: Path) -> None:
        self.niri = niri
        self.config_path = config_path
        self.generated_path = generated_path
        self.previous_generated: str | None = None

    @classmethod
    def default(cls, niri: NiriClient | None = None) -> "ApplyService":
        home = Path.home()
        return cls(
            niri or NiriClient(),
            home / ".config" / "niri" / "config.kdl",
            home / ".config" / "niri" / "cfg" / "glass-manager.kdl",
        )

    def apply(self, rules: list[GlassRule]) -> ApplyResult:
        try:
            generated = generate_rules(rules)
        except ValueError as exc:
            return ApplyResult(False, str(exc))

        ensure_include(self.config_path)
        validation = self.niri.validate_config(str(self.config_path))
        if not validation.ok:
            return ApplyResult(False, "Niri rejected the configuration before writing generated rules: " + validation.stderr, generated)

        self.previous_generated = self.generated_path.read_text(encoding="utf-8") if self.generated_path.exists() else None
        self._atomic_write(self.generated_path, generated)

        validation = self.niri.validate_config(str(self.config_path))
        if not validation.ok:
            if self.previous_generated is not None:
                self._atomic_write(self.generated_path, self.previous_generated)
            return ApplyResult(False, "Niri rejected the generated configuration. No changes were applied: " + validation.stderr, generated)

        loaded = self.niri.load_config()
        if not loaded.ok:
            return ApplyResult(False, "Generated rules were valid, but Niri failed to reload: " + loaded.stderr, generated)
        return ApplyResult(True, "Applied generated Niri glass rules.", generated)

    def undo(self) -> ApplyResult:
        if self.previous_generated is None:
            return ApplyResult(False, "No previous generated configuration is available for undo.")
        self._atomic_write(self.generated_path, self.previous_generated)
        loaded = self.niri.load_config()
        return ApplyResult(loaded.ok, "Restored previous generated rules." if loaded.ok else loaded.stderr, self.previous_generated)

    @staticmethod
    def _atomic_write(path: Path, content: str) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp_name = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as tmp:
                tmp.write(content)
                tmp.flush()
                os.fsync(tmp.fileno())
            os.replace(tmp_name, path)
        finally:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)
