import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

import type { Browser, Page } from 'playwright'

import { prepareTestBanner, testOrigin } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { ORGANISIEREN_HINWEIS } from '@/components/trips/LeistungsStatus'
import { kontoAttrappe, kuenftigeReise, MOTOREN, motorStarten, SPEICHER, werkbankServer, type Motor } from '@/lib/trips/organisieren/browser-werkbank'
import { ANBIETER_RAHMEN, bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

/**
 * FLUG-INLINE-P2: Ergebnisrahmen folgt der gemeldeten Inhaltshöhe.
 * Anbieterrahmen werden abgefangen. Synthetische Angebote, keine echte Anbieterabfrage.
 * CI startet nur Chromium; Playwright-WebKit bleibt über ORGANISIEREN_WEBKIT=1 lokal.
 * Die Sichtmatrix läuft nur mit FLUG_INLINE_P2_VISUAL=1.
 */
const HINWEIS = ORGANISIEREN_HINWEIS
const VISUELL = process.env.FLUG_INLINE_P2_VISUAL === '1'
const EVIDENCE = process.env.FLUG_INLINE_EVIDENCE_DIR
const FENSTER = [
  [1440, 900], [1280, 800], [768, 1024], [390, 844], [375, 812],
] as const

type Modus = 'bereit' | 'ohne-hoehe' | 'ungueltig'

const browser: Partial<Record<Motor, Browser>> = {}
let server: Awaited<ReturnType<typeof werkbankServer>>

before(async () => {
  const [css, vergleich] = await Promise.all([
    projektCss(), bundeln(true, undefined, [kontoAttrappe], true),
  ])
  server = await werkbankServer(url => dokument(css, url.searchParams.get('test-rahmen') === '1' ? vergleich : vergleich))
  for (const name of MOTOREN) browser[name] = await motorStarten(name)
}, { timeout: 120_000 })
after(async () => {
  for (const b of Object.values(browser)) await b?.close()
  await server?.schliessen()
})

const suchbereich = (page: Page) => page.locator('[data-organisieren-suche="fluege"]')

function anbieterDokument(modus: Modus) {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Synthetische Flugangebote</title>
<style>
  html,body{margin:0;height:auto;overflow:visible;font:16px/1.4 sans-serif;background:#f7f4ee;color:#17332c}
  main{padding:16px}
  article{border:1px solid #d5ddd8;border-radius:12px;padding:12px;margin:12px 0;background:#fff;min-height:140px}
  button{min-height:44px;padding:0 16px;font:inherit}
  #filter{min-height:220px}
</style></head><body>
<main>
  <h1>Synthetische Flugangebote</h1>
  <section id="filter">
    <button type="button" id="filtern">Direkt filtern</button>
    <button type="button" id="sortieren">Sortieren</button>
    <button type="button" id="details">Flugdetails</button>
    <button type="button" id="mehr">Weitere Angebote</button>
  </section>
  <article data-synth-angebot="erstes"><h2>Erstes Angebot</h2><p>CHF 420</p></article>
  <article data-synth-angebot="mitte"><h2>Mittleres Angebot</h2><p>CHF 510</p></article>
  <article data-synth-angebot="letztes"><h2>Letztes Angebot</h2><p>CHF 640</p><button type="button" id="auswahl">Auswählen</button></article>
  <p id="detailtext" hidden>Umstieg in MCT, 14 Std. 40 Min.</p>
</main>
<script>
  let seq = 0
  let extra = 0
  const melden = (hoehe) => {
    seq += 1
    parent.postMessage({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe, seq }, '*')
  }
  const messen = () => {
    let max = 0
    for (const el of document.querySelectorAll('main, main *')) {
      const rect = el.getBoundingClientRect()
      max = Math.max(max, rect.bottom + (window.scrollY || 0))
    }
    return Math.max(80, Math.ceil(max + extra))
  }
  const senden = () => {
    ${modus === 'ohne-hoehe' ? 'return' : ''}
    melden(messen())
    requestAnimationFrame(() => melden(messen()))
  }
  document.getElementById('filtern').addEventListener('click', () => { extra = 0; document.getElementById('filter').style.minHeight = '80px'; senden() })
  document.getElementById('sortieren').addEventListener('click', () => { extra = 40; senden() })
  document.getElementById('details').addEventListener('click', () => { document.getElementById('detailtext').hidden = false; senden() })
  document.getElementById('mehr').addEventListener('click', () => {
    const artikel = document.createElement('article')
    artikel.dataset.synthAngebot = 'weiteres'
    artikel.innerHTML = '<h2>Weiteres Angebot</h2><p>CHF 700</p>'
    document.querySelector('main').append(artikel)
    senden()
  })
  ${modus === 'ohne-hoehe' ? '' : "window.addEventListener('resize', senden)"}
  ${modus === 'ohne-hoehe' ? '' : 'senden()'}
  ${modus === 'ungueltig' ? `
  parent.postMessage({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 12, seq: 90 }, '*')
  parent.postMessage({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 900.5, seq: 91 }, '*')
  parent.postMessage({ type: 'anderes', status: 'hoehe', hoehe: 1800, seq: 93 }, '*')
  ` : ''}
  setTimeout(() => {
    parent.postMessage({ type: 'jetnity-flight-widget', status: 'bereit' }, '*')
    ${modus === 'ohne-hoehe' ? '' : 'senden()'}
  }, 40)
</script>
</body></html>`
}

async function oeffnen(name: Motor, opt: { breite?: number; hoehe?: number; thema?: 'light' | 'dark'; modus?: Modus } = {}) {
  const context = await browser[name]!.newContext({
    viewport: { width: opt.breite ?? 1280, height: opt.hoehe ?? 800 },
    locale: 'de-CH',
    colorScheme: opt.thema ?? 'light',
    reducedMotion: 'reduce',
  })
  context.setDefaultTimeout(30_000)
  const fehler: string[] = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === server.origin) return route.continue()
    return route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body: anbieterDokument(opt.modus ?? 'bereit') })
      : route.abort()
  })
  await context.addInitScript(({ trip, thema, key }) => {
    if (window !== window.top) return
    ;(window as unknown as { __name?: (ziel: unknown) => unknown }).__name ||= ziel => ziel
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
    const consents = {
      SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true,
      ANALYTICS_STORAGE: true, AD_STORAGE: true, AD_USER_DATA: true,
      AD_PERSONALIZATION: true, PERSONALIZATION_STORAGE: true,
    }
    window.PrivacyBee = {
      getConsent: (category: string) => consents[category as keyof typeof consents],
      getAllConsents: () => consents,
      hasExplicitConsent: () => true,
    }
  }, { trip: kuenftigeReise(), thema: opt.thema ?? 'light', key: SPEICHER })
  const page = await context.newPage()
  page.on('pageerror', e => fehler.push(e.message))
  await prepareTestBanner(page, server.origin)
  await page.goto(`${testOrigin}/reisen/trip-white-mint?ansicht=organisieren&kategorie=fluege&test-rahmen=1`)
  await suchbereich(page).locator('.sl').waitFor()
  await page.evaluate(() => {
    ;(window as unknown as { __name?: (ziel: unknown) => unknown }).__name ||= ziel => ziel
    const consents = {
      SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true,
      ANALYTICS_STORAGE: true, AD_STORAGE: true, AD_USER_DATA: true,
      AD_PERSONALIZATION: true, PERSONALIZATION_STORAGE: true,
    }
    window.PrivacyBee = {
      getConsent: (category: string) => consents[category as keyof typeof consents],
      getAllConsents: () => consents,
      hasExplicitConsent: () => true,
    }
  })
  return { context, page, fehler }
}

async function ladenMarke(page: Page) {
  return page.evaluate(() => {
    const iframe = document.querySelector('[data-organisieren-suche="fluege"] iframe.flug-frame') as HTMLIFrameElement | null
    if (!iframe) return ''
    const marke = `vorher-${crypto.randomUUID()}`
    iframe.dataset.flugLadenMarke = marke
    return marke
  })
}

async function ladenBeginn(page: Page, vorher: string) {
  await page.waitForFunction((marke) => {
    const suche = document.querySelector('[data-organisieren-suche="fluege"]')
    if (!suche) return false
    if (suche.querySelector('[data-ladeflaeche]')) return true
    const iframe = suche.querySelector('iframe.flug-frame') as HTMLIFrameElement | null
    if (!iframe) return false
    return !marke || iframe.dataset.flugLadenMarke !== marke
  }, vorher)
}

async function suchen(page: Page) {
  assert.equal(await page.locator('iframe.flug-frame').count(), 0, 'kein Rahmen vor Suchen')
  const vorher = await ladenMarke(page)
  await suchbereich(page).locator('button.org-go').click()
  await ladenBeginn(page, vorher)
  const iframe = page.locator('iframe.flug-frame')
  await iframe.waitFor()
  const src = await iframe.getAttribute('src')
  assert.ok(src && src.startsWith(ANBIETER_RAHMEN), String(src))
  const frame = page.frames().find(f => f.url() === src) ?? await (await iframe.elementHandle())?.contentFrame()
  assert.ok(frame, 'aktueller Ergebnisrahmen fehlt')
  await frame.waitForLoadState('load')
  await frame.waitForURL(src)
  await page.frameLocator('iframe.flug-frame').getByRole('heading', { name: 'Synthetische Flugangebote' }).waitFor()
  await page.locator('iframe.flug-frame[data-flug-hoehe]').waitFor()
  await suchbereich(page).locator('[data-flug-phase]').waitFor({ state: 'hidden' })
  await suchbereich(page).getByText('Flugsuche wird geöffnet …').waitFor({ state: 'hidden' })
  assert.equal(await suchbereich(page).locator('[data-ladeflaeche]').count(), 0, 'Ladefläche ist weg')
  assert.equal(await suchbereich(page).locator('[data-flug-phase]').count(), 0, 'Ergebnisrahmen ist bereit')
  assert.equal(await suchbereich(page).getByText('Die Höhe der Flugangebote konnte nicht angepasst werden').count(), 0)
}

async function lage(page: Page) {
  return page.evaluate(() => {
    const iframe = document.querySelector('iframe.flug-frame') as HTMLIFrameElement | null
    return {
      iframeHoehe: iframe ? Math.round(iframe.getBoundingClientRect().height) : 0,
      gemeldet: iframe?.dataset.flugHoehe ?? '',
      seite: document.documentElement.scrollHeight,
      fenster: document.documentElement.clientHeight,
      scrollY: window.scrollY,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
}

async function innen(page: Page) {
  const frame = page.frames().find(f => f.url().startsWith(ANBIETER_RAHMEN))
  assert.ok(frame, 'Anbieterrahmen fehlt')
  return frame!.evaluate(() => ({
    inhalt: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
    fenster: window.innerHeight,
    scrollY: window.scrollY,
  }))
}

async function beleg(page: Page, name: string) {
  if (!EVIDENCE) return
  mkdirSync(EVIDENCE, { recursive: true })
  await page.screenshot({ path: join(EVIDENCE, `${name}.png`), fullPage: true })
}

describe('FLUG-INLINE-P2', { timeout: 600_000 }, () => {
  for (const name of MOTOREN) {
    test(`${name}: geladene Angebote folgen der Inhaltshöhe und die Seite scrollt einmal`, { timeout: 60_000 }, async () => {
      const { context, page, fehler } = await oeffnen(name, { breite: 1280, hoehe: 800 })
      try {
        const hinweis = suchbereich(page).locator('[data-externe-angebote]')
        assert.equal((await hinweis.innerText()).trim(), HINWEIS)
        assert.equal(await suchbereich(page).locator('.org-karte + [data-externe-angebote]').count(), 1)
        await suchen(page)
        const aussen = await lage(page)
        const inhalt = await innen(page)
        assert.ok(aussen.iframeHoehe >= inhalt.inhalt - 2, `iframe ${aussen.iframeHoehe} < Inhalt ${inhalt.inhalt}`)
        assert.equal(Number(aussen.gemeldet), aussen.iframeHoehe)
        assert.ok(inhalt.inhalt <= inhalt.fenster + 2, `innerer Scroll ${inhalt.inhalt} > ${inhalt.fenster}`)
        assert.ok(aussen.seite > aussen.fenster, 'Seite muss selbst scrollen')
        assert.ok(aussen.overflowX <= 0, `Überlauf ${aussen.overflowX}`)
        const vorher = aussen.scrollY
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        const nach = await lage(page)
        const innenNach = await innen(page)
        assert.ok(nach.scrollY > vorher, 'Seitenscroll bewegt das Dokument')
        assert.equal(innenNach.scrollY, 0, 'Ergebnisrahmen scrollt nicht selbst')
        const letztes = page.frameLocator('iframe.flug-frame').locator('[data-synth-angebot="letztes"]')
        await letztes.scrollIntoViewIfNeeded()
        assert.equal(await letztes.isVisible(), true)
        assert.equal(await page.frameLocator('iframe.flug-frame').getByRole('button', { name: 'Auswählen' }).isVisible(), true)
        await beleg(page, `${name}-1280-hoehe`)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Höhe folgt Filter, Sortierung, Details, weiteren Angeboten und Viewport`, { timeout: 60_000 }, async () => {
      const { context, page, fehler } = await oeffnen(name, { breite: 1280, hoehe: 800 })
      try {
        await suchen(page)
        const start = await lage(page)
        const rahmen = page.frameLocator('iframe.flug-frame')
        await rahmen.getByRole('button', { name: 'Direkt filtern' }).click()
        const filterFrist = Date.now() + 10_000
        let gefiltert = await lage(page)
        while (gefiltert.iframeHoehe >= start.iframeHoehe && Date.now() < filterFrist) {
          await page.waitForTimeout(100)
          gefiltert = await lage(page)
        }
        assert.ok(gefiltert.iframeHoehe < start.iframeHoehe, `Filterhöhe ${gefiltert.iframeHoehe} nicht unter ${start.iframeHoehe}`)
        await rahmen.getByRole('button', { name: 'Sortieren' }).click()
        await page.waitForFunction(vorher => {
          const iframe = document.querySelector('iframe.flug-frame') as HTMLIFrameElement | null
          return Boolean(iframe && Math.round(iframe.getBoundingClientRect().height) > vorher)
        }, gefiltert.iframeHoehe)
        await rahmen.getByRole('button', { name: 'Flugdetails' }).click()
        await rahmen.getByText('Umstieg in MCT').waitFor()
        await rahmen.getByRole('button', { name: 'Weitere Angebote' }).click()
        await rahmen.locator('[data-synth-angebot="weiteres"]').waitFor()
        const frist = Date.now() + 10_000
        let erweitert = await lage(page)
        let inhalt = await innen(page)
        while (erweitert.iframeHoehe < inhalt.inhalt - 2 && Date.now() < frist) {
          await page.waitForTimeout(100)
          erweitert = await lage(page)
          inhalt = await innen(page)
        }
        assert.ok(erweitert.iframeHoehe >= inhalt.inhalt - 2, `Höhe nach weiteren Angeboten ${erweitert.iframeHoehe} < ${inhalt.inhalt}`)
        await page.setViewportSize({ width: 390, height: 844 })
        const mobilFrist = Date.now() + 10_000
        let mobil = await lage(page)
        let mobilInnen = await innen(page)
        while (mobil.iframeHoehe < mobilInnen.inhalt - 2 && Date.now() < mobilFrist) {
          await page.waitForTimeout(100)
          mobil = await lage(page)
          mobilInnen = await innen(page)
        }
        assert.ok(mobil.iframeHoehe >= mobilInnen.inhalt - 2, `Höhe nach Viewportwechsel ${mobil.iframeHoehe} < ${mobilInnen.inhalt}`)
        assert.ok(mobil.overflowX <= 0, `Überlauf mobil ${mobil.overflowX}`)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: ungültige Höhen bleiben wirkungslos und fehlende Höhe ist kein stiller Erfolg`, { timeout: 60_000 }, async () => {
      const ungueltig = await oeffnen(name, { modus: 'ungueltig' })
      try {
        await suchen(ungueltig.page)
        const stand = await lage(ungueltig.page)
        const inhalt = await innen(ungueltig.page)
        assert.ok(stand.iframeHoehe >= inhalt.inhalt - 2, 'gültige Höhe bleibt massgeblich')
        assert.ok(stand.iframeHoehe < 5000, 'unplausible Höhe wurde übernommen')
        assert.deepEqual(ungueltig.fehler, [])
      } finally { await ungueltig.context.close() }

      const ueberlauf = await oeffnen(name, { modus: 'bereit' })
      try {
        await suchen(ueberlauf.page)
        const vorher = await lage(ueberlauf.page)
        const rahmen = ueberlauf.page.frames().find(f => f.url().startsWith(ANBIETER_RAHMEN))
        assert.ok(rahmen, 'Anbieterrahmen fehlt')
        await rahmen!.evaluate(() => {
          parent.postMessage({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 20001, seq: 1 }, '*')
        })
        await ueberlauf.page.waitForTimeout(250)
        const nachAlt = await lage(ueberlauf.page)
        assert.equal(await ueberlauf.page.locator('iframe.flug-frame').count(), 1, 'veralteter Überlauf lässt den geladenen Rahmen stehen')
        assert.equal(nachAlt.gemeldet, vorher.gemeldet)
        assert.equal(nachAlt.iframeHoehe, vorher.iframeHoehe)
        assert.equal(await suchbereich(ueberlauf.page).getByText('Die Höhe der Flugangebote konnte nicht angepasst werden').count(), 0)
        await rahmen!.evaluate(() => {
          parent.postMessage({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 20001, seq: 9999 }, '*')
        })
        await suchbereich(ueberlauf.page).getByText('Die Höhe der Flugangebote konnte nicht angepasst werden').waitFor()
        assert.equal(await ueberlauf.page.locator('iframe.flug-frame').count(), 0, 'Überlauf entfernt den abgeschnittenen Rahmen')
        assert.deepEqual(ueberlauf.fehler, [])
      } finally { await ueberlauf.context.close() }

      const ohne = await oeffnen(name, { modus: 'ohne-hoehe' })
      try {
        const vorher = await ladenMarke(ohne.page)
        await suchbereich(ohne.page).locator('button.org-go').click()
        await ladenBeginn(ohne.page, vorher)
        await ohne.page.locator('iframe.flug-frame').waitFor()
        await suchbereich(ohne.page).getByText('Die Höhe der Flugangebote konnte nicht angepasst werden').waitFor({ timeout: 15_000 })
        assert.equal(await ohne.page.locator('iframe.flug-frame').count(), 0, 'Resize-Ausfall entfernt den abgeschnittenen Rahmen')
        assert.equal(await suchbereich(ohne.page).getByText('Flugsuche wird geöffnet …').count(), 0)
        assert.equal(await suchbereich(ohne.page).getByRole('button', { name: 'Flugangebote erneut laden' }).isVisible(), true)
        assert.deepEqual(ohne.fehler, [])
      } finally { await ohne.context.close() }
    })

    if (VISUELL) {
      test(`${name}: Ergebnisfluss Desktop, Tablet, Mobil, hell und dunkel`, { timeout: 180_000 }, async () => {
        for (const [breite, hoehe] of FENSTER) for (const thema of ['light', 'dark'] as const) {
          const { context, page, fehler } = await oeffnen(name, { breite, hoehe, thema })
          try {
            await suchen(page)
            const aussen = await lage(page)
            const inhalt = await innen(page)
            assert.ok(aussen.iframeHoehe >= inhalt.inhalt - 2, `${breite}-${thema}: iframe zu niedrig`)
            assert.ok(inhalt.inhalt <= inhalt.fenster + 2, `${breite}-${thema}: innerer Scroll`)
            assert.ok(aussen.overflowX <= 0, `${breite}-${thema}: Überlauf`)
            await beleg(page, `${name}-${breite}-${thema}-p2`)
            assert.deepEqual(fehler, [])
          } finally { await context.close() }
        }
      })
    }
  }
})
