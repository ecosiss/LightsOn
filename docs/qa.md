# Quality checks · 0.2.0-alpha.2

Local Linux x86_64 release checks. For reproduction commands see [AGENTS.md](../AGENTS.md#development-and-checks).

|Check|Local result|
|---|---|
|TypeScript, Prettier, rustfmt, Clippy with warnings denied|Passed|
|Rust release tests|5 passed, including a loopback OpenRGB server, descriptor validation, mode packets and read-only sensor fixtures|
|Vitest|5 passed for profile and effect behavior|
|Playwright|6 passed, covering absence of hardware, Sync All, power, channel selection, sensor states and separate fan previews for RPM and lighting|
|Packaging|Built x86_64 DEB, RPM, Arch package and AppImage. No system installation performed.|

## Distribution checks

The [installation run](https://github.com/ecosiss/LightsOn/actions/runs/49956929331) passed all 14 launch checks. It used the DEB, RPM and AppImage from [Linux build 49919020097](https://github.com/ecosiss/LightsOn/actions/runs/49919020097) and built the [Arch package](../packaging/aur/PKGBUILD) from the same source revision, `c95e7e5`. The [container tests](../tests/packages/distro.sh) check SHA-256 digests and install the native package with each distribution's package manager.

| Clean x86_64 container | Native install and launch | AppImage launch |
| --- | --- | --- |
| Arch Linux | pacman passed | Passed |
| Debian 13 | APT passed | Passed |
| Ubuntu 24.04 and 26.04 | APT passed | Passed |
| Fedora 43 and 44 | DNF passed | Passed |
| openSUSE Tumbleweed | Zypper passed with a local unsigned RPM | Passed |

Each test launches the app as a regular user on a fresh Xvfb display, checks that Lighting rendered, sends **Ctrl+3** and checks for a visible change to Settings. The AppImage runs with `--appimage-extract-and-run` and the native package's runtime dependencies installed. The containers run offline during launch with WebKit's nested sandbox disabled for the test. These checks don't exercise FUSE, Wayland, real lighting output or the desktop tray.

On CachyOS the extracted Arch executable and the mounted AppImage both passed the same window check with WebKitGTK 4.1 supplied in an isolated environment. A pacman dry run resolved the missing WebKit dependency. No package was installed on that desktop.

## Native review

Ran the local AppImage with bundled WebKitGTK on CachyOS using a private Xvfb display, session bus and isolated application data. Inspected Lighting, Cooling and Settings at 1280×720, 1920×1080 and 2560×1440. Also checked the minimum 900×592 window. Reviewed the motherboard channel list, keyboard color preview, fan model and RPM history. Only reviewed screenshots for the README are tracked.

The running OpenRGB SDK exposed four controllers, including a keyboard with one combined zone and a motherboard with three addressable channels. The private test bus did not expose OpenRazer. A Linux tachometer showed around 490 RPM. The app did not associate it with any ARGB header. No physical lighting commands were issued. Physical color, brightness, zone ordering, disconnect recovery and OpenRazer writes remain unverified. Cooling has no write path.

## Observed resource use

One launch took **0.50 s** from process creation to a mapped window, not to completed discovery. At 1280×720 with software rendering, measured the launcher descendants including WebKit over one seven-second interval per view. CPU is user plus system CPU time divided by elapsed time, where 100% represents one logical CPU. Memory is the mean of the initial and final summed proportional set sizes from Linux `smaps_rollup`.

|View|CPU|PSS|
|---|---:|---:|
|Lighting, idle Static draft|0.14%|251.5 MiB|
|Cooling, 3 s sample interval|0.29%|272.1 MiB|

These short samples exclude Xvfb and the separately running hardware daemons. Repeat on native Wayland with the distribution WebKit and longer intervals before drawing conclusions about typical resource use.
