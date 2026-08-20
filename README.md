# Niri Glass Studio

A native Linux GTK4/Python configuration editor for Niri window appearance rules.

The first milestone implements a safe flow:

```text
Niri detection → window discovery → select app-id → opacity slider → generate KDL → validate → atomic write → load Niri config → status result
```

Generated rules are written to `~/.config/niri/cfg/glass-manager.kdl`. The main Niri config is only amended to add `include "./cfg/glass-manager.kdl"` when it is missing; unrelated configuration is preserved.

## Install on Arch/CachyOS

Install runtime packages first:

```bash
sudo pacman -S python python-pip python-setuptools python-gobject gtk4 niri
```

From the repository root, install the app into your user environment:

```bash
python -m pip install --user --no-build-isolation .
```

After installation the module and command are available from any directory:

```bash
python -m niri_glass_studio
niri-glass-studio
```

If you do not install the package, run `python -m niri_glass_studio` from the repository root so Python can find the local package.

## Run from a checkout

```bash
cd /path/to/ReRead
python -m niri_glass_studio
```

Requires Python 3.11+, PyGObject/GTK4, and Niri for live discovery/apply.

## Test

The test suite uses only the Python standard library by default:

```bash
python -m unittest discover -s tests
```

If `pytest` is installed, this also works:

```bash
python -m pytest -q
```
