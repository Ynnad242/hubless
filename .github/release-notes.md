## What's new in 0.21.1

A cleanup of how every page looks and reads:

- **Tidier layout.** Spacing follows one scale, and groups of settings are set apart by space instead of lines.
  The device name lines up with the settings panel, and the logo with the device cards.
- **Clearer headings.** Group headings are plain sentence case instead of small spaced-out capitals, so it's easier
  to see what belongs together.
- **Blue means "do this".** Solid blue is now only on the main action (Update firmware, Use profile). Selected
  options are outlined instead, so they no longer look like buttons waiting to be pressed.
- **Quicker choices.** Short choices like lighting effects and sidetone levels are shown as options you can see
  at once, instead of hidden in a menu.
- **Labelled fields.** Search boxes and code boxes have a label above them instead of grey text inside.
- **Better errors.** A wrong code or an out-of-range DPI is explained right under the field, and device errors say
  what to try next.
- Fixed the equalizer's frequency labels spilling out of their card, and an empty Firmware heading on some devices.

0.21.0 added webcams, Logitech G headsets and keyboards, 61 Razer keyboards, and SteelSeries and HyperX headsets.

Full list: [supported devices](https://github.com/Ynnad242/hubless/blob/main/DEVICES.md). Installed 0.18.0 or later?
This update installs itself the next time you open Hubless.

## Install

Download the file for your Linux below, then:

| Your Linux | File | Command |
|---|---|---|
| Arch, Manjaro, EndeavourOS, CachyOS, Omarchy | `hubless-*.pacman` | `sudo pacman -U ~/Downloads/hubless-*.pacman` |
| Ubuntu, Debian, Mint, Pop!_OS | `hubless_*_amd64.deb` | `sudo apt install ~/Downloads/hubless_*_amd64.deb` |
| Fedora, Nobara, RHEL | `hubless-*.x86_64.rpm` | `sudo dnf install ~/Downloads/hubless-*.x86_64.rpm` |
| openSUSE | `hubless-*.x86_64.rpm` | `sudo zypper install ~/Downloads/hubless-*.x86_64.rpm` |
| Anything else | `Hubless-*.AppImage` | `chmod +x Hubless-*.AppImage` and run it (needs FUSE 2) |

Then open Hubless from your app launcher and plug in your device. Full guide, supported devices and troubleshooting:
see the [README](https://github.com/Ynnad242/hubless#download-and-install).

Hubless is free, has no accounts or telemetry, and is not affiliated with any device manufacturer.
