/** TW9-FLAKE-D0: Lage des Nach-oben-Knopfs gegenüber dem fokussierten Rückkehrknopf. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const origin = 'http://127.0.0.1:3487'
const outDir = process.env.TW9_FLAKE_OUT || join(process.cwd(), 'scripts/tw9-route-hinweise-flake-d0/evidence')

async function messen(height: number) {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const html = dokument(css, 'var __name=(fn)=>fn;' + js)
  const roh = readFileSync(join(process.cwd(), 'lib/trips/trip-audit-v1/april-gastreise.fixture.json'), 'utf8')
  const reise = { ...JSON.parse(roh), id: 'trip-white-mint', clientRef: 'trip-white-mint' }
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1280, height },
    locale: 'de-CH',
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
  })
  await context.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { photo: null, grund: 'kein-foto' } })
    if (req.resourceType() === 'image') {
      if (!/^\/(images|brand)\/[\w/.%-]+$/.test(url.pathname)) return route.abort()
      return route.fulfill({ path: join(process.cwd(), 'public', decodeURIComponent(url.pathname)) })
    }
    return route.fulfill({ contentType: 'text/html', body: html })
  })
  await context.addInitScript(({ reise: daten }) => {
    localStorage.setItem('jetnity:reise:v3', JSON.stringify(daten))
    localStorage.setItem('jetnity:workspace-theme:v1', 'dark')
  }, { reise })
  const page = await context.newPage()
  await page.goto(origin + '/reisen/trip-white-mint?ansicht=uebersicht')
  await page.getByRole('region', { name: 'Als Nächstes', exact: true }).waitFor()
  const panel = page.getByRole('region', { name: 'Reise prüfen', exact: true })
  const start = panel.getByRole('button', { name: 'Reise prüfen', exact: true })
  if (await start.count()) await start.click()
  for (const bereich of await panel.locator('[data-audit-bereich]').all()) {
    if (!(await bereich.evaluate((el) => (el as HTMLDetailsElement).open))) await bereich.locator('summary').click()
  }
  const oeffnen = panel.locator('[data-audit-fund]').filter({ hasText: 'Verbindung offen: Split → Zagreb' }).getByRole('button', { name: 'Reisetag öffnen' })
  await oeffnen.scrollIntoViewIfNeeded()
  await oeffnen.click()
  await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
  await page.goBack()
  await page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]').waitFor()
  await page.waitForFunction(() => !document.querySelector('[data-rueckkehr-sicht-halten]'), undefined, { timeout: 3000 })
  const lage = await page.evaluate(() => {
    const rueck = document.querySelector('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    const fest = [...document.querySelectorAll('button')].filter((b) => getComputedStyle(b).position === 'fixed')
    const rechteck = (el: Element | null) => {
      if (!(el instanceof HTMLElement)) return null
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }
    }
    const aktiv = document.activeElement
    const animationen = aktiv instanceof HTMLElement && typeof aktiv.getAnimations === 'function'
      ? aktiv.getAnimations().map((a) => ({ playState: a.playState, type: a.constructor.name }))
      : []
    return {
      innerHeight,
      y: window.scrollY,
      aktivIstRueckkehr: Boolean(rueck && aktiv === rueck),
      rueck: rechteck(rueck),
      animationen,
      festeKnoepfe: fest.map((b) => ({
        label: b.getAttribute('aria-label'),
        className: String(b.className).slice(0, 120),
        rect: rechteck(b),
        opacity: getComputedStyle(b).opacity,
        visibility: getComputedStyle(b).visibility,
      })),
    }
  })
  await browser.close()
  return { height, ...lage }
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const werte = []
  for (const height of [112, 120, 960]) werte.push(await messen(height))
  writeFileSync(join(outDir, 'backtotop-lage.json'), JSON.stringify(werte, null, 2) + '\n')
  console.log(JSON.stringify(werte, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
