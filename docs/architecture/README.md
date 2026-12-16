# Lights On · engineering record

## Audit and implementation plan (2026-12-16)

The starting directory contained a separate 3D project, no Lights On sources, services, integrations or test suite. The supplied ZIP contains concepts and references, not drivers. The development host is CachyOS/KDE Wayland with OpenRGB installed, no SDK listener at inspection, and multiple hwmon sources. Rust and WebKitGTK 4.1 were missing; use isolated build dependencies for local verification.

1. Build a Tauri 2 window and test the native boundary. Rust owns loopback SDK transport, read-only kernel sampling and desktop integration. Never give WebView code arbitrary socket, process or file access.
2. Use React, TypeScript, Zustand and original vector drawings for the editor. Share device, LED and zone models across the explorer, studio, simulator and live providers. Keep the compositor independent of React. Persist versioned, validated local documents. Use the same schema for file import.
3. Build monitoring and simulated curves separately. Missing or invalid samples must create gaps. No path from a profile, sensor, curve, or USB device to a fan write.
4. Exercise the native binary and interactive workspaces, record screenshots and package Linux artifacts. Test the SDK with a loopback fixture; real controller qualification is a separate release gate. Defer Windows installers until Linux device tests pass.

## Provider review

- [OpenRGB SDK](https://openrgb.org/sdk.html) and [protocol](https://gitlab.com/CalcProgrammer1/OpenRGB/-/blob/master/NetworkProtocol.h): separate GPL-2.0-or-later server, stable older protocol negotiated over local TCP. Use bounded messages and check current descriptors, never trust controller indices from profiles. Only one lighting writer. Do not start a second hardware scan behind the user's back.
- [OpenRazer](https://openrazer.github.io/) (GPL-2.0): DKMS, daemon and D-Bus; future alternative owner for specific peripherals, not a concurrent writer. [HIDAPI](https://github.com/libusb/hidapi) (BSD/GPL/HIDAPI license choices) and [libusb](https://libusb.info/) (LGPL-2.1) would require model protocols and scoped device permissions. No raw HID/USB grants here.
- [Linux hwmon ABI](https://docs.kernel.org/hwmon/sysfs-interface.html): read `temp*_input` in millidegrees and `fan*_input` in RPM with optional labels and fault flags. Kernel drivers determine availability. [lm-sensors](https://github.com/lm-sensors/lm-sensors) is useful for comparison; board-specific calibration/labels may differ.
- [liquidctl](https://github.com/liquidctl/liquidctl) and [CoolerControl](https://docs.coolercontrol.org/) (GPL-3.0 family) support specific controllers; detection doesn't establish reliable autonomous recovery. Require documented limits and verified disconnect, process crash, sleep/resume, sensor fault and firmware fallback tests before enabling control. No manufacturer protocols or pump controls inferred.
- Original code: MIT. Tauri and its plugins use MIT/Apache-2.0, React/Vite/Zustand/Zod MIT, TypeScript Apache-2.0, Lucide ISC/MIT. System WebKitGTK/GTK are dynamically loaded. Keep third-party notices with distributions. External hardware applications are not vendored.

## Runtime boundaries

`src/main.tsx` owns desktop chrome, shortcuts, the preview clock, discovery and trigger timers. `src/store.ts` holds one Zustand document with a 50-step undo stack and a separate last-applied snapshot. `src/model.ts` validates version 1 JSON and persisted preferences. Saved profiles live in local WebView storage (`lights-on-v1`); there is no database service. Use explicit exports to transfer documents. Trigger associations live in preferences, not imported profiles. The current-user process-name check is opt-in per profile and runs at 10-second intervals.

`src/engine.ts` compiles masks and device coordinates before sampling. It blends the bottom layer first and applies per-device dimming last. Preview rendering is local. Reactive uses canvas interaction, Temperature uses the first valid temperature, Sequence steps through the palette. No input hooks, audio recording, screen capture or USB animation streaming.

`src-tauri/src/main.rs` exposes a small command set and serializes SDK operations. `providers.rs` connects only to loopback, validates protocol headers and lengths, rejects ambiguous controller identities and rechecks every frame against fresh descriptors before any send. Controller fingerprints are for matching, not authorization. A hot-plug during transmission can still interrupt a batch. Scans are retried on visibility and periodically; there is no automatic replay.

`monitoring.rs` reads the kernel independently of lighting. Sampling uses a single outstanding request; changing source clears history and cancels stale responses. Delays longer than three intervals introduce a gap. Physical cooling writes have no IPC command. A future Windows provider must expose the same bounded model, own its own permissions and resolve ownership with vendor software without terminating processes.
