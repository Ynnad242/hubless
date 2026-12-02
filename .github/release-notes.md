## What's new in 0.23.0

- **Battery in the Omarchy bar with one switch.** On Omarchy, turn on **Show in the Omarchy bar** in Hubless's
  Settings: your wireless mouse's battery appears next to the other icons in your bar. Click it for the Hubless
  version and every device with its battery; right-click to open Hubless. Turn the switch off to take it off the bar.
  The widget comes with Hubless and stays up to date with it.
- Security: updated a build tool's file-matching library flagged by GitHub. It was only used to package the app, so
  nothing in earlier versions was affected.

0.22.0 put your batteries in the tray and added the status file other bars can read; 0.21.1 cleaned up how every
page looks; 0.21.0 added webcams, Logitech G headsets and keyboards, Razer keyboards, and SteelSeries and HyperX
headsets.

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
