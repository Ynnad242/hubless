// The Hubless widget for the Omarchy bar (integrations/omarchy/ynnad.hubless): installed into the user's Omarchy
// plugins and put on the bar from Settings, using Omarchy's own commands. Other desktops have the tray instead.
import { execFile } from 'node:child_process'
import { cpSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { BarWidgetState } from '@shared/types'

export const WIDGET_ID = 'ynnad.hubless'
const PLUGINS = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'omarchy', 'plugins')
const TARGET = join(PLUGINS, WIDGET_ID)

/** The copy shipped with Hubless: in the app's resources when installed, in the repo when run from source. */
export function shippedWidget(resources = process.resourcesPath ?? '', here = __dirname) {
  return [join(resources, 'omarchy', WIDGET_ID), join(here, '../../integrations/omarchy', WIDGET_ID)].find((d) =>
    existsSync(join(d, 'manifest.json'))
  )
}

function run(cmd: string, args: string[], timeout = 8000) {
  return new Promise<string>((resolve, reject) =>
    execFile(cmd, args, { timeout }, (err, stdout, stderr) => (err ? reject(new Error(String(stderr || err.message).trim())) : resolve(String(stdout).trim())))
  )
}

async function plugins(): Promise<{ id: string; enabled: boolean }[] | null> {
  try {
    const list = JSON.parse(await run('omarchy-shell', ['shell', 'listPlugins']))
    return Array.isArray(list) ? list : null
  } catch {
    return null // not Omarchy, or its shell isn't running
  }
}

export async function barWidgetState(): Promise<BarWidgetState> {
  if (process.platform !== 'linux' || !shippedWidget()) return { available: false, on: false }
  const list = await plugins()
  if (!list) return { available: false, on: false }
  return { available: true, on: !!list.find((p) => p.id === WIDGET_ID && p.enabled) }
}

/** true when the installed widget's files differ from the shipped ones (Hubless updated it). */
function differs(from: string, to: string) {
  try {
    return readdirSync(from).some((f) => !existsSync(join(to, f)) || !readFileSync(join(from, f)).equals(readFileSync(join(to, f))))
  } catch {
    return true
  }
}

function install(from: string) {
  if (existsSync(TARGET) && !differs(from, TARGET)) return false
  cpSync(from, TARGET, { recursive: true, force: true })
  return true
}

export async function setBarWidget(on: boolean): Promise<BarWidgetState> {
  const from = shippedWidget()
  const list = await plugins()
  if (!from || !list) throw new Error('The bar widget needs Omarchy’s shell to be running.')
  if (!on) {
    if (list.some((p) => p.id === WIDGET_ID)) await run('omarchy-shell', ['shell', 'setPluginEnabled', WIDGET_ID, 'false'])
    return barWidgetState()
  }
  const known = list.some((p) => p.id === WIDGET_ID)
  if (install(from)) {
    await run('omarchy-shell', ['shell', 'rescanPlugins'])
    // The shell scans in the background; wait until it knows the widget before asking for it.
    for (let i = 0; i < 25 && !(await plugins())?.some((p) => p.id === WIDGET_ID); i++) await new Promise((r) => setTimeout(r, 200))
  }
  // The first time: next to the Agents icon when there is one, otherwise where the widget asks to go. After that the
  // bar keeps the spot the user gave it.
  const next = !known && list.find((p) => p.id === 'omarchy.agents' && p.enabled)
  const placement = next ? { section: 'right', before: 'omarchy.agents' } : {}
  const result = await run('omarchy-shell', ['shell', 'enablePlugin', WIDGET_ID, JSON.stringify(placement)])
  if (result !== 'ok') throw new Error(`Omarchy didn’t add the widget: ${result}`)
  return barWidgetState()
}

/** At start: bring an installed widget up to date with this version of Hubless (takes effect when the bar restarts). */
export function refreshInstalledWidget() {
  const from = shippedWidget()
  if (!from || !existsSync(join(TARGET, 'manifest.json'))) return
  try {
    if (JSON.parse(readFileSync(join(TARGET, 'manifest.json'), 'utf8')).id === WIDGET_ID) install(from)
  } catch {
    /* the user's own copy, leave it */
  }
}
