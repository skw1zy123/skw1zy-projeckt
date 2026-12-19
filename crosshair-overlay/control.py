"""Панель управления: выбор стиля и параметров прицела."""

from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtGui import QColor, QPainter
from PySide6.QtWidgets import (
    QApplication,
    QCheckBox,
    QColorDialog,
    QComboBox,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QSlider,
    QVBoxLayout,
    QWidget,
)

from crosshair import STYLES, Settings, paint_crosshair, save_settings
from overlay import OverlayWindow


class CrosshairPreview(QWidget):
    """Маленький предпросмотр прицела в панели настроек."""

    def __init__(self, settings: Settings, parent: QWidget | None = None):
        super().__init__(parent)
        self.settings = settings
        self.setFixedSize(160, 160)

    def set_settings(self, settings: Settings) -> None:
        self.settings = settings
        self.update()

    def paintEvent(self, event) -> None:  # noqa: N802
        painter = QPainter(self)
        painter.fillRect(self.rect(), QColor("#20242b"))
        painter.setPen(QColor("#3a4150"))
        painter.drawRect(self.rect().adjusted(0, 0, -1, -1))
        paint_crosshair(
            painter,
            self.rect().center(),
            self.settings,
        )
        painter.end()


class ControlWindow(QWidget):
    """Главное окно программы с настройками прицела."""

    def __init__(self, settings: Settings, overlay: OverlayWindow):
        super().__init__()
        self.settings = settings
        self.overlay = overlay
        self.setWindowTitle("Настройки прицела")
        self.setFixedWidth(360)
        self._build_ui()
        self._sync_from_settings()

    # --- Построение интерфейса ------------------------------------------
    def _build_ui(self) -> None:
        root = QVBoxLayout(self)
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(10)

        # Стиль + предпросмотр
        style_row = QHBoxLayout()
        style_row.addWidget(QLabel("Стиль:"))
        self.style_combo = QComboBox()
        for key, title in STYLES.items():
            self.style_combo.addItem(title, key)
        self.style_combo.currentIndexChanged.connect(self._on_style_changed)
        style_row.addWidget(self.style_combo, 1)
        root.addLayout(style_row)

        self.preview = CrosshairPreview(self.settings)
        preview_row = QHBoxLayout()
        preview_row.addStretch(1)
        preview_row.addWidget(self.preview)
        preview_row.addStretch(1)
        root.addLayout(preview_row)

        # Цвет
        color_row = QHBoxLayout()
        color_row.addWidget(QLabel("Цвет:"))
        self.color_btn = QPushButton()
        self.color_btn.setFixedHeight(26)
        self.color_btn.clicked.connect(self._on_color_clicked)
        color_row.addWidget(self.color_btn, 1)
        self.color_label = QLabel(self.settings.color)
        color_row.addWidget(self.color_label)
        root.addLayout(color_row)

        # Ползунки
        self.thickness_slider = self._add_slider(
            root, "Толщина:", 1, 8, self.settings.thickness, self._on_thickness
        )
        self.size_slider = self._add_slider(
            root, "Размер:", 4, 40, self.settings.size, self._on_size
        )
        self.gap_slider = self._add_slider(
            root, "Зазор:", 0, 24, self.settings.gap, self._on_gap
        )
        self.opacity_slider = self._add_slider(
            root,
            "Прозрачность:",
            10,
            100,
            round(self.settings.opacity * 100),
            self._on_opacity,
        )

        # Видимость и перемещение
        self.visible_cb = QCheckBox("Показать прицел")
        self.visible_cb.toggled.connect(self._on_visible_toggled)
        root.addWidget(self.visible_cb)

        drag_row = QHBoxLayout()
        self.drag_cb = QCheckBox("Режим перемещения")
        self.drag_cb.toggled.connect(self._on_drag_toggled)
        drag_row.addWidget(self.drag_cb)
        self.reset_btn = QPushButton("В центр")
        self.reset_btn.clicked.connect(self._on_reset_position)
        drag_row.addWidget(self.reset_btn)
        root.addLayout(drag_row)

        # Выход
        self.exit_btn = QPushButton("Выход")
        self.exit_btn.clicked.connect(QApplication.quit)
        root.addWidget(self.exit_btn)

    def _add_slider(
        self,
        layout: QVBoxLayout,
        title: str,
        minimum: int,
        maximum: int,
        value: int,
        handler,
    ) -> QSlider:
        row = QHBoxLayout()
        label = QLabel(title)
        label.setFixedWidth(110)
        slider = QSlider(Qt.Orientation.Horizontal)
        slider.setRange(minimum, maximum)
        slider.setValue(value)
        value_label = QLabel(str(value))
        value_label.setFixedWidth(36)
        value_label.setAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)

        slider.valueChanged.connect(lambda v: value_label.setText(str(v)))
        slider.valueChanged.connect(handler)

        row.addWidget(label)
        row.addWidget(slider, 1)
        row.addWidget(value_label)
        layout.addLayout(row)
        return slider

    # --- Обработчики -----------------------------------------------------
    def _push(self) -> None:
        """Отправить настройки в оверлей и панель и сохранить на диск."""
        self.overlay.apply_settings(self.settings)
        self.preview.update()
        save_settings(self.settings)

    def _on_style_changed(self, index: int) -> None:
        key = self.style_combo.itemData(index)
        if key:
            self.settings.style = key
            self._push()

    def _on_color_clicked(self) -> None:
        initial = QColor(self.settings.color)
        color = QColorDialog.getColor(initial, self, "Цвет прицела")
        if color.isValid():
            self.settings.color = color.name()
            self._update_color_button()
            self._push()

    def _on_thickness(self, value: int) -> None:
        self.settings.thickness = value
        self._push()

    def _on_size(self, value: int) -> None:
        self.settings.size = value
        self._push()

    def _on_gap(self, value: int) -> None:
        self.settings.gap = value
        self._push()

    def _on_opacity(self, value: int) -> None:
        self.settings.opacity = value / 100.0
        self._push()

    def _on_visible_toggled(self, checked: bool) -> None:
        self.settings.overlay_visible = checked
        if checked:
            self.overlay.show()
        else:
            self.overlay.hide()
        save_settings(self.settings)

    def _on_drag_toggled(self, checked: bool) -> None:
        self.overlay.set_drag_mode(checked, keep_visible=self.settings.overlay_visible)
        save_settings(self.settings)

    def _on_reset_position(self) -> None:
        self.overlay.move_to_center()
        self.settings.pos = [self.overlay.x(), self.overlay.y()]
        save_settings(self.settings)

    # --- Синхронизация ---------------------------------------------------
    def _update_color_button(self) -> None:
        self.color_btn.setStyleSheet(
            f"background-color: {self.settings.color};"
            "border: 1px solid #555; border-radius: 4px;"
        )
        self.color_label.setText(self.settings.color)

    def _sync_from_settings(self) -> None:
        index = self.style_combo.findData(self.settings.style)
        if index >= 0:
            self.style_combo.blockSignals(True)
            self.style_combo.setCurrentIndex(index)
            self.style_combo.blockSignals(False)
        self._update_color_button()
        self.visible_cb.setChecked(self.settings.overlay_visible)
        self.drag_cb.setChecked(self.settings.drag_mode)

    def closeEvent(self, event) -> None:  # noqa: N802
        # Закрытие панели завершает программу
        save_settings(self.settings)
        QApplication.quit()
        super().closeEvent(event)
