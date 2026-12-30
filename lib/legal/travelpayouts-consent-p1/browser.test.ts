import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

import type { Browser, Page } from 'playwright'

import { prepareTestBanner, testOrigin } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { kontoAttrappe, kuenftigeReise, MOTOREN, motorStarten, SPEICHER, werkbankServer, type Motor } from '@/lib/trips/organisieren/browser-werkbank'
import { ANBIETER_RAHMEN, bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

/**
 * TRAVELPAYOUTS-CONSENT-P1: Einwilligung und Widerruf am Flugrahmen.
 * Anbieterrahmen werden abgefangen. Positive Fälle nur mit isoliertem CMP-Testmock.
 * CI startet Chromium; Playwright-WebKit über ORGANISIEREN_WEBKIT=1.
 */
const EVIDENCE = process.env.TRAVELPAYOUTS_CONSENT_EVIDENCE_DIR
const FENSTER = [
  [1440, 900], [1280, 800], [768, 1024], [390, 844], [375, 812],
] as const

const browser: Partial<Record<Motor, Browser>> = {}
let server: Awaited<ReturnType<typeof werkbankServer>>

before(async () => {
  const [css, ohneRahmen, vergleich, gesperrt] = await Promise.all([
    projektCss(),
    bundeln(false, undefined, [kontoAttrappe]),
    bundeln(true, undefined, [kontoAttrappe], true),
    bundeln(true, undefined, [kontoAttrappe], false),
  ])
  server = await werkbankServer(url => {
    if (url.searchParams.get('test-release') === '0') return dokument(css, gesperrt)
    return dokument(css, url.searchParams.get('test-rahmen') === '1' ? vergleich : ohneRahmen)
  })
  for (const name of MOTOREN) browser[name] = await motorStarten(name)
}, { timeout: 180_000 })
after(async () => {
  for (const b of Object.values(browser)) await b?.close()
  await server?.schliessen()
})

const suchbereich = (page: Page) => page.locator('[data-organisieren-suche="fluege"]')

function anbieterDokument() {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Synthetische Flugangebote</title>
<style>body{margin:0;padding:16px;font:16px/1.4 sans-serif}</style></head><body>
  <h1>Synthetische Flugangebote</h1>
  <p>Synthetisches Angebot · CHF 420</p>
  <script>
    let seq = 0
    const melden = () => {
      seq += 1
      parent.postMessage({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 420, seq }, '*')
    }
    melden()
    setTimeout(() => {
      parent.postMessage({ type: 'jetnity-flight-widget', status: 'bereit' }, '*')
      melden()
    }, 40)
  </script>
</body></html>`
}

type CmpStand = 'missing' | 'deny' | 'allow' | 'malformed'

async function oeffnen(name: Motor, opt: { breite?: number; hoehe?: number; thema?: 'light' | 'dark'; cmp?: CmpStand; suche?: string; release?: '0' } = {}) {
  const context = await browser[name]!.newContext({
    viewport: { width: opt.breite ?? 1280, height: opt.hoehe ?? 800 },
    locale: 'de-CH',
    colorScheme: opt.thema ?? 'light',
    reducedMotion: 'reduce',
  })
  const abgefangen: URL[] = []
  const fehler: string[] = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === server.origin) return route.continue()
    abgefangen.push(url)
    return route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body: anbieterDokument() })
      : route.abort()
  })
  await context.addInitScript(({ trip, thema, key, cmp }) => {
    if (window !== window.top) return
    ;(window as unknown as { __name?: (ziel: unknown) => unknown }).__name ||= ziel => ziel
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
    localStorage.setItem('jetnity:travelpayouts-consent', '1')
    sessionStorage.setItem('jetnity:flugsuche-cmp-observed', '1')
    if (cmp === 'missing') return
    if (cmp === 'malformed') {
      window.PrivacyBee = {}
      return
    }
    const erlaubt = cmp === 'allow'
    const consents = {
      SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true,
      ANALYTICS_STORAGE: erlaubt, AD_STORAGE: erlaubt, AD_USER_DATA: erlaubt,
      AD_PERSONALIZATION: erlaubt, PERSONALIZATION_STORAGE: erlaubt,
    }
    window.PrivacyBee = {
      getConsent: (category: string) => consents[category as keyof typeof consents],
      getAllConsents: () => consents,
      hasExplicitConsent: () => true,
    }
  }, { trip: kuenftigeReise(), thema: opt.thema ?? 'light', key: SPEICHER, cmp: opt.cmp ?? 'missing' })
  context.setDefaultTimeout(30_000)
  const page = await context.newPage()
  page.on('pageerror', e => fehler.push(e.message))
  const extra = opt.suche ?? 'consent=1&cmp=allow'
  const release = opt.release === '0' ? '&test-release=0' : ''
  await prepareTestBanner(page, server.origin)
  await page.goto(`${testOrigin}/reisen/trip-white-mint?ansicht=organisieren&kategorie=fluege&test-rahmen=1${release}&${extra}`)
  await suchbereich(page).locator('.sl').waitFor()
  if ((opt.cmp ?? 'missing') !== 'missing') await cmpSetzen(page, opt.cmp ?? 'missing')
  return { context, page, abgefangen, fehler }
}

async function cmpSetzen(page: Page, stand: CmpStand) {
  await page.evaluate(cmp => {
    ;(window as unknown as { __name?: (ziel: unknown) => unknown }).__name ||= ziel => ziel
    if (cmp === 'missing') {
      delete window.PrivacyBee
      return
    }
    if (cmp === 'malformed') {
      window.PrivacyBee = {}
      return
    }
    const erlaubt = cmp === 'allow'
    const consents = {
      SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true,
      ANALYTICS_STORAGE: erlaubt, AD_STORAGE: erlaubt, AD_USER_DATA: erlaubt,
      AD_PERSONALIZATION: erlaubt, PERSONALIZATION_STORAGE: erlaubt,
    }
    window.PrivacyBee = {
      getConsent: (category: string) => consents[category as keyof typeof consents],
      getAllConsents: () => consents,
      hasExplicitConsent: () => true,
    }
  }, stand)
}

async function suchen(page: Page) {
  await suchbereich(page).locator('button.org-go').click()
}

async function gesperrt(page: Page, einstellungen = false) {
  const suche = suchbereich(page)
  await suche.getByRole('status').filter({ hasText: 'gültige Einwilligung' }).waitFor()
  assert.equal(await suche.locator('iframe.flug-frame').count(), 0)
  const links = page.getByRole('link', { name: 'Datenschutzeinstellungen öffnen', exact: true })
  if (einstellungen) {
    const offiziell = suche.locator('a.privacybee-display-preferences[data-cmp-preferences="surface"]').and(links)
    await offiziell.waitFor({ state: 'visible' })
    assert.equal(await links.count(), 1)
    assert.equal(await offiziell.getAttribute('href'), '#')
  } else {
    assert.equal(await links.count(), 0, 'keine vorgetäuschte Widerrufsoberfläche')
  }
  assert.equal(await page.locator('[data-cmp-preferences], .privacybee-display-preferences').count(), Number(einstellungen))
}

async function bereit(page: Page) {
  const iframe = suchbereich(page).locator('iframe.flug-frame')
  await iframe.waitFor()
  await suchbereich(page).locator('iframe.flug-frame[data-flug-hoehe]').waitFor()
  await suchbereich(page).locator('[data-flug-phase]').waitFor({ state: 'hidden' })
}

async function beleg(page: Page, name: string) {
  if (!EVIDENCE) return
  mkdirSync(EVIDENCE, { recursive: true })
  await page.screenshot({ path: join(EVIDENCE, `${name}.png`), fullPage: true })
}

describe('TRAVELPAYOUTS-CONSENT-P1 Browser', { timeout: 600_000 }, () => {
  for (const name of MOTOREN) {
    test(`${name}: C01/C02/C05 ohne CMP keine Anbieteranfrage, Query und Storage öffnen nicht`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { cmp: 'missing' })
      try {
        const vorher = await suchbereich(page).locator('input').first().inputValue().catch(() => '')
        await suchen(page)
        await gesperrt(page)
        assert.deepEqual(abgefangen.map(String), [])
        assert.equal(await suchbereich(page).locator('button.org-go').isVisible(), true)
        if (vorher) assert.equal(await suchbereich(page).locator('input').first().inputValue(), vorher)
        await beleg(page, `${name}-c01-ohne-cmp`)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: C03 fehlerhafte CMP-API sperrt`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { cmp: 'malformed' })
      try {
        await suchen(page)
        await gesperrt(page)
        assert.deepEqual(abgefangen.map(String), [])
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: R106 zurückgenommene Flugfreigabe bleibt bei gültiger CMP geschlossen`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { cmp: 'allow', release: '0' })
      try {
        await suchen(page)
        await gesperrt(page, true)
        assert.equal(await page.locator('iframe.flug-frame').count(), 0)
        assert.deepEqual(abgefangen.map(String), [])
        await beleg(page, `${name}-r106-release-geschlossen`)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: C06/C07 Mock-Einwilligung lädt erst nach bewusster Suche, kein automatisches Nachladen`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { cmp: 'missing' })
      try {
        await suchen(page)
        await gesperrt(page)
        assert.deepEqual(abgefangen.map(String), [])
        await cmpSetzen(page, 'allow')
        await page.evaluate(() => document.dispatchEvent(new Event('privacybee:consent-changed')))
        await page.waitForTimeout(300)
        assert.equal(await page.locator('iframe.flug-frame').count(), 0, 'Einwilligung allein lädt nicht nach')
        assert.deepEqual(abgefangen.map(String), [])
        await suchen(page)
        await bereit(page)
        assert.ok(abgefangen.every(url => url.origin === ANBIETER_RAHMEN), String(abgefangen))
        assert.ok(abgefangen.length > 0)
        await beleg(page, `${name}-c06-mock-einwilligung`)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: C08/C09/C10 Widerruf entfernt den Rahmen, späte Meldungen und Auto-Öffnung bleiben aus`, async () => {
      const { context, page, fehler } = await oeffnen(name, { cmp: 'allow' })
      try {
        const suche = suchbereich(page)
        const feld = suche.locator('input').first()
        const wert = await feld.inputValue()
        await suchen(page)
        await bereit(page)
        await cmpSetzen(page, 'deny')
        await page.evaluate(() => document.dispatchEvent(new Event('privacybee:consent-changed')))
        await gesperrt(page, true)
        await page.evaluate(() => {
          window.postMessage({ type: 'jetnity-flight-widget', status: 'bereit' }, '*')
          window.postMessage({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe: 1800, seq: 99 }, '*')
        })
        await page.waitForTimeout(200)
        assert.equal(await page.locator('iframe.flug-frame').count(), 0)
        await cmpSetzen(page, 'allow')
        await page.evaluate(() => document.dispatchEvent(new Event('privacybee:consent-changed')))
        await page.waitForTimeout(300)
        assert.equal(await page.locator('iframe.flug-frame').count(), 0, 'nach Widerruf keine automatische Wiederöffnung')
        assert.equal(await feld.inputValue(), wert)
        assert.equal(await suche.locator('button.org-go').isVisible(), true)
        await beleg(page, `${name}-c08-widerruf`)
        await suche.getByRole('button', { name: 'Flugangebote erneut laden' }).click()
        await bereit(page)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: C12 Native Eingabe bleibt ohne Anbieterrahmen`, async () => {
      const context = await browser[name]!.newContext({
        viewport: { width: 1280, height: 800 },
        locale: 'de-CH',
        colorScheme: 'light',
        reducedMotion: 'reduce',
      })
      const abgefangen: URL[] = []
      await context.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin === server.origin) return route.continue()
        abgefangen.push(url)
        return route.abort()
      })
      await context.addInitScript(({ trip, key }) => {
        if (window !== window.top) return
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
      }, { trip: kuenftigeReise(), key: SPEICHER })
      const page = await context.newPage()
      try {
        await page.goto(`${server.origin}/reisen/trip-white-mint?ansicht=organisieren&kategorie=fluege&test-rahmen=0`)
        await suchbereich(page).locator('.sl').waitFor()
        assert.equal(await suchbereich(page).getByRole('button', { name: 'Suchen', exact: true }).isVisible(), true)
        assert.equal(await suchbereich(page).locator('form[action], input[name="url"], a[target="_blank"][rel~="sponsored"]').count(), 0)
        assert.equal(await page.locator('iframe.flug-frame').count(), 0)
        assert.deepEqual(abgefangen.map(String), [])
      } finally { await context.close() }
    })

    test(`${name}: C13 Sperre und Widerruf in Pflichtbreiten, Hell/Dunkel`, async () => {
      for (const [breite, hoehe] of FENSTER) for (const thema of ['light', 'dark'] as const) {
        const gesperrtLauf = await oeffnen(name, { cmp: 'missing', breite, hoehe, thema })
        try {
          await suchen(gesperrtLauf.page)
          await gesperrt(gesperrtLauf.page)
          assert.deepEqual(gesperrtLauf.abgefangen.map(String), [])
          await beleg(gesperrtLauf.page, `${name}-${breite}-${thema}-gesperrt`)
          assert.deepEqual(gesperrtLauf.fehler, [])
        } finally { await gesperrtLauf.context.close() }

        const erlaubtLauf = await oeffnen(name, { cmp: 'allow', breite, hoehe, thema })
        try {
          await suchen(erlaubtLauf.page)
          await bereit(erlaubtLauf.page)
          await cmpSetzen(erlaubtLauf.page, 'deny')
          await erlaubtLauf.page.evaluate(() => document.dispatchEvent(new Event('privacybee:consent-changed')))
          await gesperrt(erlaubtLauf.page, true)
          await beleg(erlaubtLauf.page, `${name}-${breite}-${thema}-widerruf`)
          assert.deepEqual(erlaubtLauf.fehler, [])
        } finally { await erlaubtLauf.context.close() }
      }
    })
  }
})
