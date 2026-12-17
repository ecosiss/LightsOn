![Lights On logo beside a photo of an RGB case fan and a backlit keyboard](docs/images/lights-on.webp)

Lights On controls RGB and ARGB lighting on Linux. Set a color for each device or sync your keyboard, RAM and case fans. The app saves profiles locally.

[Download for Linux](#installation) · [Case fan lighting](#case-fan-lighting) · [Hardware support](docs/compatibility.md)

![Lighting with a motherboard selected, three addressable RGB headers and a blue color preview](docs/images/lighting.webp)

## Case fan lighting

If your case fans plug into a motherboard ARGB header, **select the motherboard in Lighting**. Fans on the same splitter share a lighting channel, so they change color together.

1. Turn off **Sync All** if it's on, then choose **Static**.
2. If your board lists multiple headers under **Lighting channels**, select the one your fans use.
3. Pick a color and click **Apply**.

## Installation

Download the **Linux x86_64** package for your system. [Verify the file](releases/README.md#verify-your-download), then run the install command from your download folder.

| Distribution | Download 0.2.0-alpha.2 | Install |
| --- | --- | --- |
| Arch Linux / CachyOS | [Arch package](https://github.com/ecosiss/LightsOn/releases/download/v0.2.0-alpha.2/lights-on-0.2.0alpha2-1-x86_64.pkg.tar.zst) | `sudo pacman -U ./lights-on-0.2.0alpha2-1-x86_64.pkg.tar.zst` |
| Debian 13 / Ubuntu 24.04, 26.04 | [DEB](https://github.com/ecosiss/LightsOn/releases/download/v0.2.0-alpha.2/Lights-On-0.2.0-alpha.2-amd64.deb) | `sudo apt install ./Lights-On-0.2.0-alpha.2-amd64.deb` |
| Fedora 43 / 44 | [RPM](https://github.com/ecosiss/LightsOn/releases/download/v0.2.0-alpha.2/Lights-On-0.2.0-alpha.2-x86_64.rpm) | `sudo dnf install ./Lights-On-0.2.0-alpha.2-x86_64.rpm` |
| openSUSE Tumbleweed | [RPM](https://github.com/ecosiss/LightsOn/releases/download/v0.2.0-alpha.2/Lights-On-0.2.0-alpha.2-x86_64.rpm) | `sudo zypper install ./Lights-On-0.2.0-alpha.2-x86_64.rpm` |

Open **Lights On** from the applications menu or run `lights-on`.

### AppImage

To run Lights On without installing a package, download the [AppImage](https://github.com/ecosiss/LightsOn/releases/download/v0.2.0-alpha.2/Lights-On-0.2.0-alpha.2-x86_64.AppImage). It uses your system's [GTK and WebKit libraries](docs/installation.md#standalone).

```sh
chmod +x Lights-On-0.2.0-alpha.2-x86_64.AppImage
./Lights-On-0.2.0-alpha.2-x86_64.AppImage
```

[Release notes](releases/) · [Tested distributions](docs/qa.md#distribution-checks)

## Lighting and profiles

For [OpenRGB](https://openrgb.org/) devices, install OpenRGB and choose **Settings → OpenRGB → Start local server** in Lights On. If OpenRGB is already running, enable its SDK server on `127.0.0.1:6742` and press **F5** in Lights On.

The Razer Huntsman V3 Pro Mini uses the [OpenRazer](https://openrazer.github.io/) daemon.

Select a device in **Lighting** to see its effects. For a solid color, choose **Static** and enter a hex value or use the picker. **Apply** sends the change and saves the profile. To match compatible devices, turn on **Sync All** and click **Apply to all**.

![Preview of blue keyboard lighting before applying the color](docs/images/keyboard.webp)

Switch profiles from the title bar. **Ctrl+S** saves a profile without changing the lights. The power switch takes effect immediately.

## Fan speeds and temperatures

**Cooling** shows the temperatures and fan speeds Linux reports. Select a channel to see how its readings have changed. If a hub sends one speed signal, you'll see one RPM reading for the group. Lights On doesn't change fan speeds.

![A fan channel in Cooling with its RPM history and the controller’s current readings](docs/images/cooling.webp)

Missing a device or sensor? Check **Settings → Hardware providers** and the [troubleshooting guide](docs/troubleshooting.md).

## Build from source

Install the [Linux build dependencies](docs/installation.md#build-dependencies), Node.js 24 or newer and stable Rust.

```sh
git clone https://github.com/ecosiss/LightsOn.git
cd LightsOn
npm ci
npm run tauri -- build --no-bundle
./src-tauri/target/release/lights-on
```
