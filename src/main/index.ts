import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { BrowserWindow, Menu, Notification, app, clipboard, dialog, ipcMain, session, shell } from 'electron'
import type { FirmwareComponent, FirmwareInfo, Hits, HublessApi, ProfileData } from '@shared/types'
import { DeviceManager } from './manager'
import { TrayController, loadSettings, saveSettings } from './tray'
import * as storage from './storage'
import { fromHex } from './logitech/profile'
import { handleSignals, relaunch, watchForUpgrade } from './lifecycle'
import { Updater } from './updater'
import * as firmware from './firmware'
import { StatusFile, buildStatus, statusPath } from './status'
import { barWidgetState, refreshInstalledWidget, setBarWidget } from './barwidget'

const demo = process.argv.includes('--demo') || process.env.HUBLESS_DEMO === '1'
/** Dev-only screenshot mode; ignored by the installed app. */
const SHOTS = app.isPackaged ? undefined : process.env.HUBLESS_SHOTS
const manager = new DeviceManager(demo)
let win: BrowserWindow | null = null
let quitting = false
let wipeUserData = false
const iconPath = () => (app.isPackaged ? join(process.resourcesPath, 'icon.png') : join(__dirname, '../../build/icon.png'))

function showWindow() {
  if (!win) createWindow()
  win!.show()
  win!.focus()
}

function quit() {
  quitting = true
  win?.close()
  if (!win) app.exit(0)
}

/** Start the (possibly newly installed) app again, keeping it in the tray if the window was hidden. */
let restarting = false
function restart(execPath?: string) {
  if (restarting) return
  restarting = true
  const args = process.argv.slice(1).filter((a) => a !== '--hidden')
  if (!win?.isVisible()) args.push('--hidden')
  relaunch(args, execPath)
  quit()
}

const tray = new TrayController(iconPath(), showWindow, quit)
// Status for desktop bars (Omarchy widget, waybar...). Not in demo or screenshot runs: those devices aren't real.
const statusFile = demo || SHOTS ? null : new StatusFile(statusPath(app.getPath('userData')))
let readyVersion: string | null = null // a downloaded update waiting for a restart
function publishStatus() {
  if (!statusFile) return
  statusFile.update(buildStatus(manager.snapshot(), app.getVersion(), readyVersion))
}
process.on('exit', () => statusFile?.remove())
let notifiedUpdate = ''
const updater = new Updater((s) => {
  win?.webContents.send('hubless:update', s)
  readyVersion = s.state === 'ready' || s.state === 'installing' ? s.version : null
  publishStatus()
  tray.setUpdate(readyVersion)
  // Only worth a notification when the user has to do something (installs that ask for a password).
  if (s.state === 'ready' && s.needsPassword && notifiedUpdate !== s.version && Notification.isSupported()) {
    notifiedUpdate = s.version
    new Notification({ title: `Hubless ${s.version} is ready`, body: 'Restart Hubless to finish updating. Your settings are kept.', icon: iconPath() }).show()
  }
})
// Seamless updates: an update found when Hubless starts installs right away (the window shows "Updating Hubless"),
// and one found later installs as soon as the window is closed to the tray, or when Hubless quits. Either way Hubless
// restarts into the new version by itself. While the window is open it only offers "Restart to update".
updater.onReady = () => {
  const s = updater.status
  if (s.state === 'ready' && !s.needsPassword && (updater.installsNow || !win?.isVisible())) void updater.install()
}
updater.onInstalled = (execPath) => restart(execPath)

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    title: 'Hubless',
    backgroundColor: '#14131a',
    autoHideMenuBar: true,
    icon: iconPath(),
    show: !SHOTS && !process.argv.includes('--hidden'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: !app.isPackaged,
      spellcheck: false,
      offscreen: !!SHOTS
    }
  })
  win.setMenuBarVisibility(false)
  // Let the UI finish a pending save before the window goes away.
  let flushed = false
  win.on('close', (e) => {
    // With "keep running in the tray", closing hides the window so battery alerts keep working.
    if (!quitting && !SHOTS && loadSettings().runInTray && tray.available) {
      e.preventDefault()
      void win?.webContents
        .executeJavaScript('window.__flush ? window.__flush() : null')
        .finally(() => {
          win?.hide()
          const u = updater.status
          if (u.state === 'ready' && !u.needsPassword) void updater.install()
        })
      return
    }
    if (flushed || !win) return
    e.preventDefault()
    const done = () => {
      flushed = true
      win?.close()
    }
    win.webContents.executeJavaScript('window.__flush ? window.__flush() : null').then(done, done)
    setTimeout(done, 3000)
  })
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
  win.webContents.setWindowOpenHandler(({ url }) => {
    // Links open in the user's browser, and only web links: never file:// or custom schemes.
    if (/^https:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  // The window only ever shows the app itself.
  win.webContents.on('will-navigate', (e, url) => {
    if (!isAppUrl(url)) e.preventDefault()
  })
}

/** The app's own page: the built index.html, or the dev server while developing. */
function isAppUrl(url: string) {
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) return url.startsWith(process.env.ELECTRON_RENDERER_URL)
  return url.startsWith('file://') && url.includes('/renderer/index.html')
}

// ---------------------------------------------------------------- firmware
/** Demo mode: the simulated G502 has a pretend fwupd update, so the whole flow can be tried without hardware. */
const demoFirmware = { version: '103.1.10', updated: false }

async function firmwareInfo(id: string, refresh: boolean): Promise<FirmwareInfo> {
  const d = manager.snapshot().devices.find((x) => x.id === id)
  if (!d) throw new Error('That device is not known.')
  let components: FirmwareComponent[] = []
  if (demo) {
    if (id === 'demo-g502')
      components = [{
        fwupdId: 'demo', name: d.name, version: demoFirmware.updated ? '103.2.4' : demoFirmware.version, updatable: true,
        update: demoFirmware.updated ? undefined : { version: '103.2.4', summary: 'Firmware for the Logitech G502 HERO', notes: '• Improves sensor tracking at high DPI\n• Fixes rare wake-up delay', sizeBytes: 163_840 }
      }]
  } else components = await firmware.check(manager.usbIds(id), refresh)
  const route = components.length ? 'fwupd' : d.vendor === 'Wooting' ? 'wootility' : firmware.VENDOR_APP[d.vendor] ? 'vendor-app' : 'none'
  return {
    route, components, current: manager.firmwareVersion(id) || components[0]?.version || '',
    fwupdInstalled: demo || firmware.hasFwupd(), vendorApp: firmware.VENDOR_APP[d.vendor], held: manager.isHeld(id)
  }
}

async function installFirmware(id: string, fwupdId: string): Promise<FirmwareInfo> {
  const info = await firmwareInfo(id, false)
  const part = info.components.find((c) => c.fwupdId === fwupdId)
  if (!part?.update) throw new Error('There is no firmware update for this device right now.')
  // Settings first: a mouse's whole memory is backed up so it can be restored if the update resets it.
  if (manager.snapshot().devices.find((x) => x.id === id)?.kind === 'mouse') await manager.runMouse(id, (s) => s.backup())
  const progress = (pct: number) => win?.webContents.send('hubless:firmware', id, pct)
  manager.hold(id, 'Updating firmware… keep it plugged in')
  try {
    if (demo) {
      for (let p = 0; p <= 100; p += 10) {
        progress(p)
        await new Promise((r) => setTimeout(r, 250))
      }
      demoFirmware.updated = true
    } else await firmware.install(fwupdId, progress)
  } finally {
    manager.release(id)
  }
  return firmwareInfo(id, false)
}

// Every renderer call goes through here; method names match HublessApi.
const api: Omit<HublessApi, 'onChange' | 'onButtons' | 'onDepth' | 'onUpdate' | 'onFirmwareProgress'> = {
  snapshot: async () => manager.snapshot(),
  mouseState: (id) => manager.runMouse(id, async (s) => s.state()),
  saveProfile: (id, p: ProfileData) =>
    manager.runMouse(id, async (s) => {
      await s.saveProfile(p)
      return s.state()
    }),
  previewHits: (id, hits: Hits[]) => manager.run(id, (s) => s.previewHits(hits)),
  watchDepth: (id, on) =>
    manager.run(id, async (s) => {
      if (on) await s.startDepth((l, r) => win?.webContents.send('hubless:depth', id, l, r))
      else await s.stopDepth()
    }),
  activateProfile: (id, sector) =>
    manager.run(id, async (s) => {
      await s.activate(sector)
      return s.state()
    }),
  setProfileEnabled: (id, slot, on) =>
    manager.run(id, async (s) => {
      await s.setEnabled(slot, on)
      return s.state()
    }),
  replaceProfile: (id, sector, source) =>
    manager.run(id, async (s) => {
      let raw: Uint8Array
      if (source === 'factory') {
        if (!s.factory) throw new Error('This mouse has no factory profile stored.')
        raw = s.factory
      } else if ('fromSector' in source) {
        raw = Uint8Array.from(s.rawOf(source.fromSector))
        if (s.dev.onboard!.fmt === 8) raw.set(s.rawOf(sector).subarray(0xa0, 0xd0), 0xa0) // keep the name
      } else raw = fromHex(source.raw)
      await s.replaceSector(sector, raw)
      return s.state()
    }),
  backup: (id) => manager.runMouse(id, (s) => s.backup()),
  listBackups: async (id) => storage.listBackups(manager.mouseSession(id).backupKey),
  restoreBackup: (id, path) =>
    manager.runMouse(id, async (s) => {
      await s.restore(storage.loadBackup(storage.backupPathFor(s.backupKey, path)))
      return s.state()
    }),
  openBackupsFolder: async (id) => {
    await shell.openPath(storage.backupDir(manager.mouseSession(id).backupKey))
  },
  exportProfile: async (id, sector) => {
    const s = manager.session(id)
    const p = s.profiles[s.slotOf(sector)]
    const r = await dialog.showSaveDialog(win!, {
      title: 'Export Profile',
      defaultPath: `${(p.name || 'profile').replace(/\//g, '-')}.hubless.json`,
      filters: [{ name: 'Hubless profile', extensions: ['json'] }]
    })
    if (r.canceled || !r.filePath) return null
    storage.exportProfile(r.filePath, s.dev.name, p.fmt, fromHex(p.raw), p.name)
    return r.filePath
  },
  importProfile: async (id, sector) => {
    const s = manager.session(id)
    const r = await dialog.showOpenDialog(win!, { title: 'Import Profile', filters: [{ name: 'Hubless profile', extensions: ['json'] }] })
    if (r.canceled || !r.filePaths[0]) return null
    const raw = storage.importProfile(r.filePaths[0], s.dev.onboard!.fmt, s.dev.onboard!.sectorSize)
    return manager.run(id, async (s2) => {
      await s2.replaceSector(sector, raw)
      return s2.state()
    })
  },
  keyboardState: (id) => manager.runKeyboard(id, async (s) => s.state),
  keyboardAction: (id, action) =>
    manager.runKeyboard(id, async (s) => {
      await s.act(action)
      return s.state
    }),
  keyboardAnalog: (id) => manager.runKeyboard(id, (s) => s.analog()),
  peripheralState: (id) =>
    manager.runPeripheral(id, async (s) => {
      await s.refresh()
      return s.state()
    }),
  setPeripheral: (id, key, value) =>
    manager.runPeripheral(id, async (s) => {
      await s.set(String(key), value)
      return s.state()
    }),
  cameraState: (id) => manager.runCamera(id, async (s) => s.state()),
  setCamera: (id, values) =>
    manager.runCamera(id, async (s) => {
      await s.set(values && typeof values === 'object' ? values : {})
      return s.state()
    }),
  setCameraKeep: (id, keep) =>
    manager.runCamera(id, async (s) => {
      await s.setKeep(!!keep)
      return s.state()
    }),
  resetCamera: (id) =>
    manager.runCamera(id, async (s) => {
      await s.reset()
      return s.state()
    }),
  headsetState: (id) =>
    manager.runHeadset(id, async (s) => {
      await s.refresh() // live mute / boom / battery
      return s.state
    }),
  setHeadset: (id, patch) =>
    manager.runHeadset(id, async (s) => {
      await s.apply(patch)
      return s.state
    }),
  appSettings: async () => loadSettings(),
  barWidget: () => barWidgetState(),
  setBarWidget: (on) => setBarWidget(on === true),
  updateStatus: async () => updater.status,
  checkForUpdates: () => updater.check(),
  installUpdate: async () => updater.install(),
  deferUpdate: async () => updater.defer(),
  copyDeviceReport: async (id) => clipboard.writeText(manager.report(String(id), app.getVersion())),
  firmwareStatus: (id, refresh) => firmwareInfo(String(id), refresh === true),
  installFirmware: (id, fwupdId) => installFirmware(String(id), String(fwupdId)),
  openWootility: async (id) => {
    if (manager.snapshot().devices.find((x) => x.id === id)?.vendor !== 'Wooting') throw new Error('Wootility is for Wooting keyboards.')
    manager.hold(String(id), 'Wootility has the keyboard')
    return firmware.openWootility((url) => shell.openExternal(url))
  },
  reconnectDevice: async (id) => manager.release(String(id)),
  setAppSettings: async (patch) => {
    // Only the known settings, with the right types, reach the settings file and the autostart entry.
    const p = (patch ?? {}) as Record<string, unknown>
    const clean: Partial<import('@shared/types').AppSettings> = {}
    if (typeof p.runInTray === 'boolean') clean.runInTray = p.runInTray
    if (typeof p.startOnLogin === 'boolean') clean.startOnLogin = p.startOnLogin
    if (typeof p.lowBattery === 'number' && [0, 10, 15, 20, 30].includes(p.lowBattery)) clean.lowBattery = p.lowBattery
    if (typeof p.autoUpdate === 'boolean') {
      clean.autoUpdate = p.autoUpdate
      updater.setAutomatic(p.autoUpdate)
    }
    return saveSettings(clean)
  },
  forgetDevice: async (id) => {
    storage.clearDeviceImage(id)
    manager.forget(id)
  },
  appInfo: async () => ({ version: app.getVersion(), license: 'MIT', homepage: 'https://github.com/Ynnad242/hubless' }),
  readDocument: async (name) => storage.readDocument(name),
  deleteAllData: async () => {
    manager.freeze()
    storage.deleteAllData()
    wipeUserData = true // Chromium's own folder goes once the window is closed (see window-all-closed)
    // Start over as a fresh install; the window is closed by quit() after this call returns.
    setTimeout(() => {
      relaunch(process.argv.slice(1).filter((a) => a !== '--hidden'))
      quit()
    }, 100)
  },
  deviceImages: async (devices) => storage.deviceImages(Array.isArray(devices) ? devices : []),
  chooseDeviceImage: async (id) => {
    const r = await dialog.showOpenDialog(win!, {
      title: 'Choose a Photo for This Device',
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    })
    if (r.canceled || !r.filePaths[0]) return null
    return storage.setDeviceImage(id, r.filePaths[0])
  },
  clearDeviceImage: async (id) => storage.clearDeviceImage(id),
  grantAccess: async () => {
    const r = await storage.installUdevRule()
    if (r.ok) void manager.scan()
    return r
  }
}

ipcMain.handle('hubless:call', async (e, method: unknown, args: unknown) => {
  // Only the app's own page may call in, only listed methods (not inherited ones like "constructor"), with an argument list.
  if (!e.senderFrame || !isAppUrl(e.senderFrame.url)) throw new Error('Call refused: unknown sender.')
  if (typeof method !== 'string' || !Object.hasOwn(api, method)) throw new Error(`Unknown method ${String(method)}.`)
  if (!Array.isArray(args) || args.length > 4) throw new Error('Bad arguments.')
  const fn = api[method as keyof typeof api] as (...a: unknown[]) => Promise<unknown>
  return fn(...args)
})

manager.on('buttons', (id: string, mask: number) => win?.webContents.send('hubless:buttons', id, mask))
manager.on('changed', (snap) => {
  win?.webContents.send('hubless:changed', snap)
  tray.update(snap)
  publishStatus()
})

if (!SHOTS && !app.requestSingleInstanceLock()) app.exit(0)
app.on('second-instance', showWindow)
// Any other quit path (session end, app.quit) must not be swallowed by hide-to-tray.
app.on('before-quit', () => (quitting = true))
handleSignals(quit)

app.whenReady().then(() => {
  // No microphone, notifications-from-the-page, HID-from-the-page or other web permissions: devices are reached
  // through the main process. One exception: the webcam page's live preview may open a camera (video only), and
  // only from Hubless's own window.
  const ownPage = (wc: Electron.WebContents | null) => !!wc && wc === win?.webContents
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => {
    const media = details as { mediaTypes?: string[] }
    cb(perm === 'media' && ownPage(wc) && !!media.mediaTypes?.length && media.mediaTypes.every((t) => t === 'video'))
  })
  session.defaultSession.setPermissionCheckHandler((wc, perm, _origin, details) => perm === 'media' && ownPage(wc) && (details as { mediaType?: string }).mediaType !== 'audio')
  if (app.isPackaged) Menu.setApplicationMenu(null) // drops the default DevTools / reload shortcuts
  createWindow()
  if (!demo && !SHOTS) {
    tray.ensure()
    refreshInstalledWidget()
  }
  manager.start()
  if (SHOTS) void screenshots(SHOTS)
  else {
    watchForUpgrade(restart)
    updater
      .init()
      .then((ok) => ok && updater.setAutomatic(loadSettings().autoUpdate))
      .catch((e) => console.error('updater failed to start', e))
  }
})

/** Dev aid: HUBLESS_SHOTS=dir renders the home screen and every device section into dir, then quits. */
async function screenshots(dir: string) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  mkdirSync(dir, { recursive: true })
  const w = win!
  w.setContentSize(1440, 900)
  if (w.webContents.isLoading()) await new Promise<void>((r) => w.webContents.once('did-finish-load', () => r()))
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const js = (code: string) => w.webContents.executeJavaScript(code)
  const shot = async (name: string) => writeFileSync(`${dir}/${name}.png`, (await w.webContents.capturePage()).toPNG())
  await wait(2500)
  await shot('0-home')
  await js(`document.querySelector('[aria-label="Settings"]')?.click()`)
  await wait(1200)
  await shot('0-settings')
  await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`)
  await wait(400)
  for (const d of manager.snapshot().devices.filter((x) => x.capabilities.length && x.status !== 'inactive')) {
    await js(`window.__open(${JSON.stringify(d.id)})`)
    await wait(1800)
    for (const [i, page] of d.capabilities.entries()) {
      await js(`window.__nav && window.__nav(${JSON.stringify(page)})`)
      await wait(800)
      await shot(`${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i + 1}-${page}`)
    }
    await js('window.__open(null)')
    await wait(400)
  }
  manager.stop()
  app.exit(0)
}
app.on('window-all-closed', () => {
  manager.stop()
  if (wipeUserData) rmSync(app.getPath('userData'), { recursive: true, force: true })
  else updater.installOnQuit()
  // node-hid keeps native read threads alive; exit explicitly once everything is saved.
  app.exit(0)
})
