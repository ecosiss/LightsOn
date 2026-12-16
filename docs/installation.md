# Linux installation

The alpha targets x86_64. This repository contains build instructions; a GitHub release is not implied. Local builds depend on the build host's libc and other system libraries. Use a build produced for your distribution, or build from source.

## Standalone

The standard AppImage needs GTK 3, WebKitGTK 4.1 and Ayatana AppIndicator. Install them through the distribution package manager. FUSE must be available, or use `--appimage-extract-and-run` where supported. No desktop files are needed for a standalone run.

```sh
chmod +x Lights-On-0.2.0-alpha.1-x86_64.AppImage
./Lights-On-0.2.0-alpha.1-x86_64.AppImage
```

The separate **arch-local** test image includes a matching Arch WebKit runtime for the development machine. It prefers installed WebKit and otherwise uses bubblewrap and user namespaces to provide helper paths in a private mount namespace. This build is for local testing, not redistribution. Its filename in Downloads may be shortened to `Lights-On-0.2.0-alpha.1.AppImage`. Remove a standalone image by quitting the application and deleting the file.

## Package installation

Put `install.sh`, `uninstall.sh`, `SHA256SUMS` and the matching release package in one directory. Inspect the scripts and obtain the manifest from a trusted source; checksums detect corruption but cannot authenticate their own origin.

```sh
less install.sh
bash install.sh --check
bash install.sh
```

The installer identifies the distribution, package manager and architecture and verifies the selected file. Native installation asks before running the package manager with sudo; review its dependency transaction. `--check` only verifies selection and checksum for native packages. The AppImage fallback and `--portable` check library availability and install under `~/.local/bin` and `$XDG_DATA_HOME` (default `~/.local/share`). Use one package type at a time.

|Target family|Installation path|Runtime dependencies|
|---|---|---|
|Ubuntu, Debian, Mint, Pop!_OS|APT / DEB|libwebkit2gtk-4.1-0, libgtk-3-0 (or t64 equivalent), libayatana-appindicator3-1|
|Arch, CachyOS, EndeavourOS|pacman / pkg.tar.zst|webkit2gtk-4.1, gtk3, libayatana-appindicator|
|Fedora, openSUSE|DNF or Zypper / RPM|WebKitGTK 4.1, GTK 3 and Ayatana indicator; names depend on release|

Disable Launch on startup in Settings before uninstalling. Quit via tray if enabled. Run `bash uninstall.sh` for managed installations. Local profile data is preserved. Use the same steps before changing package types. For no tray support, keep Close to system tray off; GNOME may require an AppIndicator extension. Window positioning is compositor-dependent on Wayland.

## Permissions and background work

Run the GUI without root. Linux monitoring reads what the kernel already grants. OpenRGB owns hardware access. Follow [OpenRGB's udev instructions](https://openrgb.org/udev.html) for your specific model, usually supplied by the distribution's OpenRGB package. Do not grant blanket USB access. Enable the SDK on localhost only. No additional Lights On device rules or privileged services are needed. Startup and tray operation are optional; polling stops at exit.

## Packaging

OpenRazer is optional. Only install the [distribution packages](https://openrazer.github.io/) and matching kernel headers/modules for a supported device. Start its user daemon and use Refresh devices. The application links to libdbus on Linux even if no daemon is running.

After `npm ci`, from a clean, committed Git checkout, run:

```sh
node scripts/notices.mjs
npm run tauri -- build --bundles deb,rpm
bash scripts/appimage.sh
# On Arch with makepkg, fakeroot and zstd:
bash scripts/arch.sh
bash scripts/release.sh
```

The image script requires curl, squashfs-tools, and the pinned SHA-256-checked x86_64 Type 2 runtime (or pass a local copy as argument one). The Arch script creates a local binary archive, populated PKGBUILD and package, without installing dependencies. Use a clean `release/` for each version. Do not publish arch-local builds. Inspect package metadata, third-party notices and test on the target OS before publishing. GitHub Actions creates draft artifacts for matching `v` tags. AUR and Windows packages are future work. Flatpak would need review of host sensor visibility, SDK networking, autostart and tray portals; unrestricted host access is not an acceptable default.
