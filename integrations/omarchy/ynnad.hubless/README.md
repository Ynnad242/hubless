# Hubless bar widget for Omarchy

Your wireless mouse's battery in the Omarchy bar, next to a mouse icon (red at 15% or less). Click for a panel with
the Hubless version (and a waiting update) and every connected device with its battery; right-click, or press O in
the panel, to open Hubless.

It reads `$XDG_RUNTIME_DIR/hubless/status.json`, which Hubless 0.22.0 and later writes while it runs (also when it
is closed to the tray). It never talks to your devices itself. When Hubless isn't running the icon is dimmed and the
panel says so.

Install: turn on **Show in the Omarchy bar** in Hubless's Settings (0.23.0 and later), which also keeps the widget
up to date when Hubless updates. Or by hand:

```bash
cp -r ynnad.hubless ~/.config/omarchy/plugins/
omarchy bar put ynnad.hubless --before omarchy.agents
```

Settings (in `~/.config/omarchy/shell.json`): `showPercent` (default `true`) shows the percentage next to the icon.
