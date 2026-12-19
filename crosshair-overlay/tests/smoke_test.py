"""Дымовой тест: рендер всех стилей + создание окон (без экрана).

Запуск:  QT_QPA_PLATFORM=offscreen python tests/smoke_test.py
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from PySide6.QtCore import QPointF, Qt  # noqa: E402
from PySide6.QtGui import QImage, QPainter  # noqa: E402
from PySide6.QtWidgets import QApplication  # noqa: E402

from crosshair import STYLES, Settings, load_settings, paint_crosshair, save_settings  # noqa: E402
from control import ControlWindow  # noqa: E402
from overlay import OverlayWindow  # noqa: E402


def render_style(key: str) -> QImage:
    """Отрисовать прицел стиля в изображение 160x160."""
    settings = Settings(style=key, pos=None)
    image = QImage(160, 160, QImage.Format.Format_ARGB32)
    image.fill(Qt.GlobalColor.transparent)
    painter = QPainter(image)
    paint_crosshair(painter, QPointF(80, 80), settings)
    painter.end()
    return image


def image_has_content(image: QImage) -> bool:
    for y in range(image.height()):
        for x in range(image.width()):
            if image.pixelColor(x, y).alpha() > 0:
                return True
    return False


def main() -> int:
    app = QApplication(sys.argv)

    # 1. Каждый стиль должен что-то рисовать
    for key in STYLES:
        image = render_style(key)
        assert image_has_content(image), f"стиль '{key}' не нарисовал ничего"
    print(f"[OK] отрисовано стилей: {len(STYLES)}")

    # 2. Сохранение и загрузка настроек
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "config.json"
        s = Settings(style="sniper", color="#ff0000", thickness=3, size=20, gap=6, opacity=0.5)
        save_settings(s, path)
        loaded = load_settings(path)
        assert loaded.style == "sniper"
        assert loaded.color == "#ff0000"
        assert loaded.thickness == 3
        assert abs(loaded.opacity - 0.5) < 1e-6
        # Битый файл -> значения по умолчанию
        bad = Path(tmp) / "broken.json"
        bad.write_text("{oops", encoding="utf-8")
        fallback = load_settings(bad)
        assert fallback.style == "cross"
    print("[OK] сохранение/загрузка настроек")

    # 3. Оверлей и панель создаются и показываются
    settings = Settings(pos=None, overlay_visible=True)
    overlay = OverlayWindow(settings)
    control = ControlWindow(settings, overlay)
    overlay.show()
    control.show()
    app.processEvents()
    assert overlay.isVisible()
    assert control.isVisible()

    # 4. Смена стиля через панель обновляет оверлей
    index = control.style_combo.findData("circle")
    control.style_combo.setCurrentIndex(index)
    app.processEvents()
    assert overlay.settings.style == "circle"

    # 5. Режим перемещения переключается без ошибок
    control.drag_cb.setChecked(True)
    app.processEvents()
    assert overlay.settings.drag_mode is True
    control.drag_cb.setChecked(False)
    app.processEvents()
    assert overlay.settings.drag_mode is False

    # 6. Скрытие/показ оверлея
    control.visible_cb.setChecked(False)
    app.processEvents()
    assert not overlay.isVisible()
    control.visible_cb.setChecked(True)
    app.processEvents()
    assert overlay.isVisible()

    control.close()
    overlay.close()
    app.processEvents()
    print("[OK] окна: создание, смена стиля, перемещение, видимость")
    print("ВСЕ ПРОВЕРКИ ПРОШЛИ")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
