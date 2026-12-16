#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./package.json").version.replace(/-/g, "_")')
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
out=$PWD/releases/linux-x86_64
mkdir -p "$out"
install -m755 src-tauri/target/release/lights-on "$tmp/"
install -m644 packaging/{NOTICE.txt,lights-on.desktop} src-tauri/icons/icon.png "$tmp/"
tar -czf "$tmp/lights-on-$version-x86_64.tar.gz" -C "$tmp" lights-on NOTICE.txt lights-on.desktop icon.png
sum=$(sha256sum "$tmp/lights-on-$version-x86_64.tar.gz")
sed -e "s/@VERSION@/$version/" -e "s/@SHA256@/${sum%% *}/" packaging/arch/PKGBUILD > "$tmp/PKGBUILD"
cd "$tmp"
# Packaging only. Runtime dependencies are enforced by pacman at installation.
makepkg --nodeps --clean
cp PKGBUILD *.tar.gz *.pkg.tar.zst "$out/"
