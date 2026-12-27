/**
 * TW9-FLAKE-F1-R1: ohne Instrumentierung muss die Messung abbrechen.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { rueckkehrMessInitSkript } from './instrumentierung'

async function main() {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const html = dokument(css, 'var __name=(fn)=>fn;' + js)
  const roh = readFileSync(join(process.cwd(), 'lib/trips/trip-audit-v1/april-gastreise.fixture.json'), 'utf8')
  const reise = { ...JSON.parse(roh), id: 'trip-white-mint', clientRef: 'trip-white-mint' }
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1280, height: 112 }, locale: 'de-CH' })
  const errors: string[] = []
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== 'http://127.0.0.1:3487') return route.abort()
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { photo: null, grund: 'kein-foto' } })
    return route.fulfill({ contentType: 'text/html', body: html })
  })
  await context.addInitScript({
    content: rueckkehrMessInitSkript({
      reiseJson: JSON.stringify(reise),
      key: 'jetnity:reise:v3',
    }),
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('http://127.0.0.1:3487/reisen/trip-white-mint?ansicht=uebersicht')
  let evaluateFehler = ''
  try {
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      try {
        window.requestAnimationFrame(() => resolve())
      } catch (error) {
        reject(error)
      }
    }))
  } catch (error) {
    evaluateFehler = error instanceof Error ? error.message : String(error)
  }
  await browser.close()
  const treffer = [...errors, evaluateFehler].some((text) => text.includes('Messfehler: Rückkehrkorrektur-Instrumentierung fehlt oder ist ungültig'))
  console.log(JSON.stringify({ errors, evaluateFehler, treffer }, null, 2))
  if (!treffer) throw new Error('Messfehler-Probe: fehlende Instrumentierung blieb unbemerkt')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
