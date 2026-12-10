// Lokal: node --import tsx scripts/workspace-simulation/kalender.ts ZIELORDNER
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type { KalenderMessung } from './kalender-probe'

async function main() {
  const ziel = process.argv[2]
  if (!ziel) throw Error('Zielordner für die Messwerte angeben.')
  await mkdir(ziel, { recursive: true })
  const js = await bundeln(false, 'scripts/workspace-simulation/kalender-probe.tsx')
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'"
  const html = dokument(await projektCss(), js).replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="'+csp+'">')
  await writeFile(join(ziel, 'kalender.html'), html)
  if (process.argv.includes('--nur-html')) return

  const browser = await chromium.launch()
  try {
    const ctx = await browser.newContext({ locale: 'de-CH', serviceWorkers: 'block' })
    const url = 'http://127.0.0.1/kalenderprobe'
    await ctx.route('**/*', route => route.request().url() === url && route.request().isNavigationRequest()
      ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort())
    const page = await ctx.newPage()
    await page.goto(url)
    const messungen: KalenderMessung[] = []
    for (const breite of [320, 359, 360, 640, 641, 725, 726, 727, 1280]) {
      await page.setViewportSize({ width: breite, height: 950 })
      for (const theme of ['light','dark'] as const) for (const schrift of [100,200]) {
        for (const modus of ['direkt','simulation','zeitraum'] as const) {
          messungen.push(await page.evaluate(async p => window.kalenderMessen(p.modus, p.theme, p.schrift), { modus, theme, schrift }))
        }
      }
    }
    await writeFile(join(ziel,'messungen.json'), JSON.stringify({ browser: browser.version(), messungen }, null, 2))
    assert.deepEqual(messungen.filter(m => m.fehler.length), [])
  } finally { await browser.close() }
}
void main()
