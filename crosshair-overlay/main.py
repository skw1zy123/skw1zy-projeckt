"""Точка входа: прицел-оверлей поверх экрана.

Запуск:  python main.py
"""

from __future__ import annotations

import sys

from PySide6.QtWidgets import QApplication

from control import ControlWindow
from crosshair import load_settings
from overlay import OverlayWindow


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName("Crosshair Overlay")
    app.setOrganizationName("crosshair-overlay")

    settings = load_settings()
    overlay = OverlayWindow(settings)
    control = ControlWindow(settings, overlay)

    control.show()
    if settings.overlay_visible:
        overlay.show()

    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
