#!/usr/bin/env bash
# Run on a disposable x86_64 Linux runner with Docker and a verified packages/ folder.
set -euo pipefail
image=${1:?distribution image required}
mkdir -p /tmp/.X11-unix
box=$(docker run -d --shm-size=1g -v /tmp/.X11-unix:/tmp/.X11-unix:ro "$image" sleep infinity)
trap 'docker rm -f "$box" >/dev/null' EXIT
docker cp packages "$box:/packages"
docker cp packaging/aur "$box:/recipe"
docker exec -i "$box" bash -seu <<'INSTALL'
cd /packages
. /etc/os-release
echo "$PRETTY_NAME"
case "$ID" in
  ubuntu|debian)
    export DEBIAN_FRONTEND=noninteractive
    apt-get -o Acquire::Retries=3 update
    apt-get -y --no-install-recommends install ./*.deb dbus-daemon fonts-dejavu-core
    ;;
  fedora)
    dnf -y install ./*.rpm dbus-daemon dejavu-sans-fonts
    ;;
  opensuse-tumbleweed)
    zypper --non-interactive install --allow-unsigned-rpm --no-recommends ./*.rpm dbus-1 dbus-1-daemon dejavu-fonts
    ;;
  arch)
    pacman -Syu --noconfirm --needed base-devel rust nodejs npm webkit2gtk-4.1 libayatana-appindicator ttf-dejavu
    useradd -m builder
    chown -R builder /recipe
    cd /recipe
    runuser -u builder -- env CARGO_BUILD_JOBS=3 makepkg --clean
    pacman -U --noconfirm ./lights-on-[0-9]*.pkg.tar.zst
    mkdir /arch-package
    cp ./lights-on-[0-9]*.pkg.tar.zst /arch-package/
    cd /arch-package
    sha256sum *.pkg.tar.zst > SHA256SUMS
    ;;
  *) exit 1 ;;
esac
echo 'tester:x:1875:1875::/tmp/profile:/bin/sh' >> /etc/passwd
mkdir -p /tmp/profile/{native,AppImage}
chown -R 1875:1875 /tmp/profile
dbus-uuidgen --ensure
command -v dbus-run-session
chmod +x /packages/*.AppImage
test -x /usr/bin/lights-on
grep -l 'Exec=.*lights-on' /usr/share/applications/*.desktop
ldd /usr/bin/lights-on
INSTALL

# Use only the runner's private X server. No host session, devices or network.
docker network disconnect bridge "$box"
for format in native AppImage; do
  echo "Testing $format on $image"
  # A shared X server retains the previous session's accessibility bus on
  # the root window even after Docker has stopped all of the clients.
  coproc VDISPLAY { exec Xvfb -displayfd 1 -screen 0 1280x800x24 -nolisten tcp -ac -noreset; }
  xpid=$VDISPLAY_PID
  trap 'kill "$xpid" || true; docker rm -f "$box" >/dev/null' EXIT
  read -r -t 15 display <&"${VDISPLAY[0]}"
  export DISPLAY=":$display"
  xdotool getdisplaygeometry
  # Docker's default seccomp policy disallows WebKit's nested user namespace.
  # This test-only override stays inside the disconnected, disposable container.
  docker exec --user 1875:1875 -e "DISPLAY=$DISPLAY" -e "HOME=/tmp/profile/$format" -e GDK_BACKEND=x11 \
    -e WEBKIT_DISABLE_DMABUF_RENDERER=1 -e WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 \
    "$box" dbus-run-session -- bash -ec '
      if [[ "$1" == native ]]; then exec /usr/bin/lights-on; fi
      exec /packages/*.AppImage --appimage-extract-and-run
    ' _ "$format" &
  client=$!
  if ! /usr/bin/python3 tests/packages/window.py; then
    docker top "$box" -eo pid,comm || true
    if ! kill -0 "$client" 2>/dev/null; then wait "$client" || echo "Launch exited with status $?"; fi
    if [[ "$format" == AppImage ]]; then
      docker exec --user 1875:1875 -w /tmp/profile/AppImage "$box" bash -ec '
        /packages/*.AppImage --appimage-extract usr/bin/lights-on
        ldd -r squashfs-root/usr/bin/lights-on
      '
    fi
    exit 1
  fi
  if [[ "$format" == native && "$image" == archlinux:base ]]; then
    docker cp "$box:/arch-package" .
    (cd arch-package && sha256sum -c SHA256SUMS)
  fi
  docker restart -t 1 "$box" >/dev/null
  wait "$client" || true
  kill "$xpid"
  wait "$xpid" || true
  trap 'docker rm -f "$box" >/dev/null' EXIT
done
