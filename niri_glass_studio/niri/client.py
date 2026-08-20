from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass

from niri_glass_studio.domain.models import NiriWindow


@dataclass(slots=True)
class CommandResult:
    ok: bool
    stdout: str = ""
    stderr: str = ""


class NiriClient:
    def __init__(self, executable: str = "niri") -> None:
        self.executable = executable

    def is_available(self) -> bool:
        if shutil.which(self.executable) is None:
            return False
        result = self._run([self.executable, "msg", "--json", "version"])
        return result.ok

    def list_windows(self) -> list[NiriWindow]:
        result = self._run([self.executable, "msg", "--json", "windows"])
        if not result.ok:
            return []
        try:
            payload = json.loads(result.stdout)
        except json.JSONDecodeError:
            return []
        return [_window_from_dict(item) for item in payload if isinstance(item, dict)]

    def focused_window(self) -> NiriWindow | None:
        for window in self.list_windows():
            if window.is_focused:
                return window
        return None

    def validate_config(self, config_path: str | None = None) -> CommandResult:
        command = [self.executable, "validate"]
        if config_path:
            command.extend(["--config", config_path])
        return self._run(command)

    def load_config(self) -> CommandResult:
        return self._run([self.executable, "msg", "action", "load-config"])

    def _run(self, args: list[str]) -> CommandResult:
        try:
            completed = subprocess.run(args, check=False, text=True, capture_output=True)
        except FileNotFoundError as exc:
            return CommandResult(False, stderr=str(exc))
        return CommandResult(completed.returncode == 0, completed.stdout, completed.stderr)


def _window_from_dict(item: dict) -> NiriWindow:
    workspace = item.get("workspace_id") or item.get("workspace")
    output = item.get("output")
    if isinstance(output, dict):
        output = output.get("name")
    return NiriWindow(
        id=item.get("id"),
        app_id=str(item.get("app_id") or item.get("app-id") or "unknown"),
        title=str(item.get("title") or ""),
        is_focused=bool(item.get("is_focused") or item.get("focused")),
        workspace_id=workspace if isinstance(workspace, int) else None,
        output=output if isinstance(output, str) else None,
    )
