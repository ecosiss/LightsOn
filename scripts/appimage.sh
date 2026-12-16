#!/usr/bin/env bash
# Build a Type 2 image. Pass an unpacked Arch WebKit package as argument 2
# for a local, matching-system test image with the WebKit runtime included.
set -euo pipefail
cd "$(dirname "$0")/.."
test "$(uname -m)" = x86_64
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
root="$tmp/AppDir"
runtime=${1:-$tmp/runtime}
if [[ $# == 0 ]]; then
  # Shared CI runners can hit GitHub's anonymous API limit. Both routes
  # must pass the pinned digest below, even if the continuous tag moves.
  if ! curl -fsSL -H 'Accept: application/octet-stream' \
    https://api.github.com/repos/AppImage/type2-runtime/releases/assets/657374641 -o "$runtime"; then
    curl -fsSL --retry 2 \
      https://github.com/AppImage/type2-runtime/releases/download/continuous/runtime-x86_64 -o "$runtime"
  fi
fi
printf '617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46  %s\n' "$runtime" | sha256sum -c -
install -Dm755 src-tauri/target/release/lights-on "$root/usr/bin/lights-on"
install -Dm755 packaging/appimage/AppRun "$root/AppRun"
install -Dm644 LICENSE "$root/usr/share/licenses/lights-on/LICENSE"
install -Dm644 packaging/lights-on.desktop "$root/lights-on.desktop"
install -Dm644 src-tauri/icons/icon.png "$root/lights-on.png"
ln -s lights-on.png "$root/.DirIcon"
install -Dm644 packaging/NOTICE.txt "$root/usr/share/licenses/lights-on/NOTICE.txt"
suffix=
if [[ $# -ge 2 ]]; then
  suffix=-arch-local
  mkdir -p "$root/usr/lib/webkit2gtk-4.1"
  for lib in webkit2gtk javascriptcoregtk; do
    install -m755 "$2/usr/lib/lib$lib-4.1.so.0" "$root/usr/lib/"
  done
  cp -a "$2/usr/lib/webkit2gtk-4.1/"{WebKit*Process,injected-bundle} "$root/usr/lib/webkit2gtk-4.1/"
  cp -a "$2/usr/share/licenses/webkit2gtk-4.1" "$root/usr/share/licenses/"
fi
mksquashfs "$root" "$tmp/image" -noappend -all-root -no-progress -comp zstd -processors 4
out=releases/linux-x86_64
if [[ -n $suffix ]]; then out=release; fi
mkdir -p "$out"
image="$out/Lights-On-$(node -p 'require("./package.json").version')-x86_64$suffix.AppImage"
cat "$runtime" "$tmp/image" > "$tmp/out"
install -m755 "$tmp/out" "$image"
sha256sum "$image"
