import unittest

from niri_glass_studio.niri.config_loader import INCLUDE_LINE, ensure_include


class ConfigLoaderTests(unittest.TestCase):
    def test_adds_include_once(self) -> None:
        from tempfile import TemporaryDirectory
        from pathlib import Path

        with TemporaryDirectory() as temp_dir:
            config = Path(temp_dir) / "config.kdl"
            config.write_text("input {}\n", encoding="utf-8")
            self.assertTrue(ensure_include(config))
            self.assertFalse(ensure_include(config))
            self.assertEqual(config.read_text(encoding="utf-8").count(INCLUDE_LINE), 1)


if __name__ == "__main__":
    unittest.main()
