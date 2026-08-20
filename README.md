# Niri Glass Studio

A native Linux GTK4/Python configuration editor for Niri window appearance rules.

The first milestone implements a safe flow:

```text
Niri detection → window discovery → select app-id → opacity slider → generate KDL → validate → atomic write → load Niri config → status result
```

Generated rules are written to `~/.config/niri/cfg/glass-manager.kdl`. The main Niri config is only amended to add `include "./cfg/glass-manager.kdl"` when it is missing; unrelated configuration is preserved.

## Run

```bash
python -m niri_glass_studio
```

Requires Python 3.11+, PyGObject/GTK4, and Niri for live discovery/apply.

## Test

```bash
python -m pytest
```
