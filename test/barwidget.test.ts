// The Omarchy bar widget ships with Hubless: found in the app's resources when installed, in the repo from source.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { WIDGET_ID, shippedWidget } from '../src/main/barwidget'

describe('bar widget', () => {
  it('finds the copy shipped with Hubless', () => {
    const dir = shippedWidget('/nowhere', join(__dirname, '../src/main'))
    expect(dir).toBeDefined()
    expect(JSON.parse(readFileSync(join(dir!, 'manifest.json'), 'utf8')).id).toBe(WIDGET_ID)
    for (const f of ['Panel.qml', 'Model.js']) expect(existsSync(join(dir!, f))).toBe(true)
  })

  it('is packaged into the app', () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8'))
    expect(pkg.build.extraResources).toContainEqual({ from: 'integrations/omarchy/ynnad.hubless', to: `omarchy/${WIDGET_ID}` })
  })
})
