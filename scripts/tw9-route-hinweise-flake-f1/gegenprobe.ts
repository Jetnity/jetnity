/**
 * TW9-FLAKE-F1-R1 Gegenprobe mit derselben Messimplementierung wie der Browsertest.
 * 1. Unabhängige Frames während des Haltemarkers werden nicht als holdRaf gezählt.
 * 2. Eine noch laufende Rückkehrkorrektur bleibt holdRaf > 0.
 * 3. Bleibt ein Korrekturframe nach Hold-Ende offen, ist holdRaf !== 0.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { rueckkehrMessInitSkript, tw9KorrekturInstrumentierung } from './instrumentierung'

const origin = 'http://127.0.0.1:3487'
const key = 'jetnity:reise:v3'
const ziel = '/reisen/trip-white-mint?ansicht=uebersicht'
const outDir = process.env.TW9_FLAKE_OUT || join(process.cwd(), 'scripts/tw9-route-hinweise-flake-f1/evidence')

type Snapshot = {
  halten: boolean
  holdRaf: number
  holdRafRoh: number
  korrekturErfasst: number
  pending: Array<{ id: number; art: string }>
  y: number
}

type ProbeStand = {
  holdRaf: number[]
  holdRafRoh: number[]
  korrekturErfasst: number
  pending: Record<string, { art: string }>
  beimStart: null | Snapshot
  beimEnde: null | Snapshot
}

function aprilHarnessReise() {
  const roh = readFileSync(join(process.cwd(), 'lib/trips/trip-audit-v1/april-gastreise.fixture.json'), 'utf8')
  const reise = JSON.parse(roh) as { id: string; clientRef: string }
  return { ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint' }
}

async function starten() {
  const [css, js] = await Promise.all([projektCss(), bundeln(false, undefined, [tw9KorrekturInstrumentierung()])])
  const html = dokument(css, 'var __name=(fn)=>fn;' + js)
  try {
    return { html, browser: await chromium.launch() }
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("Executable doesn't exist")) throw error
    return { html, browser: await chromium.launch({ channel: 'chrome' }) }
  }
}

async function oeffnen(browser: Browser, html: string, optionen: { korrekturCancelUnterbinden?: boolean; fremdframeInjizieren?: boolean }) {
  const reise = aprilHarnessReise()
  const context = await browser.newContext({
    viewport: { width: 1280, height: 112 },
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
  await context.addInitScript({
    content: rueckkehrMessInitSkript({
      reiseJson: JSON.stringify(reise),
      key,
      korrekturCancelUnterbinden: optionen.korrekturCancelUnterbinden,
      fremdframeInjizieren: optionen.fremdframeInjizieren,
      gegenprobe: true,
    }),
  })
  const page = await context.newPage()
  await page.goto(origin + ziel)
  await page.getByRole('region', { name: 'Noch zu erledigen', exact: true }).waitFor()
  await page.evaluate((n) => document.documentElement.style.setProperty('font-size', n + '%', 'important'), 100)
  return { context, page }
}

async function auditTagOeffnen(page: Page) {
  const panel = page.getByRole('region', { name: 'Reise prüfen', exact: true })
  const start = panel.getByRole('button', { name: 'Reise prüfen', exact: true })
  if (await start.count()) await start.click()
  for (const bereich of await panel.locator('[data-audit-bereich]').all()) {
    if (!(await bereich.evaluate((el) => (el as HTMLDetailsElement).open))) await bereich.locator('summary').click()
  }
  const knopf = panel.locator('[data-audit-fund]').filter({ hasText: 'Verbindung offen: Split → Zagreb' }).getByRole('button', { name: 'Reisetag öffnen' })
  await knopf.scrollIntoViewIfNeeded()
  await knopf.click()
}

async function standLesen(page: Page) {
  return page.evaluate(() => {
    const stand = (window as Window & { __rueckkehrStand?: ProbeStand }).__rueckkehrStand
    if (!stand) throw new Error('Rückkehrstand fehlt')
    const instrumentierung = (window as Window & { __tw9KorrekturInstrumentierung?: { stellen: number } }).__tw9KorrekturInstrumentierung ?? null
    return {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      holdRaf: stand.holdRaf.length,
      holdRafRoh: stand.holdRafRoh.length,
      korrekturErfasst: stand.korrekturErfasst,
      instrumentierung,
      pending: stand.holdRafRoh.map((id) => ({ id, ...(stand.pending[id] ?? stand.pending[String(id)] ?? { art: 'unbekannt' }) })),
      beimStart: stand.beimStart,
      beimEnde: stand.beimEnde,
      y: window.scrollY,
    }
  })
}

async function fall(browser: Browser, html: string, optionen: { korrekturCancelUnterbinden?: boolean; fremdframeInjizieren?: boolean }) {
  const { context, page } = await oeffnen(browser, html, optionen)
  try {
    await auditTagOeffnen(page)
    await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await page.goBack()
    await page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]').waitFor()
    await page.waitForFunction(() => {
      const stand = (window as Window & { __rueckkehrStand?: ProbeStand }).__rueckkehrStand
      return Boolean(stand?.beimEnde)
    }, undefined, { timeout: 3000 })
    return await standLesen(page)
  } finally {
    await context.close()
  }
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const { browser, html } = await starten()
  try {
    const laufend = await fall(browser, html, {})
    const unabhaengig = await fall(browser, html, { fremdframeInjizieren: true })
    const ohneCancel = await fall(browser, html, { korrekturCancelUnterbinden: true })

    const instrumentierungGueltig = Boolean(
      laufend.instrumentierung?.stellen === 4
      && unabhaengig.instrumentierung?.stellen === 4
      && ohneCancel.instrumentierung?.stellen === 4,
    )
    const laufendErkannt = Boolean(laufend.beimStart && laufend.beimStart.halten && laufend.beimStart.holdRaf > 0 && laufend.korrekturErfasst > 0)
    const nachEndeNull = Boolean(laufend.beimEnde && laufend.beimEnde.halten === false && laufend.beimEnde.holdRaf === 0)
    const fremdBeimStart = Boolean(
      unabhaengig.beimStart
      && unabhaengig.beimStart.pending.some((eintrag) => eintrag.art === 'fremd')
      && unabhaengig.beimStart.holdRafRoh > unabhaengig.beimStart.holdRaf,
    )
    const fremdAusgeblendet = Boolean(
      unabhaengig.beimEnde
      && unabhaengig.beimEnde.holdRaf === 0
      && (unabhaengig.beimEnde.holdRafRoh > 0 || unabhaengig.beimStart!.holdRafRoh > unabhaengig.beimStart!.holdRaf),
    )
    const ohneCancelBleibt = Boolean(ohneCancel.beimEnde && ohneCancel.beimEnde.halten === false && ohneCancel.beimEnde.holdRaf > 0)
    const assertionWuerdeFehlschlagen = Boolean(ohneCancel.beimEnde && ohneCancel.beimEnde.holdRaf !== 0)

    const bericht = {
      laufend,
      unabhaengig,
      ohneCancel,
      pruefung: {
        instrumentierungGueltig,
        laufendErkannt,
        nachEndeNull,
        fremdBeimStart,
        fremdAusgeblendet,
        ohneCancelBleibt,
        assertionWuerdeFehlschlagen,
      },
    }
    writeFileSync(join(outDir, 'gegenprobe.json'), JSON.stringify(bericht, null, 2) + '\n')
    console.log(JSON.stringify(bericht.pruefung, null, 2))
    if (!instrumentierungGueltig || !laufendErkannt || !nachEndeNull || !fremdBeimStart || !fremdAusgeblendet || !ohneCancelBleibt || !assertionWuerdeFehlschlagen) {
      throw new Error('Gegenprobe fehlgeschlagen: ' + JSON.stringify(bericht, null, 2))
    }
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
