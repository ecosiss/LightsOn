# Security policy

For the current alpha, send reproducible security findings privately to the maintainer through the repository's private vulnerability reporting channel when enabled. If no private channel is listed, request one without posting exploit details, serial numbers or system dumps.

Run as a normal user. The webview loads bundled assets and has narrowly scoped window permissions. Rust connects to the local OpenRGB SDK only. The SDK assumes a trusted local server; it does not authenticate peers. Do not expose it to untrusted networks. Profiles are untrusted JSON, not code. Hardware capability checks are mandatory even for locally saved profiles.

No telemetry, remote updater or privileged daemon is included. Distribution scripts verify local package integrity against a supplied manifest; only trust a manifest obtained through an authenticated source. Before public distribution review dependency advisories and licenses, sign releases outside the repository and test package installation and removal in clean environments.
