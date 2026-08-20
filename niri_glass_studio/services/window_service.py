from __future__ import annotations

from niri_glass_studio.domain.models import NiriWindow
from niri_glass_studio.niri.client import NiriClient


class WindowService:
    def __init__(self, niri: NiriClient) -> None:
        self.niri = niri

    def list_windows(self) -> list[NiriWindow]:
        return self.niri.list_windows()

    def focused_window(self) -> NiriWindow | None:
        return self.niri.focused_window()
