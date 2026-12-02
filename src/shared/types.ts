// Types shared by the main process (device drivers) and the renderer (UI).

export type DeviceKind = 'mouse' | 'keyboard' | 'headset' | 'webcam'
export type Capability = 'triggers' | 'sensor' | 'buttons' | 'profiles' | 'device' | 'actuation' | 'keymap' | 'advanced' | 'lighting' | 'audio' | 'camera' | 'settings'

export interface Hits {
  actuation: number // 1 (shallow) .. 10 (deep)
  rtLevel: number // rapid-trigger reset distance 1..5
  rtOn: boolean
  haptics: number // 0 (off) .. 5
}

export interface Stage {
  x: number // 0 = stage switched off
  y: number
  lod: number // lift-off distance 1 low .. 3 high
}

export interface ProfileData {
  sector: number
  fmt: number
  enabled: boolean
  rateHz: number
  rateWiredHz: number | null
  stages: Stage[]
  defaultStage: number
  shiftStage: number
  hits: Hits[] | null
  buttons: string[] // 4-byte actions as hex
  shiftButtons: string[]
  name: string
  angleSnap: boolean
  sleepS: number | null
  offS: number | null
  raw: string // the whole sector as hex; unknown bytes are kept
  /** Settings that only some mice have (Endgame Gear today). */
  extras?: MouseExtras
  /** One entry per lighting zone in MouseState.lighting (mice with RGB only). */
  lighting?: LightSetting[]
}

// ---------------------------------------------------------------- mouse lighting
/** off · one colour · breathing in one colour · cycling through all colours · 'other': an effect Hubless can't
 *  edit (left as it is until the zone is changed). */
export type LightEffect = 'off' | 'static' | 'breathing' | 'cycle' | 'other'

export interface LightSetting {
  effect: LightEffect
  color: string // #rrggbb
  brightness: number // 0..100 percent
  speedMs: number // one breath or one colour cycle
}

export interface LightZone {
  label: string // "Logo", "Scroll wheel", …
  effects: LightEffect[] // what this zone can do, besides 'other'
  brightness: LightEffect[] // effects whose brightness can be set
  speed: LightEffect[] // effects whose speed can be set
}

export interface MouseExtras {
  liftOffMm: number // 1 or 2
  debounceMs: number // 0..25
  motionSync: boolean
  rippleControl: boolean
  slamClickFilter?: boolean // Endgame Gear only
  jitterFilter?: boolean
}

/** What a non-Logitech mouse can do; missing means "like a Logitech onboard profile". */
export interface MouseLimits {
  stages: number
  startStage: boolean
  shiftStage: boolean
  profiles: boolean
  functions: number[] // Logitech function ids the mouse supports
  buttons?: boolean // false: buttons can't be remapped (no Buttons page; debounce moves to Sensor)
  liftOff?: number[] // lift-off choices in mm (default 1 and 2)
  debounceMax?: number // ms (default 25; 0 = no debounce setting)
  filters?: boolean // slam-click and jitter filters (default true)
  motionSync?: boolean // default true
  rippleControl?: boolean // default true
  angleSnap?: boolean // default true
}

export interface Battery {
  percent: number
  status: string
  charging: boolean
}

export interface DpiGridData {
  values: number[]
  ranges: [number, number, number][] // [from, to, step]
}

export interface MouseState {
  profiles: ProfileData[]
  activeSector: number
  stage: number
  rates: number[]
  grid: DpiGridData
  hitsCaps: { actuation: number; rt: number; haptics: number } | null
  hasFactory: boolean
  firmware: string
  serial: string
  protocol: string
  onboard: { fmt: number; profiles: number; buttons: number; sectorSize: number } | null
  features: { index: number; id: number; hidden: boolean; version: number }[]
  limits?: MouseLimits
  /** The mouse's lighting zones; missing or empty: no lighting Hubless can change. */
  lighting?: LightZone[]
}

// ---------------------------------------------------------------- keyboards (Wooting)
export interface KeyboardSettings {
  actuationMm: number // 0.1 .. 4.0
  rapidTrigger: boolean
  rtPressMm: number // rapid-trigger sensitivity
  rtReleaseMm: number | null // separate release sensitivity, or null to use the press value
  continuousRt: boolean // stay in rapid trigger until the key is fully released
  tachyon: boolean
}

export interface AdvancedKey {
  key: number // matrix id
  kind: 'modTap' | 'toggle' | 'snapTap' | 'socd' | 'dks' | 'other'
  tap?: number
  hold?: number
  code?: number
  other?: number // the paired key for Snap Tap / SOCD
  mode?: number
  codes?: number[]
}

export interface KeyboardState {
  firmware: string
  serial: string
  model: string
  active: number
  profiles: { slot: number; name: string; settings: KeyboardSettings }[]
  layout: import('./wooting').KeyDef[]
  layers: number[][][] // [layer][row][col] Wooting key codes; layer 0 = base, 1 = Fn, 2 = Fn 2
  perKeyActuation: Record<number, number> // matrix id -> mm
  rtGroups: { keys: number[]; pressMm: number; releaseMm: number }[]
  advanced: AdvancedKey[]
  lighting: { brightness: number; colors: string[][]; effect: boolean; canRestoreEffect: boolean }
  backups: number
}

export type KeyboardAction =
  | { type: 'settings'; slot: number; settings: KeyboardSettings }
  | { type: 'activate'; slot: number }
  | { type: 'rename'; slot: number; name: string }
  | { type: 'perKey'; keys: number[]; actuationMm?: number | null; rt?: { pressMm: number; releaseMm: number } | null }
  | { type: 'map'; layer: number; keys: number[]; code: number | null } // null = back to default
  | { type: 'advanced'; key: number; entry: AdvancedKey | null }
  | { type: 'lighting'; brightness?: number; paint?: { keys: number[]; color: string }; effect?: 'static' | 'original' }
  | { type: 'restore' }
  | { type: 'reload' }

// ---------------------------------------------------------------- generic device settings
// Headsets and keyboards whose drivers describe their own settings (Logitech G headsets and keyboards, and more):
// the page draws whatever the device offers.
export interface DeviceSetting {
  key: string
  label: string
  hint?: string
  group: string
  /** 'color': value is 0xRRGGBB */
  kind: 'slider' | 'switch' | 'choice' | 'eq' | 'color'
  value: number
  min?: number
  max?: number
  step?: number
  unit?: string // shown after the value, e.g. '%', ' min'
  /** what the slider's lowest value means, e.g. 'Off' or 'Never' */
  zeroLabel?: string
  options?: { value: number; label: string }[]
  /** kind 'eq': band frequencies in Hz and gains in dB */
  bands?: { freq: number; gain: number }[]
}

export interface PeripheralState {
  settings: DeviceSetting[]
  battery: number | null
  charging: boolean
  /** why some settings aren't shown, e.g. lighting not supported yet */
  note?: string
}

export type SettingValue = number | number[]

// ---------------------------------------------------------------- webcams (any UVC camera, through V4L2)
export interface CameraControl {
  name: string // V4L2 control name, e.g. brightness, focus_absolute
  type: 'int' | 'bool' | 'menu'
  min: number
  max: number
  step: number
  default: number
  value: number
  /** greyed out by the camera right now, e.g. exposure time while auto exposure is on */
  inactive: boolean
  options?: { value: number; label: string }[]
}

export interface CameraState {
  controls: CameraControl[]
  /** put saved settings back when another app (Discord, Zoom, OBS) changes them */
  keep: boolean
  /** settings Hubless has saved for this camera, by control name */
  saved: Record<string, number>
  /** the camera's name as the browser lists it, to pick it for the live preview */
  label: string
  /** v4l2-ctl isn't installed, so nothing can be read or changed */
  needsTools?: boolean
}

// ---------------------------------------------------------------- headsets (Fractal Scape)
export interface EqBand {
  type: 'peak' | 'lowShelf' | 'highShelf' | 'lowPass' | 'highPass' | 'notch' | 'bandPass'
  freq: number
  gain: number
  q: number
}

export interface HeadsetState {
  dongleFirmware: string
  headsetFirmware: string
  serial: string
  connected: boolean
  battery: number | null
  boomMic: boolean
  muted: boolean
  eqSlot: number
  presets: { slot: number; bands: EqBand[] }[]
  sidetone: boolean
  sidetoneLevel: number
  noiseCancelling: boolean
  lighting: boolean
}

export type HeadsetPatch = Partial<Pick<HeadsetState, 'eqSlot' | 'sidetone' | 'noiseCancelling' | 'lighting' | 'sidetoneLevel'>> & {
  /** write bands into an EQ slot; `live` previews without saving */
  eq?: { slot: number; bands: EqBand[]; live?: boolean }
  /** forget a slot's custom EQ (slots 2 and 3 fall back to their factory preset) */
  eraseEq?: number
}

/** ready: configurable now · asleep: paired but not answering · inactive: seen before, not plugged in ·
 *  unsupported: plugged in, but Hubless has no driver for it yet */
export type DeviceStatus = 'ready' | 'asleep' | 'inactive' | 'unsupported'

/** One entry of the built-in mouse catalog (data/mice.json). */
export interface CatalogModel {
  vendor: string
  name: string
  kind: string
  protocol: string // razer, logitech-hidpp20, steelseries, sinowealth, asus, endgame, …
  maxDpi: number | null
  ids: { vid: number; pid: number; connection: string | null }[]
  popular: boolean
  verified: boolean
  source: string
}

export interface DeviceSummary {
  id: string
  kind: DeviceKind
  vendor: string
  name: string
  connection: string
  status: DeviceStatus
  battery: Battery | null
  capabilities: Capability[]
  verified: boolean
  demo: boolean
  lastSeen: number
  /** overrides the status line on the home card, e.g. "Headset off" */
  note?: string
  /** modelKey() of the photo shipped for this model, when it differs from the one its name gives */
  photo?: string
  /** what the built-in catalog knows about this model */
  model?: Pick<CatalogModel, 'protocol' | 'maxDpi' | 'popular'>
}

export interface AppSnapshot {
  devices: DeviceSummary[]
  missingPermission: string[] // vendors we can see but not open
  asleep: string[] // paired devices that aren't answering
  searching: boolean
}

export interface BackupInfo {
  path: string
  created: number
  label: string
}

/** Everything the renderer may call (exposed by the preload script as window.hubless). */
// ---------------------------------------------------------------- firmware updates
/** A part of a device fwupd can update (the mouse itself, or its receiver). */
export interface FirmwareComponent {
  fwupdId: string
  name: string
  version: string
  updatable: boolean
  update?: { version: string; summary: string; notes: string; sizeBytes: number }
}

export interface FirmwareInfo {
  /** how this device gets firmware updates on Linux */
  route: 'fwupd' | 'wootility' | 'vendor-app' | 'none'
  current: string
  /** fwupd: the parts it knows; empty when fwupd doesn't support this device */
  components: FirmwareComponent[]
  fwupdInstalled: boolean
  /** the maker's own app, for devices without a Linux route */
  vendorApp?: string
  /** Hubless has let go of the device (an update is running or Wootility has it) */
  held: boolean
}

export interface HublessApi {
  snapshot(): Promise<AppSnapshot>
  mouseState(id: string): Promise<MouseState>
  saveProfile(id: string, profile: ProfileData): Promise<MouseState>
  previewHits(id: string, hits: Hits[]): Promise<void>
  /** start/stop the live HITS button-depth stream */
  watchDepth(id: string, on: boolean): Promise<void>
  onDepth(cb: (id: string, left: number, right: number) => void): () => void
  activateProfile(id: string, sector: number): Promise<MouseState>
  setProfileEnabled(id: string, slot: number, enabled: boolean): Promise<MouseState>
  replaceProfile(id: string, sector: number, source: 'factory' | { fromSector: number } | { raw: string }): Promise<MouseState>
  backup(id: string): Promise<string>
  listBackups(id: string): Promise<BackupInfo[]>
  restoreBackup(id: string, path: string): Promise<MouseState>
  openBackupsFolder(id: string): Promise<void>
  exportProfile(id: string, sector: number): Promise<string | null>
  importProfile(id: string, sector: number): Promise<MouseState | null>
  grantAccess(): Promise<{ ok: boolean; message: string }>
  forgetDevice(id: string): Promise<void>
  appSettings(): Promise<AppSettings>
  setAppSettings(patch: Partial<AppSettings>): Promise<AppSettings>
  /** whether the Omarchy bar widget can be added here, and whether it is on the bar */
  barWidget(): Promise<BarWidgetState>
  setBarWidget(on: boolean): Promise<BarWidgetState>
  keyboardState(id: string): Promise<KeyboardState>
  keyboardAction(id: string, action: KeyboardAction): Promise<KeyboardState>
  /** live travel of every key, rows × columns, 0..255 over 0..4 mm */
  keyboardAnalog(id: string): Promise<number[][]>
  headsetState(id: string): Promise<HeadsetState>
  peripheralState(id: string): Promise<PeripheralState>
  /** a number, or every EQ band's gain for kind 'eq' */
  setPeripheral(id: string, key: string, value: SettingValue): Promise<PeripheralState>
  cameraState(id: string): Promise<CameraState>
  /** set controls (several at once, e.g. turning auto exposure off with a new exposure time) and save them */
  setCamera(id: string, values: Record<string, number>): Promise<CameraState>
  setCameraKeep(id: string, keep: boolean): Promise<CameraState>
  /** factory values for every control, and forget the saved settings */
  resetCamera(id: string): Promise<CameraState>
  setHeadset(id: string, patch: HeadsetPatch): Promise<HeadsetState>
  /** Custom card photos the user picked, as data URLs keyed by device id. */
  deviceImages(devices: { id: string; vendor: string; name: string; photo?: string }[]): Promise<Record<string, string>>
  chooseDeviceImage(id: string): Promise<string | null>
  clearDeviceImage(id: string): Promise<void>
  /** version and license, for the About section */
  appInfo(): Promise<{ version: string; license: string; homepage: string }>
  /** the shipped privacy statement or third-party notices, as Markdown text */
  readDocument(name: 'privacy' | 'licenses'): Promise<string>
  /** remove settings, device list, photos, backups and the autostart entry, then restart fresh */
  deleteAllData(): Promise<void>
  updateStatus(): Promise<UpdateStatus>
  /** look for a new release now (and download it) */
  checkForUpdates(): Promise<UpdateStatus>
  /** install a downloaded update and restart */
  installUpdate(): Promise<void>
  /** copy a read-only report about a device (for a GitHub issue) to the clipboard */
  copyDeviceReport(id: string): Promise<void>
  /** "Not now" on the startup update screen: install when Hubless closes instead */
  deferUpdate(): Promise<void>
  onUpdate(cb: (s: UpdateStatus) => void): () => void
  onChange(cb: (snap: AppSnapshot) => void): () => void
  /** physical button state of a mouse (bit 0 left, 1 right, 2 middle, 3 back, 4 forward) */
  onButtons(cb: (id: string, mask: number) => void): () => void
  /** how this device's firmware can be updated, and whether an update is out (refresh: ask the LVFS now) */
  firmwareStatus(id: string, refresh?: boolean): Promise<FirmwareInfo>
  /** install the newest fwupd firmware for one part of the device; progress comes through onFirmwareProgress */
  installFirmware(id: string, fwupdId: string): Promise<FirmwareInfo>
  onFirmwareProgress(cb: (id: string, pct: number) => void): () => void
  /** let go of a Wooting keyboard and open Wootility to update it */
  openWootility(id: string): Promise<'app' | 'web'>
  /** take the device back after Wootility is done */
  reconnectDevice(id: string): Promise<void>
}

export interface AppSettings {
  /** keep running in the tray when the window is closed (needed for battery alerts) */
  runInTray: boolean
  /** start hidden in the tray when you log in */
  startOnLogin: boolean
  /** notify when a device's battery drops to this % (0 = off) */
  lowBattery: number
  /** look for a new release on GitHub at start (and every few hours) and download it in the background */
  autoUpdate: boolean
}

/** The Hubless widget in the Omarchy bar. */
export interface BarWidgetState {
  /** Omarchy's shell is running, so the widget can be added */
  available: boolean
  on: boolean
}

/** Where the app's self-update stands. */
export type UpdateStatus =
  | { state: 'unsupported'; reason: string } // running from source, or an install type that can't update itself
  | { state: 'idle'; checkedAt: number | null }
  | { state: 'checking' }
  | { state: 'none'; checkedAt: number } // already the newest version
  // startup: found by the check when Hubless started, so it installs as soon as it's downloaded (unless deferred)
  | { state: 'downloading'; version: string; percent: number; startup: boolean }
  | { state: 'ready'; version: string; needsPassword: boolean; startup: boolean } // installs on restart (or when Hubless quits)
  | { state: 'installing'; version: string; startup: boolean }
  | { state: 'error'; message: string }
