# <img src="public/mark.svg" width="32" height="32" alt=""> Lights On

Lights On is a Linux desktop app for setting RGB and ARGB lighting, saving device profiles, and checking temperatures and fan speeds. It runs locally as your desktop user. No account or internet connection is needed to control your hardware.

**0.2.0-alpha.1** · Linux x86_64 · [MIT license](LICENSE)

[Installation](docs/installation.md) · [Hardware compatibility](docs/compatibility.md) · [Troubleshooting](docs/troubleshooting.md) · [Build from source](#development) · [Contributing](CONTRIBUTING.md)

## Quick start

1. [Run a Linux build](docs/installation.md) or [build from source](#development). Lights On opens on your last connected device when available.
2. If the list is empty, open **Settings → Hardware providers**. For an installed OpenRGB, choose **Start local server** or enable its SDK in OpenRGB. Press **F5** to refresh.
3. In **Lighting**, select a device. Choose **Static** if the effect says **Lights off**, then pick a color and adjust brightness. The image previews your edits locally.
4. Choose **Apply** to send the settings and save the profile. To share an effect, enable **Sync All**, review any excluded devices, then choose **Apply to all**.

**Ctrl+S** saves a profile without sending anything to hardware. The global power switch takes effect immediately. Use the profile menu to duplicate, rename, import or export profiles, including version-one files. Optional startup, schedule and application rules select a profile locally.

## What works with my hardware?

| Connection | What Lights On can do | What you need |
| --- | --- | --- |
| [OpenRGB](https://openrgb.org/) | Set colors and supported effects on eligible devices. For a multichannel Direct controller, use **Static → Advanced → Channel**. | A local SDK server that supports protocol v3 at `127.0.0.1:6742`. |
| [OpenRazer](https://openrazer.github.io/) | Control supported effects on the Huntsman V3 Pro Mini (`1532:02b0`). | A running OpenRazer user daemon and the matching device. |
| Linux `hwmon` | View temperatures, fan RPM, and recent readings in **Cooling**. | A kernel driver exposing readable sensor channels. |

**Cooling is read-only.** Firmware retains control of fans and pumps. A SATA-powered hub needs a separate data connection. If a splitter exposes one RPM signal, Lights On displays one reading for the group.

Press **Ctrl+1**, **Ctrl+2** or **Ctrl+3** for Lighting, Cooling or Settings. **Settings → Diagnostics** shows the effects reported for each connected device and can export anonymous counts.

## Development

The frontend uses React, TypeScript and Vite. Tauri 2 runs the desktop window and Rust hardware providers. See the [architecture guide](docs/architecture/README.md) for the discovery and apply flow.

Use Node.js 24 or newer, npm, current stable Rust with `rustfmt` and `clippy`, a C/C++ toolchain, pkg-config and [Tauri's Linux prerequisites](https://v2.tauri.app/start/prerequisites/). The native build needs WebKitGTK **4.1**, GTK 3, Ayatana AppIndicator and D-Bus development files. Examples for the build host:

```sh
# Arch / CachyOS
sudo pacman -S --needed base-devel webkit2gtk-4.1 gtk3 libayatana-appindicator dbus librsvg openssl patchelf

# Debian / Ubuntu with WebKitGTK 4.1
sudo apt install build-essential pkg-config libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev libdbus-1-dev librsvg2-dev libssl-dev patchelf

# Fedora (package availability varies by release)
sudo dnf install gcc gcc-c++ make pkgconf-pkg-config webkit2gtk4.1-devel gtk3-devel libayatana-appindicator-gtk3-devel dbus-devel librsvg2-devel openssl-devel patchelf
```

Clone the repository if you do not already have a checkout:

```sh
git clone https://github.com/Vlxlxy/lightson---oc-chat.git
cd lightson---oc-chat
```

From the repository root, start the desktop app:

```sh
npm ci
npm run tauri -- dev
```

After closing development mode, build and run the optimized executable:

```sh
npm run tauri -- build --no-bundle
./src-tauri/target/release/lights-on
```

See [packaging](docs/installation.md#packaging) for Arch, DEB, RPM and AppImage builds.

### Testing without hardware

After `npm ci`, run the frontend checks below. Playwright starts its own server, so close any running development server first.

```sh
npm run lint
npm test
npx playwright install --only-shell chromium
npm run test:ui
npm run build
```

`npm run dev` opens a browser-only development server at `http://127.0.0.1:1420`. An empty device list is expected. Test providers run only in automated tests. [Contributing](CONTRIBUTING.md) lists the Rust formatting, Clippy and protocol checks.

### Working with Codex

Grant the Codex GitHub connection access to `Vlxlxy/lightson---oc-chat` and select this repository when creating an environment. Start with [AGENTS.md](AGENTS.md) for project conventions, build commands and hardware constraints. Use a topic branch from `main` and open a pull request for review.

## Status and next work

Both lighting adapters are experimental. A successful request confirms that the command was sent; it cannot verify the physical LEDs. Devices without matching product artwork use a category view. See [local test results](docs/qa.md) for what has been checked.

Priorities: verify light output and disconnect recovery on individual hardware revisions, qualify package installation on clean distributions, expand documented model coverage, and measure idle use on additional desktops. Physical cooling awaits a verified autonomous fail-safe.

[Design](docs/DESIGN_SPEC.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md) · [Third-party notices](packaging/NOTICE.txt)
