#!/usr/bin/env bash
set -euo pipefail
[[ $EUID != 0 ]] || { echo 'Run as your desktop user.' >&2; exit 1; }
entry=${XDG_DATA_HOME:-$HOME/.local/share}/applications/lights-on.desktop
if grep -qsx 'X-Lights-On-Portable=true' "$entry"; then
  rm -f -- "$HOME/.local/bin/lights-on" "$entry" "${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/512x512/apps/lights-on.png"
elif command -v pacman >/dev/null && pacman -Q lights-on >/dev/null; then
  sudo pacman -R lights-on
elif command -v apt >/dev/null && dpkg-query -W lights-on >/dev/null; then
  sudo apt remove lights-on
elif command -v rpm >/dev/null && rpm -q lights-on >/dev/null; then
  if command -v zypper >/dev/null; then sudo zypper remove lights-on; else sudo dnf remove lights-on; fi
else
  echo 'No managed installation found. A standalone AppImage can be deleted directly.'
  exit 1
fi
echo 'Removed Lights On. Local profiles retained.'
