from __future__ import annotations

from .models import GlassRule


class ValidationError(ValueError):
    pass


def validate_rule(rule: GlassRule) -> None:
    if not rule.enabled:
        return
    if rule.target.matcher_type.value != "app-id":
        raise ValidationError("Only app-id matching is supported in the first milestone.")
    if not rule.target.app_id.strip():
        raise ValidationError("Select or enter an application id before applying.")
    if not 0.10 <= rule.profile.opacity <= 1.00:
        raise ValidationError("Opacity must be between 10% and 100%.")
    if not 0 <= rule.profile.corner_radius <= 48:
        raise ValidationError("Corner radius must be between 0 and 48 pixels.")
