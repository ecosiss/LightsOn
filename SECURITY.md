# Security policy

For the current alpha, send reproducible security findings privately to the maintainer through the repository's private vulnerability reporting channel when enabled. If no private channel is listed, request one without posting exploit details, serial numbers or system dumps.

Run as a normal user. The webview loads bundled assets and has narrowly scoped window permissions. The providers trust the local OpenRGB SDK and the OpenRazer service on the user's session bus. The SDK does not authenticate peers. Keep it on loopback, especially on shared machines. An explicit request can start the distribution's `/usr/bin/openrgb` with fixed arguments. No general shell or raw USB API is exposed. Profiles are untrusted JSON, not code. Hardware capability checks are mandatory even for locally saved profiles.

Treat exported profiles as private: they can contain names, labels, stable device fingerprints and preferences. The separate diagnostic export contains counts, error flags and version only. Never upload raw descriptors, system logs, access tokens or credentials. Process matching is opt-in and returns only configured names from the current user's processes. The application has no cooling write path.

No telemetry, remote updater or privileged daemon is included. Distribution scripts verify local package integrity against a supplied manifest; only trust a manifest obtained through an authenticated source. Before public distribution review dependency advisories and licenses, sign releases outside the repository and test package installation and removal in clean environments.
