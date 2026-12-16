#!/usr/bin/env bash
# Run after tauri build --bundles deb,rpm, appimage.sh and optional arch.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./package.json").version')
base="Lights-On-$version"
test "$(node -p 'require("./src-tauri/tauri.conf.json").version')" = "$version"
[[ -z ${GITHUB_REF_NAME:-} || $GITHUB_REF_NAME == "v$version" || ${GITHUB_REF_TYPE:-} != tag ]]
mkdir -p release
install -m644 "src-tauri/target/release/bundle/deb/Lights On_${version}_amd64.deb" "release/$base-amd64.deb"
install -m644 "src-tauri/target/release/bundle/rpm/Lights On-$version-1.x86_64.rpm" "release/$base-x86_64.rpm"
test -f "release/$base-x86_64.AppImage"
install -m755 scripts/{install,uninstall}.sh release/
install -m644 CHANGELOG.md release/RELEASE-NOTES.md
tar --transform="s,^,lights-on-$version/," --owner=0 --group=0 -czf "release/$base-source.tar.gz" \
  .gitignore .github README.md CONTRIBUTING.md CHANGELOG.md CODE_OF_CONDUCT.md SECURITY.md LICENSE \
  package*.json tsconfig.json index.html playwright.config.ts public src compatibility tests scripts packaging docs \
  src-tauri/{Cargo.toml,Cargo.lock,build.rs,tauri.conf.json,capabilities,icons,src}
cd release
find . -maxdepth 1 -type f ! -name SHA256SUMS -printf '%f\0' | sort -z | xargs -0 sha256sum > SHA256SUMS
sha256sum -c SHA256SUMS
