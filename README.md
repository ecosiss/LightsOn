![Lights On logo beside a photo of an RGB case fan and a backlit keyboard](docs/images/lights-on.webp)

Lights On lets you control RGB and ARGB lighting on Linux. Match your keyboard to your RAM, change the color of your case fans, or check how fast they're spinning. Your profiles stay on your computer.

[Install](#installation) · [Linux builds](releases/) · [Supported hardware](docs/compatibility.md) · [Build from source](#build-from-source)

![Lights On with a motherboard selected, three addressable RGB headers and the color picker open](docs/images/lighting.webp)

## Installation

**[.AppImage](#appimage) &nbsp; | &nbsp; [Arch / AUR](#arch-and-cachyos) &nbsp; | &nbsp; [Debian (.deb)](#debian) &nbsp; | &nbsp; [Ubuntu](#ubuntu) &nbsp; | &nbsp; [Fedora (.rpm)](#fedora)**

For the AppImage, DEB or RPM, open the [Linux builds](https://github.com/ecosiss/lightson---oc-chat/actions/workflows/linux.yml?query=branch%3Amain+status%3Asuccess) while signed in to GitHub. Select a successful run and download **Artifacts → linux-x86_64**. Extract the ZIP and open a terminal in that folder. If the download has expired, [build from source](#build-from-source).

### AppImage

Run Lights On without installing it. The AppImage uses your system's WebKitGTK 4.1, GTK 3 and Ayatana AppIndicator.

```sh
chmod +x Lights-On-*-x86_64.AppImage
./Lights-On-*-x86_64.AppImage
```

### Arch and CachyOS

Lights On isn't on the AUR yet. To build a local package, install the [Arch build dependencies](docs/installation.md#build-dependencies), Node.js 24 or newer, npm, Git and stable Rust. Run these commands as your regular user:

```sh
git clone https://github.com/ecosiss/lightson---oc-chat.git
cd lightson---oc-chat
npm ci
npm run tauri -- build --no-bundle
bash scripts/arch.sh
sudo pacman -U ./releases/linux-x86_64/lights-on-*.pkg.tar.zst
```

### Debian

```sh
sudo apt update
sudo apt install ./Lights-On-*-amd64.deb
```

### Ubuntu

Ubuntu uses the same `.deb` package as Debian. The `./` tells APT to install the file you downloaded.

```sh
sudo apt update
sudo apt install ./Lights-On-*-amd64.deb
```

### Fedora

```sh
sudo dnf install ./Lights-On-*-x86_64.rpm
```

After installing a package, open **Lights On** from your applications menu or run `lights-on` in a terminal. See the [installation guide](docs/installation.md) for checksums, dependencies and removal.

## Set your first color

1. For devices that use [OpenRGB](https://openrgb.org/), install it and choose **Settings → OpenRGB → Start local server**. If OpenRGB is already running, enable its SDK server on `127.0.0.1:6742` and press **F5** in Lights On.
2. In **Lighting**, select a device and choose **Static**. Pick a color or paste a hex value. For case lights, select the motherboard and the header they're plugged into.
3. Click **Apply** to send the color and save your profile. To match several devices, turn on **Sync All** and click **Apply to all**.

![Preview of blue keyboard lighting before applying the color](docs/images/keyboard.webp)

Press **Ctrl+S** to save a profile without changing the lights. The power switch in the title bar takes effect immediately.

## Check fan speeds

In **Cooling**, select a controller and click a channel to see its recent readings. If several fans share one RPM signal, you'll see one reading for the group. Lights On monitors fan speed without changing it.

![A fan channel in Cooling with its RPM history and the controller’s current readings](docs/images/cooling.webp)

## Why is a device missing?

Check **Settings → Hardware providers** to see which services are running. The Razer Huntsman V3 Pro Mini uses the [OpenRazer](https://openrazer.github.io/) user daemon. **Settings → Diagnostics** lists the effects each connected device reports.

If your motherboard appears but the case fans don't, check the wiring. A SATA cable supplies power. Fans connected to an ARGB splitter usually share the motherboard header, so select that header in Lighting. See [troubleshooting](docs/troubleshooting.md) for permissions and detection issues.

## Build from source

Install [the Linux build dependencies](docs/installation.md#build-dependencies), Node.js 24 or newer and stable Rust. Then run:

```sh
git clone https://github.com/ecosiss/lightson---oc-chat.git
cd lightson---oc-chat
npm ci
npm run tauri -- dev
```

To run the optimized app after closing the development window:

```sh
npm run tauri -- build --no-bundle
./src-tauri/target/release/lights-on
```
