# Troubleshooting

* **I see the example keyboard.** Check the source in the title bar. Simulation mode is an independent editor data source. Connected count always describes SDK discovery.
* **OpenRGB: Offline.** Start its SDK server on `127.0.0.1:6742`. Check `ss -ltn 'sport = :6742'`. In Settings → Hardware Providers enable OpenRGB, then refresh. Lights On retries visible scans every 15 seconds. If another operation is busy, retry after it finishes.
* **Send frame disabled.** Check [device capabilities](compatibility.md). Refresh after disconnection. A compatible controller must report a complete Direct layout. If a color looks wrong, check overrides, brightness, layer masks and the topmost opaque layer.
* **Missing RPM or temperature.** Switch to Live hardware, check that monitoring is enabled, and compare with `sensors` and `/sys/class/hwmon/`. Missing channels are not zero. One splitter may provide only one RPM signal. Driver-specific scaling and labels can differ from firmware.
* **No tray icon.** Launch the app again to show the existing window. Check desktop AppIndicator support and disable Hide in tray.
* **Image fails to open.** Run it in a terminal as your desktop user. Check execution permissions, FUSE, WebKitGTK 4.1 and the build's target distribution. On Wayland, try `GDK_BACKEND=x11` with XWayland to distinguish compositor issues. Do not disable the WebKit sandbox.
* **Layout cramped.** Double-click a panel divider, lower the interface scale or restore panel widths under General.
* **Profile did not reload.** Save with Ctrl+S before quitting and check the startup profile. Export important documents as JSON before migrating desktop data.

Report reproducible problems with the version, package, desktop, source mode and steps. **Settings → Diagnostics** exports a reduced JSON report. Review attachments before sharing them.
