"""Окно оверлея: прозрачное, поверх всех окон, рисует прицел на экране."""

from __future__ import annotations

from PySide6.QtCore import QPointF, Qt, QPoint
from PySide6.QtGui import QColor, QPainter, QPen
from PySide6.QtWidgets import QApplication, QWidget

from crosshair import Settings, paint_crosshair, save_settings


class OverlayWindow(QWidget):
    """Полупрозрачное окно с прицелем поверх остальных окон."""

    def __init__(self, settings: Settings):
        super().__init__(None, self._base_flags())
        self.settings = settings
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground, True)
        self.setWindowTitle("Прицел")
        self._drag_offset: QPoint | None = None

        # Сначала флаги окна (они могут сбрасывать геометрию), затем размер и позиция
        self._apply_flags()

        side = settings.window_side()
        self.resize(side, side)

        # Позиция: сохранённая или центр основного экрана
        if settings.pos:
            self.move(settings.pos[0], settings.pos[1])
        else:
            self.move_to_center()

        if settings.drag_mode:
            self.setCursor(Qt.CursorShape.OpenHandCursor)

    @staticmethod
    def _base_flags() -> Qt.WindowType:
        return (
            Qt.WindowType.FramelessWindowHint
            | Qt.WindowType.WindowStaysOnTopHint
            | Qt.WindowType.Tool
        )

    def _apply_flags(self) -> None:
        """Флаги окна: в обычном режиме клики проходят сквозь прицел."""
        flags = self._base_flags()
        if not self.settings.drag_mode:
            flags |= (
                Qt.WindowType.WindowTransparentForInput
                | Qt.WindowType.WindowDoesNotAcceptFocus
            )
        self.setWindowFlags(flags)

    def move_to_center(self) -> None:
        screen = QApplication.primaryScreen()
        if screen is None:
            return
        geo = screen.availableGeometry()
        side = self.width()
        self.move(
            geo.center().x() - side // 2,
            geo.center().y() - side // 2,
        )

    def _center_point(self) -> QPoint:
        return self.pos() + QPoint(self.width() // 2, self.height() // 2)

    def apply_settings(self, settings: Settings) -> None:
        """Применить новые настройки, сохранив центр прицела на экране."""
        center = self._center_point()
        self.settings = settings

        side = settings.window_side()
        if (self.width(), self.height()) != (side, side):
            # Меняем размер и позицию сразу, без скрытия — чтобы не мигало
            self.resize(side, side)
            self.move(center.x() - side // 2, center.y() - side // 2)

        if settings.drag_mode:
            self.setCursor(Qt.CursorShape.OpenHandCursor)
        else:
            self.setCursor(Qt.CursorShape.ArrowCursor)
        self.update()

    def set_drag_mode(self, enabled: bool, *, keep_visible: bool = True) -> None:
        """Включить/выключить режим перемещения (смена флагов окна)."""
        if enabled == self.settings.drag_mode:
            return
        center = self._center_point()
        was_visible = self.isVisible()
        self.settings.drag_mode = enabled
        self._apply_flags()
        side = self.settings.window_side()
        self.move(center.x() - side // 2, center.y() - side // 2)
        self.setCursor(
            Qt.CursorShape.OpenHandCursor if enabled else Qt.CursorShape.ArrowCursor
        )
        if was_visible and keep_visible:
            self.show()
        self.update()

    # --- Перетаскивание в режиме перемещения -----------------------------
    def mousePressEvent(self, event) -> None:  # noqa: N802 (Qt-имя)
        if self.settings.drag_mode and event.button() == Qt.MouseButton.LeftButton:
            self._drag_offset = event.globalPosition().toPoint() - self.pos()
            event.accept()
            return
        super().mousePressEvent(event)

    def mouseMoveEvent(self, event) -> None:  # noqa: N802
        if self._drag_offset is not None:
            self.move(event.globalPosition().toPoint() - self._drag_offset)
            event.accept()
            return
        super().mouseMoveEvent(event)

    def mouseReleaseEvent(self, event) -> None:  # noqa: N802
        if self._drag_offset is not None:
            self._drag_offset = None
            self.settings.pos = [self.x(), self.y()]
            save_settings(self.settings)
            event.accept()
            return
        super().mouseReleaseEvent(event)

    # --- Отрисовка -------------------------------------------------------
    def paintEvent(self, event) -> None:  # noqa: N802
        painter = QPainter(self)
        if self.settings.drag_mode:
            # В режиме перемещения показываем границы окна
            painter.setPen(
                QPen(QColor(255, 255, 255, 140), 1, Qt.PenStyle.DashLine)
            )
            painter.setBrush(Qt.BrushStyle.NoBrush)
            painter.drawRect(self.rect().adjusted(0, 0, -1, -1))
        paint_crosshair(
            painter,
            QPointF(self.width() / 2, self.height() / 2),
            self.settings,
        )
        painter.end()
