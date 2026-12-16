# Desktop architecture

`src/main.tsx` mounts a React shell inside the Tauri 2 webview. A single Zustand store holds the selected tab, preferences, active profile, last discovery report, command state and last sensor sample. Zod validates local JSON. No web server runs in packaged builds. Tauri provides window state, single instance, tray, startup and native export dialogs. The app identifier remains stable for upgrades.

## Discovery and lighting

1. `refresh()` calls `discover(rgb, razer)` on startup, manual refresh or provider change. The Rust command returns eligible `Device`s and separate provider errors. Missing providers never create rows. The app sorts keyboards first, retains a previous selection when present and otherwise selects the first result.
2. `providers.rs` negotiates SDK v3 with loopback OpenRGB, enforces time, packet and count bounds and converts recognized modes to `Effect` records. IDs hash stable descriptor fields, serial and location; the latter two are not returned. They are local matching keys, not a privacy guarantee. The Linux adapter in `providers/razer.rs` checks an already owned D-Bus name, product IDs and available methods. `start_openrgb` is a separate user action. Exit reaps only its own subprocess.
3. `choice` resolves profile overrides, old layer preferences and available modes. The picture is an editor preview, not LED readback. `targets` limits Sync All to devices supporting the selected effect. Static brightness scales RGB unless the provider has a native dimmer. Relative sliders map to the advertised range, including reversed scales.
4. `apply` passes typed frames to Rust. A nonblocking mutex serializes lighting operations on the blocking thread pool. Each provider re-enumerates and validates its own batch before writing. OpenRGB emits a native mode or custom mode and, when needed, a full LED buffer. Partial channel edits use other colors from the current SDK buffer. OpenRazer calls individual D-Bus methods. Cross-provider work is not atomic; a later failure cannot roll back prior writes.
5. Apply saves locally after successful submission. Global power uses an in-memory restore set scoped to connected IDs. It cannot reconstruct unknown physical state. Legacy layer files can additionally send one rendered frame to a compatible Direct device through Advanced.

## Persistence and monitoring

Preferences load from `lights-on-v2` with fallback to `lights-on-v1`. Imported profiles are validated as version-one objects and assigned fresh local IDs. The optional `lights` map holds per-device choices. Historical IDs, geometry and curve fields round-trip as data only. Profile files are capped at 1 MiB. Schedule and Linux process-name checks only run when configured, every ten seconds. No process arguments or executable paths are collected.

`monitoring.rs` reads `/sys/class/hwmon`, `/sys/class/drm` and procfs. `Cooling.tsx` keeps up to 60 samples in memory while mounted, skips hidden pages, and waits for each request to finish. Diagnostics can request a snapshot and export counts. There is no privileged helper or fan-write command.

## Prerequisites for any cooling write proposal

Require a documented controller and firmware revision, explicit ownership, bounded duty and ramp limits, a valid temperature source, stall handling, hardware-enforced recovery and independent over-temperature protection. Verify autonomous return to safe control after lost sensors, disconnects, suspend, crashes, loss of power and a stopped or hung application. An exit handler alone is insufficient. Until independently validated, keep the integration read-only.
