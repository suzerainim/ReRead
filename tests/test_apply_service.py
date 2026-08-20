import unittest
from tempfile import TemporaryDirectory
from pathlib import Path

from niri_glass_studio.domain.models import GlassRule, WindowRuleTarget
from niri_glass_studio.niri.client import CommandResult
from niri_glass_studio.services.apply_service import ApplyService


class FakeNiri:
    def validate_config(self, config_path=None):
        return CommandResult(True)

    def load_config(self):
        return CommandResult(True)


class ApplyServiceTests(unittest.TestCase):
    def test_apply_writes_generated_file_atomically(self) -> None:
        with TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            service = ApplyService(FakeNiri(), root / "config.kdl", root / "cfg" / "glass-manager.kdl")
            result = service.apply([GlassRule(WindowRuleTarget(app_id="kitty"))])
            self.assertTrue(result.ok)
            self.assertIn('match app-id="kitty"', (root / "cfg" / "glass-manager.kdl").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
