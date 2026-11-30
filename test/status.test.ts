// The status file desktop bars read: what goes in it, in what order, where it lives, and that it goes away.
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AppSnapshot, DeviceSummary } from '@shared/types'
import { StatusFile, buildStatus, isWireless, statusPath } from '../src/main/status'

const dev = (p: Partial<DeviceSummary>): DeviceSummary =>
  ({ id: p.name, kind: 'mouse', vendor: 'Logitech', name: 'X', connection: 'USB cable', status: 'ready', battery: null, capabilities: [], ...p }) as DeviceSummary

const snap = (devices: DeviceSummary[]) => ({ devices, missingPermission: [], searching: false }) as unknown as AppSnapshot

describe('status file', () => {
  it('lists connected devices, battery ones first, mice before keyboards and headsets', () => {
    const s = buildStatus(
      snap([
        dev({ name: 'C922', kind: 'webcam', vendor: 'Logitech', connection: 'USB' }),
        dev({ name: 'G733', kind: 'headset', connection: 'LIGHTSPEED wireless', battery: { percent: 40, charging: true, status: '' } as never }),
        dev({ name: 'PRO X2', kind: 'mouse', connection: 'LIGHTSPEED receiver', battery: { percent: 76, charging: false, status: '' } as never }),
        dev({ name: 'Old', status: 'inactive' }),
        dev({ name: 'Asleep', kind: 'keyboard', status: 'asleep', connection: 'Bluetooth' })
      ]),
      '0.21.1',
      null,
      1000,
      42
    )
    expect(s.devices.map((d) => d.name)).toEqual(['PRO X2', 'G733', 'Asleep', 'C922'])
    expect(s.devices[0]).toMatchObject({ battery: 76, charging: false, wireless: true, status: 'ready' })
    expect(s.devices[1]).toMatchObject({ battery: 40, charging: true })
    expect(s.devices[3]).toMatchObject({ battery: null, wireless: false })
    expect(s).toMatchObject({ version: '0.21.1', update: null, updatedAt: 1000, pid: 42 })
  })

  it('tells wired from wireless by the connection', () => {
    expect(isWireless('USB cable')).toBe(false)
    expect(isWireless('Wired')).toBe(false)
    expect(isWireless('LIGHTSPEED wireless')).toBe(true)
    expect(isWireless('Razer HyperSpeed receiver')).toBe(true)
  })

  it('lives in the runtime dir on Linux and the app folder elsewhere', () => {
    expect(statusPath('/data', { XDG_RUNTIME_DIR: '/run/user/1000' }, 'linux')).toBe('/run/user/1000/hubless/status.json')
    expect(statusPath('C:\\Users\\me\\AppData\\Roaming\\Hubless', {}, 'win32')).toMatch(/Hubless[\\/]status\.json$/)
  })

  it('is written whole and removed on quit', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'hubless-status-')), 'hubless', 'status.json')
    const f = new StatusFile(path)
    f.update(buildStatus(snap([dev({ name: 'PRO X2', connection: 'receiver', battery: { percent: 5, charging: false, status: '' } as never })]), '0.21.1', '0.21.2'))
    const got = JSON.parse(readFileSync(path, 'utf8'))
    expect(got).toMatchObject({ version: '0.21.1', update: '0.21.2', devices: [{ name: 'PRO X2', battery: 5 }] })
    expect(existsSync(`${path}.tmp`)).toBe(false)
    f.remove()
    expect(existsSync(path)).toBe(false)
  })

  it("leaves another copy's file alone", () => {
    const path = join(mkdtempSync(join(tmpdir(), 'hubless-status-')), 'hubless', 'status.json')
    const running = new StatusFile(path)
    running.update(buildStatus(snap([]), '0.21.1', null, 1000, 111))
    // a second launch that hands over to the running copy never writes, so it removes nothing
    new StatusFile(path).remove()
    expect(existsSync(path)).toBe(true)
    // an old copy exiting after the restarted one wrote leaves the new file in place
    const old = new StatusFile(path)
    old.update(buildStatus(snap([dev({ name: 'A' })]), '0.21.0', null, 1000, 222))
    running.update(buildStatus(snap([dev({ name: 'B' })]), '0.21.1', null, 1000, 111))
    old.remove()
    expect(JSON.parse(readFileSync(path, 'utf8')).pid).toBe(111)
    running.remove()
    expect(existsSync(path)).toBe(false)
  })
})
