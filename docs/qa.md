# Quality checks · 0.2.0-alpha.2

Local Linux x86_64 release checks. For reproduction commands see [AGENTS.md](../AGENTS.md#development-and-checks).

|Check|Local result|
|---|---|
|TypeScript, Prettier, rustfmt, Clippy with warnings denied|Passed|
|Rust release tests|5 passed, including a loopback OpenRGB server, descriptor validation, mode packets and read-only sensor fixtures|
|Vitest|5 passed for profile and effect behavior|
|Playwright|6 passed, covering absence of hardware, Sync All, power, channel selection, sensor states and separate fan previews for RPM and lighting|
|Packaging|Built x86_64 DEB, RPM, Arch package and AppImage. No system installation performed.|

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
