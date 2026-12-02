import { contextBridge, ipcRenderer } from 'electron'
import type { AppSnapshot, HublessApi, UpdateStatus } from '@shared/types'

const call =
  (method: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke('hubless:call', method, args)

const methods = [
  'snapshot', 'mouseState', 'saveProfile', 'previewHits', 'watchDepth', 'activateProfile', 'setProfileEnabled', 'replaceProfile',
  'backup', 'listBackups', 'restoreBackup', 'openBackupsFolder', 'exportProfile', 'importProfile', 'grantAccess', 'forgetDevice', 'appSettings', 'setAppSettings', 'barWidget', 'setBarWidget',
  'deviceImages', 'chooseDeviceImage', 'clearDeviceImage', 'appInfo', 'readDocument', 'deleteAllData', 'updateStatus', 'checkForUpdates', 'installUpdate', 'deferUpdate', 'copyDeviceReport',
  'keyboardState', 'keyboardAction', 'keyboardAnalog', 'headsetState', 'setHeadset', 'peripheralState', 'setPeripheral', 'cameraState', 'setCamera', 'setCameraKeep', 'resetCamera',
  'firmwareStatus', 'installFirmware', 'openWootility', 'reconnectDevice'
]

const api = Object.fromEntries(methods.map((m) => [m, call(m)])) as unknown as HublessApi
api.onChange = (cb: (s: AppSnapshot) => void) => {
  const listener = (_e: unknown, s: AppSnapshot) => cb(s)
  ipcRenderer.on('hubless:changed', listener)
  return () => ipcRenderer.removeListener('hubless:changed', listener)
}

api.onButtons = (cb: (id: string, mask: number) => void) => {
  const listener = (_e: unknown, id: string, mask: number) => cb(id, mask)
  ipcRenderer.on('hubless:buttons', listener)
  return () => ipcRenderer.removeListener('hubless:buttons', listener)
}

api.onDepth = (cb: (id: string, l: number, r: number) => void) => {
  const listener = (_e: unknown, id: string, l: number, r: number) => cb(id, l, r)
  ipcRenderer.on('hubless:depth', listener)
  return () => ipcRenderer.removeListener('hubless:depth', listener)
}

api.onUpdate = (cb: (s: UpdateStatus) => void) => {
  const listener = (_e: unknown, s: UpdateStatus) => cb(s)
  ipcRenderer.on('hubless:update', listener)
  return () => ipcRenderer.removeListener('hubless:update', listener)
}

api.onFirmwareProgress = (cb: (id: string, pct: number) => void) => {
  const listener = (_e: unknown, id: string, pct: number) => cb(id, pct)
  ipcRenderer.on('hubless:firmware', listener)
  return () => ipcRenderer.removeListener('hubless:firmware', listener)
}

contextBridge.exposeInMainWorld('hubless', api)
