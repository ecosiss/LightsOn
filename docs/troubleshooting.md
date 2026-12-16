# Troubleshooting

**No compatible RGB devices detected.** Use the native app. A browser-only development session has no providers. In **Settings**, enable the relevant provider and expand **Hardware permissions**. After reconnecting or configuring a device press **F5**.

**OpenRGB is installed but offline.** Choose **Start local server** in Settings when available. If OpenRGB is already open, enable its SDK on `127.0.0.1:6742` instead. Check with `ss -ltn 'sport = :6742'`. Configure the supported device and header lengths in OpenRGB. Check your distribution's OpenRGB udev rules. Do not run the desktop app as root. If the SDK is up but a controller is missing, check the provider error and supported modes in Diagnostics.

**Keyboard is dark in the preview.** A controller can report Off at startup. Choose Static to edit a color. Apply sends it. The SDK may report a default or cached mode, not physical state. A single combined zone cannot control individual keys. Close conflicting software before testing. Restore a known working mode in the original provider if necessary.

**OpenRazer shows zero devices.** Check `systemctl --user status openrazer-daemon`, kernel module compatibility and the device's connection. The current adapter accepts only the [documented product](compatibility.md). If multiple devices are synchronized in the daemon, disable its synchronization for independent control.

**Missing temperature or fan.** Check the relevant kernel driver and available hwmon channels. A dash means no valid reading. Zero is a numeric reading. The application cannot identify downstream fans on a splitter. Cooling is monitoring only. Hardware protections and firmware fan curves stay in charge.

**Window hidden.** Use Show Lights On in the tray or launch the same application again. Disable Close to system tray on desktops without indicator support. The standard AppImage requires system WebKitGTK 4.1; see [installation](installation.md).

Before reporting a problem, record the app version, provider version, kernel and desktop. Use **Settings → Diagnostics → Export anonymous counts**. Review screenshots for private details. Do not attach raw hardware logs or profile files by default.
