.pragma library

// Reads the status file Hubless writes while it runs ($XDG_RUNTIME_DIR/hubless/status.json).
// Everything in it is treated as untrusted: sizes are bounded, strings cut short, numbers checked.

var STALE_MS = 90000 // Hubless refreshes the file every 30 s; three missed beats means it is gone
var MAX_DEVICES = 16

function str(v, max) {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max) : ""
}

function pct(v) {
  return typeof v === "number" && isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : null
}

var KINDS = ["mouse", "keyboard", "headset", "webcam", "controller", "receiver"]

// { state: "running" | "stopped", version, update, devices: [...] }
function parse(text, nowMs) {
  var empty = { state: "stopped", version: "", update: "", devices: [] }
  if (!text || text.length > 65536) return empty
  var d
  try { d = JSON.parse(text) } catch (e) { return empty }
  if (!d || typeof d !== "object") return empty
  var updated = typeof d.updatedAt === "number" ? d.updatedAt : 0
  if (nowMs - updated > STALE_MS) return { state: "stopped", version: str(d.version, 32), update: "", devices: [] }
  var list = Array.isArray(d.devices) ? d.devices.slice(0, MAX_DEVICES) : []
  var devices = []
  for (var i = 0; i < list.length; i++) {
    var x = list[i]
    if (!x || typeof x !== "object") continue
    var name = str(x.name, 48)
    if (!name) continue
    devices.push({
      name: name,
      vendor: str(x.vendor, 32),
      kind: KINDS.indexOf(x.kind) >= 0 ? x.kind : "other",
      connection: str(x.connection, 48),
      wireless: x.wireless === true,
      asleep: x.status === "asleep",
      battery: pct(x.battery),
      charging: x.charging === true
    })
  }
  return { state: "running", version: str(d.version, 32), update: str(d.update, 32), devices: devices }
}

// The device the bar shows: the first wireless one with a battery (Hubless lists mice first).
function primary(status) {
  for (var i = 0; i < status.devices.length; i++) {
    var x = status.devices[i]
    if (x.battery !== null && !x.asleep) return x
  }
  return null
}

function glyph(kind) {
  return { mouse: "󰍽", keyboard: "󰌌", headset: "󰋋", webcam: "󰖠", controller: "󰊖", receiver: "󰕓" }[kind] || "󰕓"
}

function batteryGlyph(percent, charging) {
  if (charging) return "󰂄"
  if (percent === null) return ""
  var steps = ["󰁺", "󰁻", "󰁼", "󰁽", "󰁾", "󰁿", "󰂀", "󰂁", "󰂂", "󰁹"]
  return steps[Math.max(0, Math.min(9, Math.ceil(percent / 10) - 1))]
}

// "Wireless · charging", "USB cable", "Asleep"
function detail(x) {
  if (x.asleep) return "Asleep"
  var parts = [x.wireless ? "Wireless" : "Wired"]
  if (x.charging) parts.push("charging")
  return parts.join(" · ")
}
