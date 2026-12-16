#!/usr/bin/env bash
# Offline installer. Read this file and verify the release manifest independently.
set -euo pipefail
fail() { echo "Lights On: $*" >&2; exit 1; }
[[ $EUID != 0 ]] || fail 'Run as your normal desktop user.'
[[ $(uname -sm) == 'Linux x86_64' ]] || fail 'This build requires Linux x86_64.'
action=${1:-install}
case "$action" in install|--check|--portable) ;; *) fail 'Usage: install.sh [--check|--portable]' ;; esac
cd "$(dirname "$0")"
[[ -f SHA256SUMS ]] || fail 'Place SHA256SUMS and one release package beside this script.'
ID=unknown ID_LIKE=
if [[ -r /etc/os-release ]]; then . /etc/os-release; fi
manager=portable
case " $ID $ID_LIKE " in
  *" arch "*|*" cachyos "*|*" endeavouros "*) manager=pacman ;;
  *" debian "*|*" ubuntu "*) manager=apt ;;
  *" suse "*|*" opensuse"*|*" sles "*) manager=zypper ;;
  *" fedora "*|*" rhel "*) manager=dnf ;;
esac
if [[ $action == --portable ]] || ! command -v "$manager" >/dev/null; then manager=portable; fi
shopt -s nullglob
case "$manager" in
  pacman) files=(lights-on-*.pkg.tar.zst); cmd=(pacman -U) ;;
  apt) files=(Lights-On-*.deb); cmd=(apt install) ;;
  dnf|zypper) files=(Lights-On-*.rpm); cmd=("$manager" install) ;;
  portable) files=() ;;
esac
if ((${#files[@]}==0)); then
  manager=portable
  files=(Lights-On-*-x86_64.AppImage)
fi
((${#files[@]}==1)) || fail 'Expected one matching release package. Check your downloads and remove duplicate versions.'
file=${files[0]}
[[ -f $file && ! -L $file && $file =~ ^[A-Za-z0-9_.-]+$ ]] || fail 'Unexpected package name or symlink.'
sum=$(awk -v name="$file" '$2==name{print $1}' SHA256SUMS)
[[ $sum =~ ^[0-9a-f]{64}$ ]] || fail 'Missing or ambiguous SHA-256 entry.'
printf '%s  %s\n' "$sum" "$file" | sha256sum -c - || fail 'Integrity check failed.'
echo "Linux x86_64 · $ID · $manager · $file"
if [[ $manager == portable ]]; then
  cache=$(ldconfig -p 2>/dev/null || /sbin/ldconfig -p)
  for lib in libwebkit2gtk-4.1.so.0 libgtk-3.so.0 libayatana-appindicator3.so; do
    [[ $cache == *"$lib"* ]] || fail "Missing $lib. Install it from your distribution first."
  done
  [[ $action == --check ]] && exit
  dest=$HOME/.local/bin/lights-on
  entry=${XDG_DATA_HOME:-$HOME/.local/share}/applications/lights-on.desktop
  icon=${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/512x512/apps/lights-on.png
  [[ ! -e $dest && ! -e $entry && ! -e $icon ]] || fail 'Existing local installation or name collision. Uninstall it first.'
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  install -m755 "$file" "$tmp/app"
  (cd "$tmp" && ./app --appimage-extract lights-on.png)
  install -Dm644 "$tmp/squashfs-root/lights-on.png" "$icon"
  install -Dm755 "$tmp/app" "$dest"
  install -Dm644 /dev/null "$entry"
  cat > "$entry" <<EOF
[Desktop Entry]
Type=Application
Name=Lights On
Exec="$dest"
Icon=lights-on
Categories=Utility;HardwareSettings;
X-Lights-On-Portable=true
EOF
  echo "Installed $dest"
else
  printf 'Package manager checks dependencies and registers the launcher: sudo %s ./%s\n' "${cmd[*]}" "$file"
  [[ $action == --check ]] && exit
  read -r -p 'Proceed with package installation? [y/N] ' answer
  [[ $answer == [yY] ]] || exit 1
  sudo "${cmd[@]}" "./$file"
fi
echo 'Launch Lights On as your user. For RGB, enable the local SDK server in OpenRGB.'
