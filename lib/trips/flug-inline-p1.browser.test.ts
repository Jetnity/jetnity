import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

import type { Browser, FrameLocator, Locator, Page } from 'playwright'

import { prepareTestBanner, testOrigin } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { ORGANISIEREN_HINWEIS } from '@/components/trips/LeistungsStatus'
import { kontoAttrappe, kuenftigeReise, MOTOREN, motorStarten, SPEICHER, werkbankServer, type Motor } from '@/lib/trips/organisieren/browser-werkbank'
import { ANBIETER_RAHMEN, bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

/**
 * FLUG-INLINE-P1 und ORGANISIEREN-HINWEISE-5: Flugangebote im Seitenfluss, ein kompakter Hinweis
 * bei der Suchüberschrift. Anbieterrahmen werden abgefangen; keine echte Anbieterabfrage.
 * Der simulierte Rahmen meldet `bereit` und die Inhaltshöhe und zeigt synthetische, bedienbare Angebote.
 * CI startet nur Chromium; Playwright-WebKit bleibt über ORGANISIEREN_WEBKIT=1 lokal.
 */
const REITER = [
  ['fluege', 'Flüge'], ['unterkunft', 'Unterkunft'], ['aktivitaeten', 'Aktivitäten'], ['mietwagen', 'Mietwagen'], ['verbindungen', 'Verbindungen'],
] as const
type Kategorie = (typeof REITER)[number][0]
type RahmenModus = 'bereit' | 'fehler' | 'langsam'
const HINWEIS = ORGANISIEREN_HINWEIS
const VISUELL = process.env.FLUG_INLINE_P1_VISUAL === '1'
const EVIDENCE = process.env.FLUG_INLINE_EVIDENCE_DIR
const FENSTER = [
  [1440, 900], [1280, 800], [768, 1024], [390, 844], [375, 812],
] as const

const browser: Partial<Record<Motor, Browser>> = {}
let server: Awaited<ReturnType<typeof werkbankServer>>

before(async () => {
  const [css, ohneRahmen, vergleich] = await Promise.all([
    projektCss(), bundeln(false, undefined, [kontoAttrappe]), bundeln(true, undefined, [kontoAttrappe], true),
  ])
  server = await werkbankServer(url => dokument(css, url.searchParams.get('test-rahmen') === '1' ? vergleich : ohneRahmen))
  for (const name of MOTOREN) browser[name] = await motorStarten(name)
}, { timeout: 120_000 })
after(async () => {
  for (const b of Object.values(browser)) await b?.close()
  await server?.schliessen()
})

const suchbereich = (page: Page, key: Kategorie) => page.locator(`[data-organisieren-suche="${key}"]`)
const rahmenInhalt = (page: Page): FrameLocator => page.frameLocator('iframe.flug-frame')

function kabineAusSuche(flightSearch: string | null) {
  const code = /([wcf]?)(\d+)$/.exec(flightSearch ?? '')?.[1] ?? ''
  return code === 'w' ? 'Premium Economy' : code === 'c' ? 'Business' : code === 'f' ? 'First Class' : 'Economy'
}

function anbieterDokument(url: URL, modus: RahmenModus) {
  const flightSearch = url.searchParams.get('flightSearch')
  const klasse = kabineAusSuche(flightSearch)
  const status = modus === 'fehler' ? 'fehler' : 'bereit'
  const delay = modus === 'langsam' ? 26_000 : 40
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Synthetische Flugangebote</title>
<style>
  body{margin:0;padding:16px;font:16px/1.4 sans-serif;background:#f7f4ee;color:#17332c}
  article{border:1px solid #d5ddd8;border-radius:12px;padding:12px;margin:12px 0;background:#fff}
  button{min-height:44px;padding:0 16px;font:inherit}
</style></head><body>
  <h1>Synthetische Flugangebote</h1>
  <p data-synth-suche="${flightSearch ?? ''}">Suche ${flightSearch ?? ''}</p>
  <p data-synth-kabine="${klasse}">Klasse: ${klasse}</p>
  <article data-synth-angebot="zrH-bkk">
    <h2>ZRH → BKK</h2>
    <p>Synthetisches Angebot · CHF 420</p>
    <button type="button" id="angebot">Angebot öffnen</button>
    <p id="angebot-stand" hidden>Angebot gewählt</p>
  </article>
  <script>
    let seq = 0
    const melden = () => {
      seq += 1
      let max = 0
      for (const el of document.querySelectorAll('body, body *')) {
        const rect = el.getBoundingClientRect()
        max = Math.max(max, rect.bottom + (window.scrollY || 0))
      }
      const hoehe = Math.max(80, Math.ceil(max))
      parent.postMessage({ type: 'jetnity-flight-widget', status: 'hoehe', hoehe, seq }, '*')
    }
    document.getElementById('angebot').addEventListener('click', () => {
      document.getElementById('angebot-stand').hidden = false
      document.body.dataset.geoeffnet = '1'
      melden()
    })
    melden()
    setTimeout(() => {
      parent.postMessage({ type: 'jetnity-flight-widget', status: ${JSON.stringify(status)} }, '*')
      melden()
    }, ${delay})
  </script>
</body></html>`
}

async function oeffnen(name: Motor, opt: { breite?: number; hoehe?: number; thema?: 'light' | 'dark'; rahmen?: boolean; cmp?: 'deny' | 'allow' | 'missing'; modus?: RahmenModus } = {}) {
  const context = await browser[name]!.newContext({
    viewport: { width: opt.breite ?? 1280, height: opt.hoehe ?? 800 },
    locale: 'de-CH',
    colorScheme: opt.thema ?? 'light',
    reducedMotion: 'reduce',
  })
  const steuerung = { modus: opt.modus ?? 'bereit' as RahmenModus }
  const abgefangen: URL[] = [], fehler: string[] = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === server.origin) return route.continue()
    abgefangen.push(url)
    return route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body: anbieterDokument(url, steuerung.modus) })
      : route.abort()
  })
  await context.addInitScript(({ trip, thema, key, cmp }) => {
    if (window !== window.top) return
    ;(window as unknown as { __name?: (ziel: unknown) => unknown }).__name ||= ziel => ziel
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
    if (cmp === 'missing') return
    const erlaubt = cmp !== 'deny'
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
  }, { trip: kuenftigeReise(), thema: opt.thema ?? 'light', key: SPEICHER, cmp: opt.cmp ?? 'allow' })
  context.setDefaultTimeout(30_000)
  const page = await context.newPage()
  page.on('pageerror', e => fehler.push(e.message))
  await prepareTestBanner(page, server.origin)
  await page.goto(`${testOrigin}/reisen/trip-white-mint?ansicht=organisieren&kategorie=fluege&test-rahmen=${opt.rahmen === false ? 0 : 1}`)
  await suchbereich(page, 'fluege').locator('.sl').waitFor()
  if (opt.cmp !== 'missing') await cmpSetzen(page, opt.cmp !== 'deny')
  return { context, page, abgefangen, fehler, steuerung }
}

async function cmpSetzen(page: Page, optional: boolean) {
  await page.evaluate(erlaubt => {
    ;(window as unknown as { __name?: (ziel: unknown) => unknown }).__name ||= ziel => ziel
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
  }, optional)
}

async function reiter(page: Page, key: Kategorie) {
  await klickImHauptdokument(page.getByRole('tab', { name: REITER.find(([k]) => k === key)![1], exact: true }))
  await suchbereich(page, key).locator('.sl').waitFor()
  if (key === 'verbindungen') await suchbereich(page, key).locator('.ov-search fieldset:not(:disabled)').waitFor()
}

async function ruhig(page: Page) {
  await page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}

// Nach dem Zurückscrollen kann Chromium den ersten Klick noch an der alten
// Position des Flugrahmens zustellen. Erst zeichnen lassen, dann einmal klicken.
async function klickImHauptdokument(ziel: Locator) {
  await ziel.scrollIntoViewIfNeeded()
  await ruhig(ziel.page())
  await ziel.click()
}

async function beleg(page: Page, name: string, voll = true) {
  if (!EVIDENCE) return
  mkdirSync(EVIDENCE, { recursive: true })
  await ruhig(page)
  await page.screenshot({ path: join(EVIDENCE, `${name}.png`), fullPage: voll })
}

function kabinenCode(klasse: string) {
  return klasse === 'Premium Economy' ? 'w' : klasse === 'Business' ? 'c' : klasse === 'First Class' ? 'f' : ''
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

/** Overlay dieses Laufs oder bereits ersetzter Rahmen. Ein fertiger Schnelllauf darf die Warte nicht verpassen. */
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

async function ladenAusloesen(page: Page, aktion: () => Promise<unknown>) {
  const vorher = await ladenMarke(page)
  await aktion()
  await ladenBeginn(page, vorher)
}

async function rahmenBereit(page: Page, klasse?: string) {
  const suche = suchbereich(page, 'fluege')
  const iframe = suche.locator('iframe.flug-frame')
  await iframe.waitFor()
  if (klasse) {
    const code = kabinenCode(klasse)
    await page.waitForFunction(({ erwartet, origin }) => {
      const el = document.querySelector('[data-organisieren-suche="fluege"] iframe.flug-frame') as HTMLIFrameElement | null
      if (!el) return false
      try {
        const url = new URL(el.src)
        if (url.origin !== origin) return false
        const treffer = /([wcf]?)(\d+)$/.exec(url.searchParams.get('flightSearch') ?? '')
        return Boolean(treffer && (treffer[1] ?? '') === erwartet)
      } catch {
        return false
      }
    }, { erwartet: code, origin: ANBIETER_RAHMEN })
  }
  const src = await iframe.getAttribute('src')
  assert.ok(src && src.startsWith(ANBIETER_RAHMEN), String(src))
  const frame = page.frames().find(f => f.url() === src) ?? await (await iframe.elementHandle())?.contentFrame()
  assert.ok(frame, 'aktueller Ergebnisrahmen fehlt')
  await frame.waitForLoadState('load')
  await frame.waitForURL(src)
}

async function bereitWarten(page: Page, klasse?: string) {
  const suche = suchbereich(page, 'fluege')
  await rahmenBereit(page, klasse)
  await rahmenInhalt(page).getByRole('heading', { name: 'Synthetische Flugangebote' }).waitFor()
  if (klasse) assert.equal(await rahmenInhalt(page).locator('[data-synth-kabine]').innerText(), `Klasse: ${klasse}`)
  await suche.locator('iframe.flug-frame[data-flug-hoehe]').waitFor()
  await suche.locator('[data-flug-phase]').waitFor({ state: 'hidden' })
  await suche.getByText('Flugsuche wird geöffnet …').waitFor({ state: 'hidden' })
  assert.equal(await suche.getByText('Flugsuche wird geöffnet …').count(), 0, 'Ladeplatzhalter ist weg')
  assert.equal(await suche.locator('[data-ladeflaeche]').count(), 0, 'Ladefläche ist weg')
  assert.equal(await suche.locator('[data-flug-phase]').count(), 0, 'Ergebnisrahmen ist bereit')
  assert.equal(await suche.getByText('Die Höhe der Flugangebote konnte nicht angepasst werden').count(), 0, 'Höhe wurde angepasst')
  const src = await suche.locator('iframe.flug-frame').getAttribute('src')
  assert.ok(src && page.frames().some(f => f.url() === src), 'Interaktion gilt dem aktuellen Rahmen')
}

async function angebotBedienen(page: Page, klasse?: string) {
  await bereitWarten(page, klasse)
  const rahmen = rahmenInhalt(page)
  const knopf = rahmen.getByRole('button', { name: 'Angebot öffnen' })
  await knopf.waitFor({ state: 'visible' })
  await knopf.click()
  await rahmen.locator('#angebot-stand').waitFor({ state: 'visible' })
}

async function hinweisPruefen(page: Page, key: Kategorie, kontext: string) {
  const suche = suchbereich(page, key)
  const karte = suche.locator('.org-karte')
  const hinweis = suche.locator('[data-externe-angebote]')
  assert.equal(await hinweis.count(), 1, `${kontext}: genau ein allgemeiner Hinweis`)
  assert.equal((await hinweis.innerText()).trim(), HINWEIS, `${kontext}: Wortlaut`)
  assert.equal(await karte.locator('[data-externe-angebote]').count(), 0, `${kontext}: Hinweis nicht in der Karte`)
  assert.doesNotMatch(await karte.innerText(), /Partnerangebote|Provision erhalten|Preise und Verfügbarkeit|Buchung erst mit Anbieterbestätigung/)
  const stil = await hinweis.evaluate(el => {
    const s = getComputedStyle(el)
    return { border: s.borderTopWidth, bg: s.backgroundColor, vorher: el.previousElementSibling?.tagName ?? '' }
  })
  assert.equal(stil.border, '0px', `${kontext}: kein Rahmen`)
  assert.equal(stil.vorher, 'H2', `${kontext}: Hinweis steht bei der Suchüberschrift`)
  const lage = await suche.evaluate(root => {
    const hinweisEl = root.querySelector('[data-externe-angebote]')
    const titel = root.querySelector('h2')
    const karteEl = root.querySelector('.org-karte')
    if (!hinweisEl || !titel || !karteEl) return { beiTitel: false, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
    return {
      beiTitel: hinweisEl.getBoundingClientRect().top >= titel.getBoundingClientRect().bottom - 1
        && hinweisEl.getBoundingClientRect().bottom <= karteEl.getBoundingClientRect().top + 1,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  assert.equal(lage.beiTitel, true, `${kontext}: Hinweis bei der Suchüberschrift`)
  assert.ok(lage.overflow <= 0, `${kontext}: horizontaler Überlauf ${lage.overflow}px`)
}

async function ergebnissePruefen(page: Page, kontext: string) {
  const suche = suchbereich(page, 'fluege')
  const region = suche.getByRole('region', { name: 'Deine Flugangebote' })
  await region.waitFor()
  assert.equal(await page.locator('dialog.flug-results, dialog[open]').count(), 0, `${kontext}: kein Ergebnisdialog`)
  assert.equal(await page.getByRole('button', { name: /vergrössern|Verkleinern|Flugangebote vergrössern/i }).count(), 0, `${kontext}: kein Vollbildknopf`)
  assert.equal(await suche.locator('iframe.flug-frame').count(), 1, `${kontext}: genau ein Ergebnisrahmen`)
  assert.equal(await page.evaluate(() => document.body.style.overflow), '', `${kontext}: kein Scroll-Lock`)
  const layout = await region.evaluate(el => {
    const s = getComputedStyle(el)
    const rahmen = el.getBoundingClientRect()
    const karte = el.closest('[data-organisieren-suche]')!.querySelector('.org-karte')!.getBoundingClientRect()
    return {
      position: s.position,
      border: s.borderTopWidth,
      radius: s.borderTopLeftRadius,
      bg: s.backgroundColor,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      unterKarte: rahmen.top >= karte.bottom - 1,
      breite: Math.round(rahmen.width),
      inhalt: Math.round(el.parentElement!.getBoundingClientRect().width),
    }
  })
  assert.equal(layout.position, 'static', `${kontext}: Ergebnisse im Seitenfluss`)
  assert.equal(layout.border, '0px', `${kontext}: kein Aussenrahmen`)
  assert.equal(layout.radius, '0px', `${kontext}: keine runden Ecken`)
  assert.ok(layout.unterKarte, `${kontext}: Ergebnisse unter der Suche`)
  assert.ok(layout.overflow <= 0, `${kontext}: Überlauf ${layout.overflow}px`)
  assert.ok(Math.abs(layout.breite - layout.inhalt) <= 1, `${kontext}: Ergebnisbreite ${layout.breite} vs ${layout.inhalt}`)
  assert.equal(await region.getByRole('button', { name: 'Flugangebote erneut laden' }).isVisible(), true)
  assert.match(await region.innerText(), /Erneut laden/)
}

async function ergebnisSichtbar(page: Page, kontext: string) {
  const lage = await page.evaluate(() => {
    const region = document.querySelector('[data-flug-ergebnisse]')
    const summary = region?.querySelector('p')
    if (!region || !summary) return { ok: false, grund: 'Ergebnis fehlt' }
    summary.scrollIntoView({ block: 'center', behavior: 'instant' })
    const r = summary.getBoundingClientRect()
    const x = r.left + Math.min(24, r.width / 2)
    const y = r.top + r.height / 2
    const oben = document.elementFromPoint(x, y)
    const kopf = [...document.querySelectorAll('header, nav, [data-shell-nav]')].filter(el => {
      const s = getComputedStyle(el)
      return s.position === 'sticky' || s.position === 'fixed'
    }).map(el => el.getBoundingClientRect())
    const verdeckt = kopf.some(k => y >= k.top && y <= k.bottom && x >= k.left && x <= k.right)
    return {
      ok: Boolean(oben && (summary.contains(oben) || oben.contains(summary) || region.contains(oben))) && !verdeckt && r.top >= 0 && r.bottom <= innerHeight,
      grund: `${Math.round(r.top)}-${Math.round(r.bottom)} / ${innerHeight} ${oben?.tagName ?? 'nichts'}`,
    }
  })
  assert.equal(lage.ok, true, `${kontext}: Ergebnisbereich sichtbar ${lage.grund}`)
}

describe('FLUG-INLINE-P1 und ORGANISIEREN-HINWEISE-5', { timeout: 600_000 }, () => {
  for (const name of MOTOREN) {
    test(`${name}: fünf Reiter zeigen denselben kompakten Hinweis vor der Suche, ohne Anbieterabruf`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { rahmen: true })
      try {
        for (const [key] of REITER) {
          await reiter(page, key)
          await hinweisPruefen(page, key, `${name}-${key}-vor-suche`)
        }
        await reiter(page, 'fluege')
        assert.equal(await page.locator('iframe.flug-frame').count(), 0, 'kein Flugrahmen vor «Suchen»')
        assert.deepEqual(abgefangen.map(String), [], 'Ansehen fragt keinen Anbieter')
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Flugsuche lädt den Rahmen erst nach «Suchen» und bleibt im Seitenfluss`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { rahmen: true, breite: 1280, hoehe: 800 })
      try {
        const suche = suchbereich(page, 'fluege')
        assert.equal(await suche.locator('button.org-go').innerText(), 'Suchen')
        assert.equal(await page.locator('iframe.flug-frame').count(), 0)
        await ladenAusloesen(page, () => suche.locator('button.org-go').click())
        await bereitWarten(page, 'Economy')
        await ergebnissePruefen(page, `${name}-nach-suche`)
        await angebotBedienen(page, 'Economy')
        await hinweisPruefen(page, 'fluege', `${name}-nach-suche`)
        assert.equal(await suche.locator('button.org-go').innerText(), 'Aktualisieren')
        const erste = await suche.locator('iframe.flug-frame').getAttribute('src')
        assert.ok(erste && erste.startsWith(ANBIETER_RAHMEN), String(erste))
        assert.equal(await page.evaluate(() => {
          const wrap = document.querySelector('[data-organisieren-suche="fluege"] [tabindex="-1"]')
          return Boolean(wrap && (wrap === document.activeElement || wrap.contains(document.activeElement)))
        }), true, 'Fokus liegt im Ergebnisbereich')

        await ladenAusloesen(page, () => suche.getByRole('button', { name: 'Flugangebote erneut laden' }).click())
        await bereitWarten(page, 'Economy')
        assert.equal(await suche.locator('iframe.flug-frame').count(), 1, 'Erneut laden hält genau einen Rahmen')
        await angebotBedienen(page, 'Economy')

        await klickImHauptdokument(suche.locator('.sl-ausloeser'))
        await suche.getByRole('button', { name: 'Erwachsene hinzufügen' }).click()
        await suche.getByRole('button', { name: 'Übernehmen' }).click()
        await suche.getByRole('status').filter({ hasText: 'Du hast die Suche geändert' }).waitFor()
        await ladenAusloesen(page, () => suche.locator('button.org-go').click())
        await bereitWarten(page)
        const zweite = await suche.locator('iframe.flug-frame').getAttribute('src')
        assert.notEqual(zweite, erste, 'Aktualisieren lädt die geänderte Suche')
        assert.equal(await suche.locator('iframe.flug-frame').count(), 1)
        assert.equal(await page.evaluate(() => {
          const wrap = document.querySelector('[data-organisieren-suche="fluege"] [tabindex="-1"]')
          return Boolean(wrap && (wrap === document.activeElement || wrap.contains(document.activeElement)))
        }), true, 'Fokus nach Aktualisieren')

        await reiter(page, 'unterkunft')
        assert.equal(await page.locator('[data-suchbereich="fluege"]').getAttribute('hidden'), '')
        assert.equal(await page.evaluate(() => document.body.style.overflow), '')
        await reiter(page, 'fluege')
        await bereitWarten(page)
        await ergebnissePruefen(page, `${name}-nach-reiterwechsel`)
        assert.ok(abgefangen.every(url => url.origin === ANBIETER_RAHMEN), String(abgefangen))
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Fehler, langsames Laden und erfolgreiches erneutes Laden`, { timeout: 90_000 }, async () => {
      const fehlerfall = await oeffnen(name, { rahmen: true, modus: 'fehler' })
      try {
        const suche = suchbereich(fehlerfall.page, 'fluege')
        // The failure fixture removes the frame again after 40 ms. Observe
        // the actual child navigation before clicking, even if React has
        // already removed both the loader and frame when click() resolves.
        await Promise.all([
          fehlerfall.page.waitForEvent('framenavigated', {
            timeout: 30_000,
            predicate: frame => {
              if (frame.parentFrame() !== fehlerfall.page.mainFrame()) return false
              const url = new URL(frame.url())
              return url.origin === ANBIETER_RAHMEN && !!url.searchParams.get('flightSearch')
            },
          }),
          suche.locator('button.org-go').click(),
        ])
        assert.equal(fehlerfall.abgefangen.length, 1)
        await suche.getByRole('status').filter({ hasText: 'konnte nicht geöffnet werden' }).waitFor()
        assert.equal(await suche.locator('iframe.flug-frame').count(), 0, 'Fehler entfernt den Rahmen')
        fehlerfall.steuerung.modus = 'bereit'
        await ladenAusloesen(fehlerfall.page, () => suche.getByRole('button', { name: 'Flugangebote erneut laden' }).click())
        await bereitWarten(fehlerfall.page, 'Economy')
        await angebotBedienen(fehlerfall.page, 'Economy')
        assert.deepEqual(fehlerfall.fehler, [])
      } finally { await fehlerfall.context.close() }

      const langsam = await oeffnen(name, { rahmen: true, modus: 'langsam' })
      try {
        const suche = suchbereich(langsam.page, 'fluege')
        await ladenAusloesen(langsam.page, () => suche.locator('button.org-go').click())
        await suche.locator('iframe.flug-frame').waitFor()
        await suche.getByRole('status').filter({ hasText: 'Das Laden dauert länger' }).waitFor({ timeout: 30_000 })
        await bereitWarten(langsam.page, 'Economy')
        await angebotBedienen(langsam.page, 'Economy')
        assert.deepEqual(langsam.fehler, [])
      } finally { await langsam.context.close() }
    })

    test(`${name}: Nur Economy und Business im geladenen Ergebnis`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { rahmen: true, breite: 1280, hoehe: 800 })
      try {
        const suche = suchbereich(page, 'fluege'), ausloeser = suche.locator('.sl-ausloeser'), fenster = suche.locator('.sl-flaeche')
        for (const [klasse, code] of [['Economy', ''], ['Business', 'c']] as const) {
          await klickImHauptdokument(ausloeser)
          await fenster.waitFor()
          await fenster.getByRole('button', { name: klasse, exact: true }).click()
          await fenster.getByRole('button', { name: 'Übernehmen', exact: true }).click()
          assert.equal(await page.locator('iframe.flug-frame').count(), klasse === 'Economy' ? 0 : 1)
          await ladenAusloesen(page, () => suche.locator('button.org-go').click())
          await bereitWarten(page, klasse)
          const src = await suche.locator('iframe.flug-frame').getAttribute('src')
          assert.match(new URL(src!).searchParams.get('flightSearch')!, new RegExp('[A-Z0-9]' + code + '\\d+$'))
          assert.match(await suche.getByRole('region', { name: 'Deine Flugangebote' }).innerText(), new RegExp(klasse))
          await angebotBedienen(page, klasse)
          await ergebnissePruefen(page, `${name}-${klasse}-geladen`)
        }
        assert.ok(abgefangen.every(url => url.origin === ANBIETER_RAHMEN), String(abgefangen))
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Native Eingabe ohne Anbieterrahmen, Datenschutzsperre und Widerruf`, async () => {
      const ohneRahmen = await oeffnen(name, { rahmen: false })
      try {
        const suche = suchbereich(ohneRahmen.page, 'fluege')
        await hinweisPruefen(ohneRahmen.page, 'fluege', `${name}-ohneRahmen`)
        assert.equal(await suche.getByRole('button', { name: 'Suchen', exact: true }).isVisible(), true)
        assert.equal(await suche.locator('form[action], input[name="url"], a[target="_blank"][rel~="sponsored"]').count(), 0)
        assert.equal(await ohneRahmen.page.locator('iframe.flug-frame').count(), 0)
        assert.deepEqual(ohneRahmen.abgefangen.map(String), [])
        assert.deepEqual(ohneRahmen.fehler, [])
      } finally { await ohneRahmen.context.close() }

      const gesperrt = await oeffnen(name, { rahmen: true, cmp: 'deny' })
      try {
        const suche = suchbereich(gesperrt.page, 'fluege')
        await suche.locator('button.org-go').click()
        await suche.getByRole('status').filter({ hasText: 'gültige Einwilligung' }).waitFor()
        assert.equal(await suche.locator('iframe.flug-frame').count(), 0, 'ohne Einwilligung kein Rahmen')
        assert.deepEqual(gesperrt.abgefangen.map(String), [], 'ohne Einwilligung keine Anbieteranfrage')
        assert.deepEqual(gesperrt.fehler, [])
      } finally { await gesperrt.context.close() }

      const widerruf = await oeffnen(name, { rahmen: true, cmp: 'allow' })
      try {
        const suche = suchbereich(widerruf.page, 'fluege')
        await ladenAusloesen(widerruf.page, () => suche.locator('button.org-go').click())
        await bereitWarten(widerruf.page)
        await cmpSetzen(widerruf.page, false)
        await widerruf.page.evaluate(() => document.dispatchEvent(new Event('privacybee:consent-changed')))
        await suche.getByRole('status').filter({ hasText: 'Der Flugvergleich wurde aus Datenschutzgründen gestoppt.' }).waitFor()
        assert.equal(await suche.getByRole('button', { name: 'Seite neu laden', exact: true }).isVisible(), true)
        assert.equal(await suche.locator('iframe.flug-frame').count(), 0, 'Widerruf entfernt den Rahmen')
        assert.deepEqual(widerruf.fehler, [])
      } finally { await widerruf.context.close() }
    })

    test(`${name}: Tastatur erreicht «Erneut laden» mit sichtbarem Fokus`, async () => {
      const { context, page, fehler } = await oeffnen(name, { rahmen: true })
      try {
        const suche = suchbereich(page, 'fluege')
        await ladenAusloesen(page, () => suche.locator('button.org-go').click())
        await bereitWarten(page)
        const erneut = suche.getByRole('button', { name: 'Flugangebote erneut laden' })
        await erneut.waitFor()
        await erneut.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        assert.equal(await erneut.evaluate(el => el === document.activeElement), true)
        const ring = await erneut.evaluate(el => {
          const s = getComputedStyle(el)
          return { visible: el.matches(':focus-visible'), outline: s.outlineStyle, shadow: s.boxShadow }
        })
        assert.equal(ring.visible, true, 'Tastaturfokus')
        assert.ok(ring.outline !== 'none' || ring.shadow !== 'none', `sichtbarer Fokus ${JSON.stringify(ring)}`)
        await ladenAusloesen(page, () => page.keyboard.press('Enter'))
        await bereitWarten(page)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    if (VISUELL) {
      test(`${name}: geladene Ergebnisse Desktop, Tablet, Mobil, hell und dunkel`, async () => {
        for (const [breite, hoehe] of FENSTER) for (const thema of ['light', 'dark'] as const) {
          const { context, page, fehler } = await oeffnen(name, { rahmen: true, breite, hoehe, thema })
          try {
            await ladenAusloesen(page, () => suchbereich(page, 'fluege').locator('button.org-go').click())
            await bereitWarten(page, 'Economy')
            await ergebnissePruefen(page, `${name}-${breite}-${thema}-geladen`)
            await ergebnisSichtbar(page, `${name}-${breite}-${thema}-viewport`)
            await beleg(page, `${name}-${breite}-${thema}-fluege-geladen`, true)
            await beleg(page, `${name}-${breite}-${thema}-fluege-geladen-viewport`, false)
            assert.deepEqual(fehler, [])
          } finally { await context.close() }
        }
        for (const [klasse, breite, thema] of [['Business', 1440, 'light'], ['Business', 390, 'dark']] as const) {
          const { context, page, fehler } = await oeffnen(name, { rahmen: true, breite, hoehe: breite === 390 ? 844 : 900, thema })
          try {
            const suche = suchbereich(page, 'fluege')
            await suche.locator('.sl-ausloeser').click()
            await suche.locator('.sl-flaeche').waitFor()
            await suche.locator('.sl-flaeche').getByRole('button', { name: klasse, exact: true }).click()
            await suche.locator('.sl-flaeche').getByRole('button', { name: 'Übernehmen', exact: true }).click()
            await ladenAusloesen(page, () => suche.locator('button.org-go').click())
            await bereitWarten(page, klasse)
            await ergebnisSichtbar(page, `${name}-${klasse}-geladen`)
            await beleg(page, `${name}-${breite}-${thema}-${klasse.replace(' ', '-').toLowerCase()}-geladen`, true)
            await beleg(page, `${name}-${breite}-${thema}-${klasse.replace(' ', '-').toLowerCase()}-geladen-viewport`, false)
            assert.deepEqual(fehler, [])
          } finally { await context.close() }
        }
      })
    }
  }
})
