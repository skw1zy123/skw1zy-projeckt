"""Модель прицелов: стили, настройки, отрисовка и сохранение конфигурации."""

from __future__ import annotations

import json
import math
from dataclasses import asdict, dataclass, fields
from pathlib import Path

from PySide6.QtCore import QPointF, Qt
from PySide6.QtGui import QBrush, QColor, QPainter, QPen

# Доступные стили прицелов: ключ -> русское название
STYLES: dict[str, str] = {
    "cross": "Классический (+)",
    "dot": "Точка",
    "circle": "Круг",
    "cross_dot": "Крест + точка",
    "x": "Косой (×)",
    "t_shape": "T-образный",
    "sniper": "Снайперский",
    "ring_dot": "Кольцо + точка",
}

# Конфигурация хранится в домашней директории пользователя
CONFIG_PATH = Path.home() / ".crosshair_overlay.json"


@dataclass
class Settings:
    """Все настройки прицела (стиль + параметры + состояние оверлея)."""

    style: str = "cross"
    color: str = "#00ff00"
    thickness: int = 2          # толщина линий, px
    size: int = 12              # длина лучей / радиус круга, px
    gap: int = 4                # зазор от центра, px
    opacity: float = 1.0        # прозрачность, 0..1
    overlay_visible: bool = True
    drag_mode: bool = False     # режим перемещения (отключает «просвечивание» кликов)
    pos: list[int] | None = None  # позиция окна оверлея [x, y]

    def window_side(self) -> int:
        """Бок квадратного окна оверлея: он вмещает прицел любого размера."""
        return max(96, 2 * (self.gap + self.size + self.thickness) + 32)


def load_settings(path: Path = CONFIG_PATH) -> Settings:
    """Загрузить настройки из JSON; при любой ошибке — значения по умолчанию."""
    settings = Settings()
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            return settings
        valid = {f.name for f in fields(Settings)}
        for key, value in data.items():
            if key in valid:
                setattr(settings, key, value)
    except (OSError, ValueError):
        pass
    # Лёгкая валидация значений
    if settings.style not in STYLES:
        settings.style = "cross"
    if not isinstance(settings.thickness, int) or not 1 <= settings.thickness <= 8:
        settings.thickness = 2
    if not isinstance(settings.size, int) or not 4 <= settings.size <= 40:
        settings.size = 12
    if not isinstance(settings.gap, int) or not 0 <= settings.gap <= 24:
        settings.gap = 4
    try:
        settings.opacity = max(0.1, min(1.0, float(settings.opacity)))
    except (TypeError, ValueError):
        settings.opacity = 1.0
    if not isinstance(settings.color, str) or not QColor(settings.color).isValid():
        settings.color = "#00ff00"
    return settings


def save_settings(settings: Settings, path: Path = CONFIG_PATH) -> None:
    """Сохранить настройки в JSON (ошибки записи игнорируются)."""
    try:
        path.write_text(
            json.dumps(asdict(settings), ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    except OSError:
        pass


def paint_crosshair(painter: QPainter, center: QPointF, settings: Settings) -> None:
    """Нарисовать прицел заданного стиля в точке center."""
    painter.save()
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    painter.setOpacity(max(0.0, min(1.0, settings.opacity)))

    color = QColor(settings.color)
    if not color.isValid():
        color = QColor("#00ff00")

    pen = QPen(
        color,
        settings.thickness,
        Qt.PenStyle.SolidLine,
        Qt.PenCapStyle.FlatCap,
        Qt.PenJoinStyle.MiterJoin,
    )
    painter.setPen(pen)
    painter.setBrush(Qt.BrushStyle.NoBrush)

    cx, cy = center.x(), center.y()
    gap, size = float(settings.gap), float(settings.size)

    def seg(x1: float, y1: float, x2: float, y2: float) -> None:
        painter.drawLine(QPointF(cx + x1, cy + y1), QPointF(cx + x2, cy + y2))

    style = settings.style

    # Прямые кресты (в т.ч. T-образный — без верхнего луча)
    if style in ("cross", "cross_dot", "sniper", "t_shape"):
        seg(-gap - size, 0, -gap, 0)
        seg(gap, 0, gap + size, 0)
        if style != "t_shape":
            seg(0, -gap - size, 0, -gap)
        seg(0, gap, 0, gap + size)

    # Косой крест (×)
    if style == "x":
        u = math.sqrt(0.5)
        for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
            seg(gap * u * sx, gap * u * sy, (gap + size) * u * sx, (gap + size) * u * sy)

    # Круги
    if style in ("circle", "ring_dot", "sniper"):
        radius = gap + size if style == "sniper" else size
        painter.drawEllipse(center, radius, radius)

    # Точки
    if style in ("dot", "cross_dot", "ring_dot", "sniper"):
        if style == "dot":
            radius = float(max(settings.thickness, settings.size // 4))
        else:
            radius = float(max(settings.thickness, 1))
        painter.setBrush(QBrush(color))
        painter.drawEllipse(center, radius, radius)

    painter.restore()
