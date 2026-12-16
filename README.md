# Lights On

Linux-first desktop utility for RGB and ARGB lighting and read-only cooling monitoring. **0.2.0-alpha.1** uses Tauri 2, Rust, React and TypeScript. The desktop app runs locally, without an account or Internet connection.

## Use it

1. [Install or run a Linux build](docs/installation.md) as your desktop user. Lighting opens on the last available device or the first eligible controller.
2. If the list is empty, check **Settings → Hardware providers**. For an installed OpenRGB, choose **Start local server**, or enable its SDK on `127.0.0.1:6742` yourself. Use **F5** after reconnecting a device. Supported OpenRazer devices use the user daemon.
3. Select a device. If the effect says **Lights off**, choose **Static** or use the switch beside its name. Adjust color and brightness. The image previews your edits locally. **Apply** sends the settings and saves the profile. **Sync All** lists exclusions before you apply. The global power switch sends immediately.
4. In **Cooling**, choose a controller or temperature channel. Only readings exposed by the kernel are available. **Settings → Diagnostics** lists detected effects and can export anonymous counts.

**Ctrl+1/2/3** switches tabs. **Ctrl+S** saves locally without sending. Use the profile dropdown to select, duplicate, rename, import or export. Existing v1 profiles are supported. Startup, schedule and process-name rules select a profile locally; they do not operate hardware.

## Development

Use Node.js 24 or newer, npm, current stable Rust with `rustfmt` and `clippy`, a C/C++ toolchain, pkg-config and [Tauri's Linux prerequisites](https://v2.tauri.app/start/prerequisites/). The native build needs WebKitGTK **4.1**, GTK 3, Ayatana AppIndicator and D-Bus development files. Examples for the build host:

```sh
# Arch / CachyOS
sudo pacman -S --needed base-devel webkit2gtk-4.1 gtk3 libayatana-appindicator dbus librsvg openssl patchelf

# Debian / Ubuntu with WebKitGTK 4.1
sudo apt install build-essential pkg-config libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev libdbus-1-dev librsvg2-dev libssl-dev patchelf

# Fedora (package availability varies by release)
sudo dnf install gcc gcc-c++ make pkgconf-pkg-config webkit2gtk4.1-devel gtk3-devel libayatana-appindicator-gtk3-devel dbus-devel librsvg2-devel openssl-devel patchelf
```

From the repository root:

```sh
npm ci
npm run tauri -- dev
# After closing development mode:
npm run tauri -- build --no-bundle
./src-tauri/target/release/lights-on
```

For a hardware-free environment, `npm run dev` serves the frontend at `127.0.0.1:1420`. An empty device list is expected. Use `npm run lint`, `npm test`, `npx playwright install --only-shell chromium`, `npm run test:ui` and `npm run build`. [Contributing](CONTRIBUTING.md) includes the Rust checks. [Packaging](docs/installation.md#packaging) covers DEB, RPM, Arch and AppImage.

## Status and next work

OpenRGB SDK v3 and the Linux OpenRazer adapter are experimental. A successfully sent request does not prove the LEDs changed. Model-specific art is limited; other devices use category views. Cooling never writes fan, PWM or pump settings. Shared hubs expose only their upstream data channels. See [compatibility](docs/compatibility.md) and [troubleshooting](docs/troubleshooting.md).

Priorities: verify light output and disconnect recovery on individual hardware revisions, qualify package installation on clean distributions, expand documented model coverage, and measure idle use on additional desktops. Physical cooling awaits a verified autonomous fail-safe.

[Agent guide](AGENTS.md) · [Architecture](docs/architecture/README.md) · [Design](docs/DESIGN_SPEC.md) · [QA](docs/qa.md) · [Changes](CHANGELOG.md) · [Security](SECURITY.md) · [MIT](LICENSE)
