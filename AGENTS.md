# Lights On: instructions for contributors and coding agents

These instructions apply throughout this repository. Work in the existing Tauri app. Keep one shared Git history for Codex, OpenCode, DeepSeek and human contributors. Inspect `git status -sb`, the branch, recent commits and remotes first. Preserve local edits, use topic branches for review, and never force-push or publish a build without permission.

## Permanent rules

- Never display simulated hardware in production. Enumeration must come from an enabled provider. Missing hardware gets the empty state.
- Never fabricate hardware compatibility. Separate documentation, successful discovery, a sent command and a measured physical result.
- Preserve working backend integrations, version-one profiles, device identities and local preferences. Test migrations with old files.
- Avoid generic AI-generated interface designs. Keep Lighting, Cooling and Settings as the only primary tabs. Use the selected hardware as the focal point.
- Keep the application lightweight. No idle animation loops, remote UI assets or unnecessary daemons.
- Detect only relevant hardware and software dependencies. Do not scan installed applications, user files or arbitrary USB equipment. Only explicit local profile rules may match process names.
- Use verified hardware integrations. Check model identifiers or provider descriptors, validate capabilities on each write, and honor shared channels.
- Preserve existing thermal protections. Cooling is read-only. Never infer PWM control from a tachometer or ARGB header.

## Where to work

- `src/main.tsx` owns the desktop shell, tabs, shortcuts and optional local selection rules. `src/store.ts` is the Zustand state and Tauri command boundary; `src/model.ts` validates preferences and profiles with Zod.
- `src/Lighting.tsx`, `src/Cooling.tsx`, `src/Settings.tsx` and `src/Profiles.tsx` compose the screens and profile dialog. Reuse `src/controls.tsx` and the variables in `src/style.css`. Use Inter, 13 px body text, compact neutral graphite surfaces, tabular readings and restrained blue selection/action colors. See [design rules](docs/design-system.md).
- `src/hardware/Viewer.tsx` maps provider/product/layout to lazy local WebP art. `scripts/artwork.py` draws keyboard and RAM artwork. `scripts/models.py` and `scripts/model-images.py` produce the motherboard and fan renders. Never substitute a different model's photo or infer a fan from an ARGB header. Keep attribution and redistribution evidence. `src/engine.ts` and `src/hardware/geometry.ts` render imported legacy layer frames.
- `src-tauri/src/main.rs` registers Tauri commands, tray, single-instance, startup and provider lifetime. Keep blocking I/O off the webview thread and serialize lighting operations. Restrict command arguments; keep `src-tauri/capabilities` and CSP minimal.
- `src-tauri/src/providers.rs` implements a bounded OpenRGB loopback SDK client. Preserve v3 negotiation, identity and frame checks, inverted ranges and per-zone restrictions. `providers/razer.rs` uses Linux session D-Bus with method and ID checks. Avoid duplicate writers. No automatic hardware writes on startup, discovery, profile selection or preview.
- `src-tauri/src/monitoring.rs` reads Linux hwmon, procfs and DRM. Missing, faulted and zero are distinct. One tachometer is one channel. SATA supplies power only. Any future cooling proposal needs documented model-specific limits, autonomous firmware fallback on process failure and independent fault testing before exposing controls.

## Development and checks

Target Linux first, including Arch/CachyOS, Debian-based releases and Fedora. Keep OS-specific APIs behind Rust platform gates for future ports. Run the GUI unprivileged. See [build dependencies](docs/installation.md#build-dependencies) for system packages. Use stable Rust, Node 24+, npm and both lockfiles. React 19 with strict TypeScript is built by Vite. Prefer small typed components, ordinary CSS, Rust `Result` errors and existing dependencies. Format with `npm run format` and `cargo fmt --manifest-path src-tauri/Cargo.toml`.

```sh
npm ci
npm run dev                        # browser only, no devices
npm run tauri -- dev               # native; run separately from Vite above
npm run lint                       # tsc, unused declarations, Prettier
npm test                           # Vitest
npx playwright install --only-shell chromium
npm run test:ui                    # Playwright starts its own Vite server
npm run build                      # create dist before custom-protocol Rust checks
cd src-tauri
cargo fmt --check
cargo clippy --locked --release --all-targets --features tauri/custom-protocol -- -D warnings
cargo test --locked --release --features tauri/custom-protocol
```

Tests require no devices. Keep all mock descriptors, clocks and readings in `tests/` or Rust `#[cfg(test)]` modules. Playwright injects the native boundary only in test pages. Never add a production flag, URL parameter or fallback for those fixtures. Test stale devices, bad lengths, provider loss, partial support and zero RPM. For UI work, inspect the running native app at 1280×720, 1920×1080 and 2560×1440. Keep private captures outside Git.

## Packaging and handoff

From root, use `npm run tauri -- build --no-bundle` for an optimized executable. Keep versions in the two manifests, lockfiles and Tauri config aligned. Regenerate `packaging/NOTICE.txt` with `node scripts/notices.mjs` after dependency changes. From a clean committed checkout and fresh `releases/linux-x86_64/`:

```sh
npm run tauri -- build --bundles deb,rpm
bash scripts/appimage.sh
bash scripts/arch.sh               # optional: Arch makepkg host
bash scripts/release.sh
bash releases/linux-x86_64/install.sh --check
```

The source archive uses Git HEAD. Exclude installation data, credentials, diagnostics, raw device descriptors, nonredistributable images and local test bundles. Review staged paths and diffs. Report what ran and which hardware or environments remain unverified. CI is in `.github/workflows/linux.yml`; a release draft requires a matching version tag. Never present local results as remote CI.

Prioritize working device discovery, explicit apply, accurate channel boundaries and low idle usage over extra features. Next checks: verify physical lighting and reconnects on individual hardware revisions, test installation on clean distributions and repeat [idle measurements](docs/qa.md) across desktops. Follow the [hardware evidence policy](docs/compatibility.md).
