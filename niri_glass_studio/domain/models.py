from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum


class MatcherType(str, Enum):
    APP_ID = "app-id"


@dataclass(slots=True)
class GlassProfile:
    name: str = "Custom"
    opacity: float = 0.78
    corner_radius: int = 18
    clip_to_geometry: bool = True


@dataclass(slots=True)
class WindowRuleTarget:
    matcher_type: MatcherType = MatcherType.APP_ID
    app_id: str = ""
    title: str | None = None
    window_id: int | None = None


@dataclass(slots=True)
class GlassRule:
    target: WindowRuleTarget
    profile: GlassProfile = field(default_factory=GlassProfile)
    enabled: bool = True


@dataclass(slots=True)
class NiriWindow:
    id: int | None
    app_id: str
    title: str
    is_focused: bool = False
    workspace_id: int | None = None
    output: str | None = None
