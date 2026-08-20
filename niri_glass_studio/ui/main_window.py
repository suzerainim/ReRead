from __future__ import annotations

try:
    import gi
    gi.require_version("Gtk", "4.0")
    from gi.repository import Gio, Gtk
except (ImportError, ValueError):  # pragma: no cover
    gi = None
    Gtk = None
    Gio = None

from niri_glass_studio.domain.models import GlassProfile, GlassRule, WindowRuleTarget
from niri_glass_studio.niri.client import NiriClient
from niri_glass_studio.services.apply_service import ApplyService
from niri_glass_studio.services.window_service import WindowService


if Gtk is not None:
    _ApplicationWindowBase = Gtk.ApplicationWindow
else:  # pragma: no cover
    _ApplicationWindowBase = object


class MainWindow(_ApplicationWindowBase):
    def __init__(self, app: Gtk.Application) -> None:
        super().__init__(application=app, title="Niri Glass Studio")
        self.set_default_size(1000, 650)
        self.niri = NiriClient()
        self.windows = WindowService(self.niri)
        self.apply_service = ApplyService.default(self.niri)
        self.selected_app_id = ""

        root = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12)
        root.set_margin_top(12); root.set_margin_bottom(12); root.set_margin_start(12); root.set_margin_end(12)
        self.set_child(root)

        header = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=8)
        root.append(header)
        title = Gtk.Label(label="NIRI GLASS STUDIO")
        title.add_css_class("title-2")
        header.append(title)
        self.status = Gtk.Label(label="Checking Niri…")
        self.status.set_hexpand(True); self.status.set_xalign(1)
        header.append(self.status)
        apply_button = Gtk.Button(label="Apply")
        apply_button.connect("clicked", self.on_apply)
        header.append(apply_button)
        undo_button = Gtk.Button(label="Undo")
        undo_button.connect("clicked", self.on_undo)
        header.append(undo_button)

        body = Gtk.Paned(orientation=Gtk.Orientation.HORIZONTAL)
        root.append(body)

        left = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=8)
        body.set_start_child(left)
        left.append(Gtk.Label(label="WINDOWS"))
        refresh = Gtk.Button(label="Refresh")
        refresh.connect("clicked", lambda *_: self.refresh_windows())
        left.append(refresh)
        focused = Gtk.Button(label="Use focused window")
        focused.connect("clicked", self.use_focused)
        left.append(focused)
        self.listbox = Gtk.ListBox()
        self.listbox.connect("row-selected", self.on_row_selected)
        left.append(self.listbox)

        right = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=16)
        body.set_end_child(right)
        right.append(Gtk.Label(label="APPEARANCE"))
        self.target_label = Gtk.Label(label="No target selected")
        self.target_label.set_xalign(0)
        right.append(self.target_label)
        self.opacity_value = Gtk.Label(label="78%")
        self.opacity = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, 0.10, 1.00, 0.01)
        self.opacity.set_value(0.78)
        self.opacity.connect("value-changed", self.on_opacity_changed)
        right.append(Gtk.Label(label="Opacity"))
        right.append(self.opacity)
        right.append(self.opacity_value)
        self.result = Gtk.Label(label="Generated file: ~/.config/niri/cfg/glass-manager.kdl")
        self.result.set_wrap(True); self.result.set_xalign(0)
        right.append(self.result)

        self.refresh_status()
        self.refresh_windows()

    def refresh_status(self) -> None:
        self.status.set_label("● Niri connected" if self.niri.is_available() else "● Niri unavailable")

    def refresh_windows(self) -> None:
        while row := self.listbox.get_row_at_index(0):
            self.listbox.remove(row)
        for win in self.windows.list_windows():
            marker = "● " if win.is_focused else "  "
            row = Gtk.ListBoxRow()
            row.app_id = win.app_id
            row.set_child(Gtk.Label(label=f"{marker}{win.app_id}\n{win.title}", xalign=0))
            self.listbox.append(row)

    def use_focused(self, *_args: object) -> None:
        window = self.windows.focused_window()
        if window:
            self.set_target(window.app_id)

    def on_row_selected(self, _box: Gtk.ListBox, row: Gtk.ListBoxRow | None) -> None:
        if row is not None:
            self.set_target(row.app_id)

    def set_target(self, app_id: str) -> None:
        self.selected_app_id = app_id
        self.target_label.set_label(f"Target matcher: app-id={app_id}")

    def on_opacity_changed(self, scale: Gtk.Scale) -> None:
        self.opacity_value.set_label(f"{scale.get_value() * 100:.0f}%")

    def current_rule(self) -> GlassRule | None:
        if not self.selected_app_id:
            self.result.set_label("Select a window or focused app-id before applying.")
            return None
        return GlassRule(WindowRuleTarget(app_id=self.selected_app_id), GlassProfile(opacity=self.opacity.get_value()))

    def on_apply(self, *_args: object) -> None:
        rule = self.current_rule()
        if rule is None:
            return
        result = self.apply_service.apply([rule])
        self.result.set_label(("Success: " if result.ok else "Error: ") + result.message)
        self.refresh_status()

    def on_undo(self, *_args: object) -> None:
        result = self.apply_service.undo()
        self.result.set_label(("Success: " if result.ok else "Error: ") + result.message)


def run() -> int:
    if Gtk is None:
        print("GTK4/PyGObject is required to run Niri Glass Studio.")
        return 1
    app = Gtk.Application(application_id="dev.niri.GlassStudio", flags=Gio.ApplicationFlags.DEFAULT_FLAGS)
    app.connect("activate", lambda application: MainWindow(application).present())
    return app.run()
