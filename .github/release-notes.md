## What's new in 0.22.0

Your batteries at a glance, without opening Hubless:

- **In the tray.** Hover over Hubless's tray icon, or open its menu, to see the Hubless version and the battery of
  every connected device. Works on any desktop with a tray, as long as Hubless is running (also when it's closed to
  the tray).
- **In the Omarchy bar.** A bar widget shows your wireless mouse's battery next to a mouse icon, red at 15% or less.
  Click it for the Hubless version and every device with its battery; right-click to open Hubless. To add it, see
  [Battery in your bar](https://github.com/Ynnad242/hubless#battery-in-your-bar).
- **In other bars.** Waybar, polybar and the like can read a small status file Hubless keeps while it runs, with each
  device's name, connection and battery. It has no serial numbers, only you can read it, and it's gone when Hubless
  quits. The README has a ready-made waybar example.

0.21.1 cleaned up how every page looks; 0.21.0 added webcams, Logitech G headsets and keyboards, Razer keyboards,
and SteelSeries and HyperX headsets.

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
