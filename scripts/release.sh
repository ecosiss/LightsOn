#!/usr/bin/env bash
# Run after tauri build --bundles deb,rpm, appimage.sh and optional arch.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./package.json").version')
base="Lights-On-$version"
test "$(node -p 'require("./src-tauri/tauri.conf.json").version')" = "$version"
[[ -z ${GITHUB_REF_NAME:-} || $GITHUB_REF_NAME == "v$version" || ${GITHUB_REF_TYPE:-} != tag ]]
out=releases/linux-x86_64
mkdir -p "$out"
install -m644 "src-tauri/target/release/bundle/deb/Lights On_${version}_amd64.deb" "$out/$base-amd64.deb"
install -m644 "src-tauri/target/release/bundle/rpm/Lights On-$version-1.x86_64.rpm" "$out/$base-x86_64.rpm"
test -f "$out/$base-x86_64.AppImage"
install -m755 scripts/{install,uninstall}.sh "$out/"
install -m644 CHANGELOG.md "$out/RELEASE-NOTES.md"
git diff --quiet HEAD -- || { echo "Commit tracked changes before packaging." >&2; exit 1; }
git archive --format=tar.gz --prefix="lights-on-$version/" -o "$out/$base-source.tar.gz" HEAD
cd "$out"
find . -maxdepth 1 -type f ! -name SHA256SUMS -printf '%f\0' | sort -z | xargs -0 sha256sum > SHA256SUMS
sha256sum -c SHA256SUMS
