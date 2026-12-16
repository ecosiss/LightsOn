# Lights On · One app. Every light.

Linux desktop lighting editor and hardware monitor. **0.1.0-alpha.1** runs as a Tauri 2 application with a Rust backend and an embedded React editor. Use it without a controller in Simulation mode or inspect Linux sensors and connect to a local OpenRGB SDK server.

![Lights On running on Linux, Lighting Studio with simulated keyboard, mouse, shared ARGB fans and memory](docs/screenshots/1280x720/studio.png)

## Try it

1. Follow [Linux installation](docs/installation.md). For a standalone AppImage, make it executable and run it as your desktop user.
2. In **Simulation mode** try the **L** tool, click some keys and choose **+ → Static** in Effect layers. Edit a swatch. Press **Space** to pause playback and **Ctrl+S** to save the profile. The simulation includes ten devices; expand Hidden devices to add more to the canvas.
3. Switch the top-right source to **Live hardware**. Open **Monitor** to see what Linux exposes, including fan tachometers where available. It works without OpenRGB.
4. For lighting, start the local SDK server in OpenRGB. Refresh **Devices**. Choose a controller with Direct support, set a color and brightness, then **Send frame**. This sends a single snapshot. Check the physical result. The SDK does not acknowledge the LEDs' state.

Live lighting is experimental. **Physical cooling is read-only**. Fan curves, hub wiring and per-fan labels are simulation features. No device model has been qualified on physical RGB hardware for this build. [Compatibility and limitations](docs/compatibility.md).

## Workspaces

|Workspace|What to try|
|---|---|
|[Devices](docs/screenshots/1920x1080/devices.png)|Search the tree, select a zone, inspect reported modes, set device brightness or a solid override.|
|[Lighting Studio](docs/screenshots/1920x1080/studio.png)|Place devices on the common grid. Stack, mask and blend effects. Right-click a layer for grouping and duplication.|
|[Cooling](docs/screenshots/1920x1080/cooling.png)|Select a temperature and fan channel. Edit a five-point simulation curve. Compare shared SATA-powered and USB examples.|
|[Monitor](docs/screenshots/1920x1080/monitor.png)|Select up to four signals. History and ranges cover the last 60 samples.|
|[Profiles](docs/screenshots/1920x1080/profiles.png)|Duplicate, export or import version 1 JSON (1 MiB maximum). Assign startup, daily local-time and Linux process launch triggers.|
|[Settings](docs/screenshots/1920x1080/settings.png)|Configure providers, preview rate, scaling, tray and startup. Search compatibility or export redacted diagnostics.|

All screenshots show the Linux application in simulation. [All three capture sizes](docs/screenshots).

**Shortcuts:** V select · H pan · B box select · L LEDs · Shift + click extends selection · Esc clears · Ctrl+Z / Ctrl+Y undo / redo · Ctrl+1…9 switch profiles. Switching saves pending profile edits. Profile triggers work while Lights On runs, change the local composition and do not send hardware commands.

## Build

Install the [Linux Tauri prerequisites](https://v2.tauri.app/start/prerequisites/), Rust stable, Node 24+ and npm. From this directory:

```sh
npm ci
npm run tauri -- dev
```

For an optimized executable run `npm run tauri -- build --no-bundle`. Output: `src-tauri/target/release/lights-on`. `npm run dev` alone serves only a development preview.

[Troubleshooting](docs/troubleshooting.md) · [Architecture](docs/architecture/README.md) · [Design references](docs/design-references/README.md) · [Design system](docs/design-system.md) · [QA](docs/qa.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)
