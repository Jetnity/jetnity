import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

import type { Browser, Page } from 'playwright'

import { ORGANISIEREN_HINWEIS } from '@/components/trips/LeistungsStatus'
import { kontoAttrappe, kuenftigeReise, MOTOREN, motorStarten, SPEICHER, werkbankServer, type Motor } from '@/lib/trips/organisieren/browser-werkbank'
import { ANBIETER_RAHMEN, bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

/**
 * FLUG-INLINE-P1 und ORGANISIEREN-HINWEISE-5: Flugangebote im Seitenfluss, ein kompakter Hinweis
 * unter jeder Organisieren-Suchkarte. Anbieterrahmen werden abgefangen; keine echte Anbieterabfrage.
 */
const REITER = [
  ['fluege', 'Flüge'], ['unterkunft', 'Unterkunft'], ['aktivitaeten', 'Aktivitäten'], ['mietwagen', 'Mietwagen'], ['verbindungen', 'Verbindungen'],
] as const
type Kategorie = (typeof REITER)[number][0]
const HINWEIS = ORGANISIEREN_HINWEIS
const VISUELL = process.env.FLUG_INLINE_P1_VISUAL === '1'
const EVIDENCE = process.env.FLUG_INLINE_EVIDENCE_DIR
const FENSTER = [
  [1440, 900], [1280, 800], [768, 1024], [390, 844], [375, 812],
] as const

const browser: Partial<Record<Motor, Browser>> = {}
let server: Awaited<ReturnType<typeof werkbankServer>>

before(async () => {
  const [css, booking, vergleich] = await Promise.all([
    projektCss(), bundeln(false, undefined, [kontoAttrappe]), bundeln(true, undefined, [kontoAttrappe]),
  ])
  server = await werkbankServer(url => dokument(css, url.searchParams.get('test-rahmen') === '1' ? vergleich : booking))
  for (const name of MOTOREN) browser[name] = await motorStarten(name)
}, { timeout: 120_000 })
after(async () => {
  for (const b of Object.values(browser)) await b?.close()
  await server?.schliessen()
})

const suchbereich = (page: Page, key: Kategorie) => page.locator(`[data-organisieren-suche="${key}"]`)

async function oeffnen(name: Motor, opt: { breite?: number; hoehe?: number; thema?: 'light' | 'dark'; rahmen?: boolean; cmp?: 'deny' | 'allow' } = {}) {
  const context = await browser[name]!.newContext({
    viewport: { width: opt.breite ?? 1280, height: opt.hoehe ?? 800 },
    locale: 'de-CH',
    colorScheme: opt.thema ?? 'light',
    reducedMotion: 'reduce',
  })
  const abgefangen: URL[] = [], fehler: string[] = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === server.origin) return route.continue()
    abgefangen.push(url)
    return route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Ersatz</title><p>Anbieterrahmen im Test ersetzt</p>' })
      : route.abort()
  })
  await context.addInitScript(({ trip, thema, key }) => {
    if (window !== window.top) return
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
  }, { trip: kuenftigeReise(), thema: opt.thema ?? 'light', key: SPEICHER })
  const page = await context.newPage()
  page.on('pageerror', e => fehler.push(e.message))
  await page.goto(`${server.origin}/reisen/trip-white-mint?ansicht=organisieren&kategorie=fluege&test-rahmen=${opt.rahmen === false ? 0 : 1}`)
  await suchbereich(page, 'fluege').locator('.sl').waitFor()
  if (opt.cmp) await cmpSetzen(page, opt.cmp === 'allow')
  return { context, page, abgefangen, fehler }
}

async function cmpSetzen(page: Page, optional: boolean) {
  await page.evaluate(erlaubt => {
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
  await page.getByRole('tab', { name: REITER.find(([k]) => k === key)![1], exact: true }).click()
  await suchbereich(page, key).locator('.sl').waitFor()
  if (key === 'verbindungen') await suchbereich(page, key).locator('.ov-search fieldset:not(:disabled)').waitFor()
}

async function ruhig(page: Page) {
  await page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}

async function beleg(page: Page, name: string) {
  if (!EVIDENCE) return
  mkdirSync(EVIDENCE, { recursive: true })
  await ruhig(page)
  await page.screenshot({ path: join(EVIDENCE, `${name}.png`), fullPage: true })
}

async function hinweisPruefen(page: Page, key: Kategorie, kontext: string) {
  const suche = suchbereich(page, key)
  const karte = suche.locator('.org-karte')
  const hinweis = suche.locator('[data-externe-angebote]')
  assert.equal(await hinweis.count(), 1, `${kontext}: genau ein allgemeiner Hinweis`)
  assert.equal((await hinweis.innerText()).trim(), HINWEIS, `${kontext}: Wortlaut`)
  assert.equal(await karte.locator('[data-externe-angebote]').count(), 0, `${kontext}: Hinweis nicht in der Karte`)
  assert.doesNotMatch(await karte.innerText(), /Preise und Verfügbarkeit|Buchung erst mit Anbieterbestätigung|Provision erhalten/)
  const stil = await hinweis.evaluate(el => {
    const s = getComputedStyle(el)
    return { border: s.borderTopWidth, bg: s.backgroundColor, vorher: el.previousElementSibling?.className ?? '' }
  })
  assert.equal(stil.border, '0px', `${kontext}: kein Rahmen`)
  assert.match(stil.vorher, /org-karte/, `${kontext}: Hinweis steht direkt unter der Karte`)
  const lage = await suche.evaluate(root => {
    const hinweisEl = root.querySelector('[data-externe-angebote]')
    const karteEl = root.querySelector('.org-karte')
    if (!hinweisEl || !karteEl) return { unter: false, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
    return {
      unter: hinweisEl.getBoundingClientRect().top >= karteEl.getBoundingClientRect().bottom - 1,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  assert.equal(lage.unter, true, `${kontext}: Hinweis unterhalb der Karte`)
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

describe('FLUG-INLINE-P1 und ORGANISIEREN-HINWEISE-5', { timeout: 600_000 }, () => {
  for (const name of MOTOREN) {
    test(`${name}: fünf Reiter zeigen denselben kompakten Hinweis vor der Suche, ohne Anbieterabruf`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { rahmen: true })
      try {
        for (const [key] of REITER) {
          await reiter(page, key)
          await hinweisPruefen(page, key, `${name}-${key}-vor-suche`)
          await beleg(page, `${name}-1280-light-${key}-vor-suche`)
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
        await suche.locator('button.org-go').click()
        await suche.locator('iframe.flug-frame').waitFor()
        await ergebnissePruefen(page, `${name}-nach-suche`)
        await hinweisPruefen(page, 'fluege', `${name}-nach-suche`)
        assert.equal(await suche.locator('button.org-go').innerText(), 'Aktualisieren')
        const erste = await suche.locator('iframe.flug-frame').getAttribute('src')
        assert.ok(erste && erste.startsWith(ANBIETER_RAHMEN), String(erste))
        await beleg(page, `${name}-1280-light-fluege-nach-suche`)

        await suche.getByRole('button', { name: 'Flugangebote erneut laden' }).click()
        await suche.locator('iframe.flug-frame').waitFor()
        assert.equal(await suche.locator('iframe.flug-frame').count(), 1, 'Erneut laden hält genau einen Rahmen')

        await suche.locator('.sl-ausloeser').click()
        await suche.getByRole('button', { name: 'Erwachsene hinzufügen' }).click()
        await suche.getByRole('button', { name: 'Übernehmen' }).click()
        await suche.getByRole('status').filter({ hasText: 'Du hast die Suche geändert' }).waitFor()
        await suche.locator('button.org-go').click()
        await suche.locator('iframe.flug-frame').waitFor()
        const zweite = await suche.locator('iframe.flug-frame').getAttribute('src')
        assert.notEqual(zweite, erste, 'Aktualisieren lädt die geänderte Suche')
        assert.equal(await suche.locator('iframe.flug-frame').count(), 1)

        await reiter(page, 'unterkunft')
        assert.equal(await page.locator('[data-suchbereich="fluege"]').getAttribute('hidden'), '')
        assert.equal(await page.evaluate(() => document.body.style.overflow), '')
        await reiter(page, 'fluege')
        await ergebnissePruefen(page, `${name}-nach-reiterwechsel`)
        assert.ok(abgefangen.every(url => url.origin === ANBIETER_RAHMEN), String(abgefangen))
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Booking-Fallback ohne Anbieterrahmen, Datenschutzsperre und Widerruf`, async () => {
      const booking = await oeffnen(name, { rahmen: false })
      try {
        const suche = suchbereich(booking.page, 'fluege')
        await hinweisPruefen(booking.page, 'fluege', `${name}-booking`)
        assert.equal(await suche.getByRole('button', { name: 'Auf Booking.com suchen, neuer Tab' }).isVisible(), true)
        assert.equal(await booking.page.locator('iframe.flug-frame').count(), 0)
        assert.deepEqual(booking.abgefangen.map(String), [])
        assert.deepEqual(booking.fehler, [])
      } finally { await booking.context.close() }

      const gesperrt = await oeffnen(name, { rahmen: true, cmp: 'deny' })
      try {
        const suche = suchbereich(gesperrt.page, 'fluege')
        await suche.locator('button.org-go').click()
        await suche.getByRole('status').filter({ hasText: 'Datenschutzeinstellungen' }).waitFor()
        assert.equal(await suche.locator('iframe.flug-frame').count(), 0, 'ohne Einwilligung kein Rahmen')
        assert.deepEqual(gesperrt.fehler, [])
      } finally { await gesperrt.context.close() }

      const widerruf = await oeffnen(name, { rahmen: true, cmp: 'allow' })
      try {
        const suche = suchbereich(widerruf.page, 'fluege')
        await suche.locator('button.org-go').click()
        await suche.locator('iframe.flug-frame').waitFor()
        await cmpSetzen(widerruf.page, false)
        await widerruf.page.evaluate(() => document.dispatchEvent(new Event('privacybee:consent-changed')))
        await suche.getByRole('status').filter({ hasText: 'Datenschutzeinstellungen' }).waitFor()
        assert.equal(await suche.locator('iframe.flug-frame').count(), 0, 'Widerruf entfernt den Rahmen')
        assert.deepEqual(widerruf.fehler, [])
      } finally { await widerruf.context.close() }
    })

    test(`${name}: Tastatur erreicht «Erneut laden» mit sichtbarem Fokus`, async () => {
      const { context, page, fehler } = await oeffnen(name, { rahmen: true })
      try {
        const suche = suchbereich(page, 'fluege')
        await suche.locator('button.org-go').click()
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
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    if (VISUELL) {
      test(`${name}: visuelle Matrix Desktop, Tablet, Mobil, hell und dunkel`, async () => {
        for (const [breite, hoehe] of FENSTER) for (const thema of ['light', 'dark'] as const) {
          const { context, page, fehler } = await oeffnen(name, { rahmen: true, breite, hoehe, thema })
          try {
            for (const [key] of REITER) {
              await reiter(page, key)
              await hinweisPruefen(page, key, `${name}-${breite}-${thema}-${key}`)
              await beleg(page, `${name}-${breite}-${thema}-${key}-vor-suche`)
            }
            await reiter(page, 'fluege')
            await suchbereich(page, 'fluege').locator('button.org-go').click()
            await suchbereich(page, 'fluege').locator('iframe.flug-frame').waitFor()
            await ergebnissePruefen(page, `${name}-${breite}-${thema}-nach-suche`)
            await beleg(page, `${name}-${breite}-${thema}-fluege-nach-suche`)
            assert.deepEqual(fehler, [])
          } finally { await context.close() }
        }
      })
    }
  }
})
