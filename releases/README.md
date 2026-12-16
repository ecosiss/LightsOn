# Lights On for Linux

**0.2.0-alpha.2** adds motherboard and fan previews, a channel selector and fan speed history. [Read the release notes](../CHANGELOG.md).

## Download a test build

1. Open [Linux builds on GitHub](https://github.com/ecosiss/lightson---oc-chat/actions/workflows/linux.yml?query=branch%3Amain+status%3Asuccess) while signed in.
2. Choose a successful `main` run. Under **Artifacts**, download `linux-x86_64` and extract the ZIP.
3. Open a terminal in the extracted folder. Check the files and start the AppImage:

```sh
sha256sum -c SHA256SUMS
chmod +x Lights-On-*-x86_64.AppImage
./Lights-On-*-x86_64.AppImage
```

If the list is empty or an artifact has expired, [build from source](../README.md#build-from-source). GitHub keeps test builds for a limited time. Tagged versions appear on [GitHub Releases](https://github.com/ecosiss/lightson---oc-chat/releases) once published.

## Choose a package

| File | Use it for |
| --- | --- |
| `.AppImage` | Run directly on x86_64 Linux with the [required system libraries](../docs/installation.md#standalone). |
| `.deb` | Install with APT on a compatible Debian or Ubuntu system. |
| `.rpm` | Install with DNF or Zypper on a compatible Fedora or openSUSE system. |
| `.pkg.tar.zst` | Install with pacman on Arch or CachyOS. Build it [locally](../README.md#arch-and-cachyos) with the included PKGBUILD template. |
| `-source.tar.gz` | Inspect or build the source at the packaged commit. |

Use the [installation commands for your distribution](../README.md#installation), or run `bash install.sh --check` in the extracted folder to check the package selection and checksum. Run `bash install.sh` to install.

The [packaging commands](../docs/installation.md#packaging) write local builds to `releases/linux-x86_64/`. Git tracks these instructions and the build scripts. The compiled files stay in the output folder and GitHub artifacts.
