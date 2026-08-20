from niri_glass_studio.niri.config_loader import INCLUDE_LINE, ensure_include


def test_adds_include_once(tmp_path) -> None:
    config = tmp_path / "config.kdl"
    config.write_text("input {}\n", encoding="utf-8")
    assert ensure_include(config)
    assert not ensure_include(config)
    assert config.read_text(encoding="utf-8").count(INCLUDE_LINE) == 1
