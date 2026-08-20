from __future__ import annotations

import os


def main() -> int:
    if os.geteuid() == 0:
        print("Niri Glass Studio must not be run as root.")
        return 1
    from niri_glass_studio.ui.main_window import run

    return run()
