# Contributing

Install the prerequisites in [README](README.md), then run from the project root:

```sh
npm ci
npm run lint
npm test
npx playwright install --only-shell chromium
npm run test:ui
npm run build
cd src-tauri
cargo fmt --check
cargo clippy --locked --release --all-targets --features tauri/custom-protocol -- -D warnings
cargo test --locked --release --features tauri/custom-protocol
```

Use `npm run format` for the editor and `cargo fmt` for Rust. Regenerate notices after dependency changes with `node scripts/notices.mjs`. Include relevant tests, platform details and native screenshots for layout changes. Keep fixture data anonymous and avoid touching physical hardware from automated tests.

For new devices, cite model-specific documentation, provide sanitized descriptors, disconnect cases, capability limitations and actual observations. Follow the [compatibility evidence rules](docs/compatibility.md). Do not include proprietary renders or vendor software. Read [the code of conduct](CODE_OF_CONDUCT.md).
