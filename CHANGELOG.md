# Release notes

## [0.2.0-alpha.2](https://github.com/ecosiss/LightsOn/releases/tag/v0.2.0-alpha.2) · Linux prerelease

- Published Arch, DEB, RPM and AppImage downloads with SHA-256 checksums. [Installation checks](docs/qa.md#distribution-checks) cover seven Linux environments.
- Replaced the green interface accents and desktop icon with silver and blue.
- Added a motherboard preview with selectable OpenRGB lighting channels. Named fan zones can show a fan preview.
- Added read-only fan channel history and a fan model alongside active tachometer readings.
- Moved Linux package output to `releases/linux-x86_64/`. The AppImage builder can retry the official runtime download through a second GitHub URL with the same checksum.

## 0.2.0-alpha.1 · local Linux preview

- Replaced six workspaces and the animated canvas with Lighting, Cooling and Settings. Discovery is the only source of connected devices. Moved test hardware into the test suite.
- Added per-device previews, compatible-device sync, a global power switch, channel selection and a compact local profile menu. Existing version 1 JSON files remain readable.
- Added local OpenRGB startup, capability-checked native effects, brightness mapping, and a Linux session-bus adapter for the Huntsman V3 Pro Mini. Lighting output still needs physical qualification.
- Grouped read-only Linux temperature and RPM channels by controller. History sampling runs while Cooling is visible. Added opt-in diagnostic counts.
- Added hardware-free desktop tests and repository instructions for development agents.

## 0.1.0-alpha.1 · local Linux preview

* Native Tauri window, tray, configurable startup, six workspaces and original SVG devices.
* Layered lighting, 13 local effects, spatial editing, masks, color picker and local profiles.
* Linux read-only monitoring, 60-sample history and simulated curve/hub editor.
* Experimental OpenRGB discovery and explicit single-frame Direct output.
* Linux package recipes, offline installer and automated tests.

**Known limits:** physical OpenRGB output unverified, live layouts generic, no physical fan control, no continuous hardware animation, screen or audio sync. Software-rendered previews can be CPU-intensive. Linux distribution qualification, public releases, Windows and AUR pending.
