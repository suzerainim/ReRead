from niri_glass_studio.domain.models import GlassRule, WindowRuleTarget
from niri_glass_studio.niri.client import CommandResult
from niri_glass_studio.services.apply_service import ApplyService


class FakeNiri:
    def validate_config(self, config_path=None):
        return CommandResult(True)

    def load_config(self):
        return CommandResult(True)


def test_apply_writes_generated_file_atomically(tmp_path) -> None:
    service = ApplyService(FakeNiri(), tmp_path / "config.kdl", tmp_path / "cfg" / "glass-manager.kdl")
    result = service.apply([GlassRule(WindowRuleTarget(app_id="kitty"))])
    assert result.ok
    assert 'match app-id="kitty"' in (tmp_path / "cfg" / "glass-manager.kdl").read_text(encoding="utf-8")
