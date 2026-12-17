# Linux installation

Choose a [Linux x86_64 download](../releases/), verify its checksum and use the [install command for your distribution](../README.md#installation). The published DEB, RPM and AppImage require glibc 2.39 or newer. On older systems, [build from source](../README.md#build-from-source) if the required libraries are available.

## Standalone

The AppImage needs GTK 3, WebKitGTK 4.1 and Ayatana AppIndicator. Install those libraries with your distribution's package manager. If FUSE is unavailable, add `--appimage-extract-and-run` to the second command.

```sh
chmod +x Lights-On-0.2.0-alpha.2-x86_64.AppImage
./Lights-On-0.2.0-alpha.2-x86_64.AppImage
```

To remove the standalone app, quit Lights On and delete the AppImage.

## Native packages

The package manager installs the app as `lights-on` and resolves the dependencies. Open the app as your regular desktop user.

| System | Package | Removal command |
| --- | --- | --- |
| Arch Linux, CachyOS | `.pkg.tar.zst` | `sudo pacman -R lights-on` |
| Debian, Ubuntu | `.deb` | `sudo apt remove lights-on` |
| Fedora | `.rpm` | `sudo dnf remove lights-on` |
| openSUSE Tumbleweed | `.rpm` | `sudo zypper remove lights-on` |

Before removing the app, disable **Launch on startup** in Settings and quit from the tray if enabled. Removing a package preserves your local profiles.

If your desktop has no system tray, leave **Close to system tray** off. GNOME may require an AppIndicator extension. Window positioning depends on your Wayland compositor.

## Permissions and background work

Run the GUI without root. Linux monitoring reads what the kernel already grants. OpenRGB owns hardware access. Follow [OpenRGB's udev instructions](https://openrgb.org/udev.html) for your specific model, usually supplied by the distribution's OpenRGB package. Do not grant blanket USB access. Enable the SDK on localhost only. No additional Lights On device rules or privileged services are needed. Startup and tray operation are optional; polling stops at exit.

OpenRazer is optional. Only install the [distribution packages](https://openrazer.github.io/) and matching kernel headers/modules for a supported device. Start its user daemon and use Refresh devices. The application links to libdbus on Linux even if no daemon is running.

## Build dependencies

Use Node.js 24 or newer, npm and stable Rust with `rustfmt` and `clippy`. Install [Tauri's Linux prerequisites](https://v2.tauri.app/start/prerequisites/) with the command for your distribution.

```sh
# Arch / CachyOS
sudo pacman -S --needed base-devel webkit2gtk-4.1 gtk3 libayatana-appindicator dbus librsvg openssl patchelf

# Debian / Ubuntu with WebKitGTK 4.1
sudo apt install build-essential pkg-config libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev libdbus-1-dev librsvg2-dev libssl-dev patchelf

# Fedora (package availability varies by release)
sudo dnf install gcc gcc-c++ make pkgconf-pkg-config webkit2gtk4.1-devel gtk3-devel libayatana-appindicator-gtk3-devel dbus-devel librsvg2-devel openssl-devel patchelf
```

Follow the [source build steps](../README.md#build-from-source) to launch the desktop window. The [test suite](../CONTRIBUTING.md) runs without physical devices.

## Packaging

After `npm ci`, from a clean, committed Git checkout, run:

```sh
node scripts/notices.mjs
npm run tauri -- build --bundles deb,rpm
bash scripts/appimage.sh
# On Arch with makepkg, fakeroot and zstd:
bash scripts/arch.sh
bash scripts/release.sh
bash releases/linux-x86_64/install.sh --check
```

The image script requires curl, squashfs-tools, and the pinned SHA-256-checked x86_64 Type 2 runtime (or pass a local copy as argument one). The optional Arch script creates a local binary archive, populated PKGBUILD and package, without installing dependencies. Use an empty `releases/linux-x86_64/` for each version. The separate arch-local build stays in `release/` and must not be published. Inspect package metadata and third-party notices, then test on the target OS before publishing. GitHub Actions prepares a draft release for matching `v` tags.

For a local build, the output directory also contains `install.sh` and `uninstall.sh`. The installer selects the package for your system, verifies its checksum and asks before running the package manager. Use `--check` to inspect the selection without installing. `--portable` uses the AppImage and installs under `~/.local/bin` and `$XDG_DATA_HOME` (default `~/.local/share`).

To rebuild the published Arch package from its pinned source, use `makepkg -s` inside [`packaging/aur`](../packaging/aur/) on an up-to-date Arch system with `base-devel` installed. Run `makepkg` as a regular user.
