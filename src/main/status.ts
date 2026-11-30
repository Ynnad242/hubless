// A small status file for desktop bars and widgets (the Omarchy bar widget, waybar, Rainmeter, ...): the Hubless
// version and the connected devices with their battery. Written only while Hubless runs; removed when it quits.
// Nothing in it identifies a device beyond its model name (no serial numbers).
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AppSnapshot, DeviceKind } from '@shared/types'

export interface StatusDevice {
  name: string
  vendor: string
  kind: DeviceKind
  connection: string
  wireless: boolean
  status: 'ready' | 'asleep'
  battery: number | null
  charging: boolean
}

export interface HublessStatus {
  version: string
  /** a newer version that is downloaded and waiting for a restart */
  update: string | null
  /** ms since epoch; refreshed every HEARTBEAT_MS so a reader can tell a crashed Hubless from a running one */
  updatedAt: number
  pid: number
  devices: StatusDevice[]
}

export const HEARTBEAT_MS = 30_000
const ORDER: DeviceKind[] = ['mouse', 'keyboard', 'headset']

/** Where the file lives: the per-user runtime dir on Linux (gone at logout), the app's data folder elsewhere. */
export function statusPath(userData: string, env = process.env, platform = process.platform) {
  if (platform === 'linux') {
    const dir = env.XDG_RUNTIME_DIR || join(tmpdir(), `hubless-${process.getuid?.() ?? 'user'}`)
    return join(dir, 'hubless', 'status.json')
  }
  return join(userData, 'status.json')
}

export const isWireless = (connection: string) => !/usb|cable|wired/i.test(connection)

/** Connected devices, wireless ones with a battery first, then mice, keyboards and headsets before the rest. */
export function buildStatus(snap: AppSnapshot, version: string, update: string | null, now = Date.now(), pid = process.pid): HublessStatus {
  const rank = (kind: DeviceKind) => {
    const i = ORDER.indexOf(kind)
    return i < 0 ? ORDER.length : i
  }
  const devices = snap.devices
    .filter((d) => d.status === 'ready' || d.status === 'asleep')
    .map((d) => ({
      name: d.name,
      vendor: d.vendor,
      kind: d.kind,
      connection: d.connection,
      wireless: isWireless(d.connection),
      status: d.status as 'ready' | 'asleep',
      battery: d.battery ? d.battery.percent : null,
      charging: !!d.battery?.charging
    }))
    .sort((a, b) => Number(b.battery !== null) - Number(a.battery !== null) || rank(a.kind) - rank(b.kind) || a.name.localeCompare(b.name))
  return { version, update, updatedAt: now, pid, devices }
}

export class StatusFile {
  private last = ''
  private current: HublessStatus | null = null
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(private path: string) {}

  update(status: HublessStatus) {
    this.current = status
    // Battery polls fire often; only touch the disk when something a reader shows has changed.
    const key = JSON.stringify({ ...status, updatedAt: 0 })
    if (key !== this.last) {
      this.last = key
      this.write()
    }
    this.timer ??= setInterval(() => this.write(), HEARTBEAT_MS)
  }

  private write() {
    if (!this.current) return
    try {
      mkdirSync(join(this.path, '..'), { recursive: true, mode: 0o700 })
      const tmp = `${this.path}.tmp`
      writeFileSync(tmp, JSON.stringify({ ...this.current, updatedAt: Date.now() }, null, 1), { mode: 0o600 })
      renameSync(tmp, this.path) // readers never see half a file
    } catch (e) {
      console.error('status file', e)
    }
  }

  /** Removes the file, but only one this copy wrote: a second launch that hands over to the running copy, or an old
   * copy exiting after the restarted one has started writing, must not take the running copy's file away. */
  remove() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    if (!this.current) return
    try {
      if (JSON.parse(readFileSync(this.path, 'utf8')).pid !== this.current.pid) return
      rmSync(this.path, { force: true })
    } catch {
      /* already gone, or not ours to judge */
    }
  }
}
