# Alpha QA record

Local checks on CachyOS x86_64, 2026-12-16. No publishing or signing was performed.

* Built the Tauri 2 release executable against GTK 3 and WebKitGTK 4.1 using isolated build dependencies. Launched the native application on an isolated X11 display and reviewed all six workspaces at [1280×720](screenshots/1280x720), [1920×1080](screenshots/1920x1080) and [2560×1440](screenshots/2560x1440). The dense navigation overlapped at laptop width during development; the revised toolbar fits at 1280. Long inspectors scroll independently. The final native build was also viewed at 1400×860.
* Live monitoring reported 39 channels including seven fan channels on the test host. This is one machine's result, not a compatibility claim. The local OpenRGB server was offline. No real RGB writes or physical cooling tests. The local Arch test AppImage launched on the isolated display and was started in the desktop session.
* Three Rust tests cover loopback protocol and stale identity rejection, descriptor safety and monitoring. Five Vitest tests cover masks, dimming, missing temperatures, geometry, effects and import validation. Two Playwright integration tests cover editing and persistence, rejected import and mode separation in Chromium. See [contributing](../CONTRIBUTING.md) for commands.
* Generated DEB, RPM, AppImage and Arch packages locally. Package generation is distinct from successful installation. Remaining gates: clean distribution installs, compositor and tray coverage, suspend/resume, physical RGB and hot-plug testing, license review of final bundles, and release signing.

## Performance sample

One 1400×860 native release run in Xvfb with WebKit DMA-BUF rendering disabled, fresh preferences and a private D-Bus session. Window mapped in 0.50 s; the first screenshot showing the green navigation was observed at 0.61 s (includes capture overhead). Five-second process-tree samples using `/proc` CPU time and proportional set size:

|State|CPU, % of one core|Mean of endpoint PSS readings|
|---|---:|---:|
|Gaming preview, 15 fps setting|93.36|323 MiB|
|Same view paused|0.40|353 MiB|

The software-rendered animated preview is expensive. Pause with Space or reduce the preview rate under Performance. These are short local measurements, not GPU-accelerated desktop results or a memory trend. Separately, the Node compositor averaged 0.070 ms per four-device frame over 5,000 frames after 200 warm-ups (Gaming profile, compiled once per device). This excludes SVG painting, IPC and physical output. Recheck on real compositors before setting power or performance targets.
