import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

import type { Browser, Page } from 'playwright'

import type { KartenId } from '@/lib/saved-offers/herzen-harness'
import {
  KONTO, kontoAttrappe, kuenftigeReise, LOESCHRUFE, MOTOREN, motorStarten, SCHREIBRUFE, SPEICHER, STOERUNG, TOR, werkbankServer, type Motor,
} from '@/lib/trips/organisieren/browser-werkbank'
import { kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

/**
 * Das Herz auf jeder Angebotskarte von Organisieren, im echten Browser mit den echten Karten.
 * Der Kontospeicher ist eine Attrappe, prüft Eingaben aber mit dem echten Vertrag (`offerInput`),
 * kennt den eindeutigen Schlüssel und überlebt ein Neuladen. Kein Konto-, Anbieter- oder
 * Production-Nachweis.
 */
type Zeile = Record<string, unknown>
const zeile = (patch: Zeile): Zeile => ({
  source: 'manual', category: 'activity', title: 'Von Hand', destination: null, starts_on: null, ends_on: null, starts_at: null, ends_at: null,
  start_timezone: null, end_timezone: null, ...patch,
})
const FREMD = zeile({ id: '99999999-9999-4999-8999-999999999999', category: 'stay', title: 'Eigenes Hotel', url: 'https://hotel.example.com/zimmer' })
const TOUR = 'https://www.viator.com/tours/Bangkok/Tempel/d343-1001'

const browser: Partial<Record<Motor, Browser>> = {}
let server: Awaited<ReturnType<typeof werkbankServer>>, origin = ''

describe('Merken direkt an der Karte', { timeout: 600_000 }, () => {
  before(async () => {
    const [css, arbeitsbereich, karten] = await Promise.all([
      projektCss(), bundeln(false, undefined, [kontoAttrappe]), bundeln(false, 'lib/saved-offers/herzen-harness.tsx', [kontoAttrappe]),
    ])
    const seiten = { arbeitsbereich: dokument(css, arbeitsbereich), karten: dokument(css, karten) }
    server = await werkbankServer(url => url.pathname === '/karten' ? seiten.karten : seiten.arbeitsbereich)
    origin = server.origin
    for (const name of MOTOREN) browser[name] = await motorStarten(name)
  })
  after(async () => {
    for (const b of Object.values(browser)) await b?.close()
    await server?.schliessen()
  })

  async function oeffnen(name: Motor, pfad: string, opt: { konto: Zeile[] | null; thema?: 'light' | 'dark'; breite?: number }) {
    const context = await browser[name]!.newContext({ viewport: { width: opt.breite ?? 1280, height: 900 }, locale: 'de-CH' })
    await context.route('**/*', (route) => (new URL(route.request().url()).origin === origin ? route.continue() : route.abort()))
    await context.addInitScript(({ trip, thema, konto, keys }) => {
      localStorage.setItem('jetnity:workspace-theme:v1', thema)
      if (!localStorage.getItem(keys.reise)) localStorage.setItem(keys.reise, JSON.stringify(trip))
      if (konto && !localStorage.getItem(keys.konto)) localStorage.setItem(keys.konto, JSON.stringify(konto))
    }, { trip: kuenftigeReise(), thema: opt.thema ?? 'light', konto: opt.konto, keys: { reise: SPEICHER, konto: KONTO } })
    const page = await context.newPage()
    const fehler: string[] = []
    page.on('pageerror', (e) => fehler.push(e.message))
    await page.goto(`${origin}${pfad}`)
    return {
      context, page, fehler,
      konto: () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as Zeile[] | null, KONTO),
      setzen: (key: string, wert: string | null) => page.evaluate(([k, w]) => { if (w === null) localStorage.removeItem(k!); else localStorage.setItem(k!, w!) }, [key, wert]),
      schreibrufe: () => page.evaluate((key) => Number(localStorage.getItem(key) ?? 0), SCHREIBRUFE),
      loeschrufe: () => page.evaluate((key) => Number(localStorage.getItem(key) ?? 0), LOESCHRUFE),
    }
  }

  async function kategorie(name: Motor, key: string, opt: Parameters<typeof oeffnen>[2]) {
    const offen = await oeffnen(name, `/reisen/trip-white-mint?ansicht=organisieren&kategorie=${key}`, opt)
    await offen.page.locator(`[data-organisieren-suche="${key}"] .sl`).waitFor()
    return offen
  }

  async function bangkokIdeen(page: Page) {
    const ziele = page.locator('[data-organisieren-suche="aktivitaeten"]').getByRole('group', { name: 'Reiseziel' })
    await ziele.getByRole('button', { name: 'Bangkok', exact: true }).click()
  }

  async function verbindungenVergleichen(page: Page) {
    const suche = page.locator('[data-organisieren-suche="verbindungen"]')
    // Der Testkatalog enthält nur die thailändischen Orte, nicht den Reisebeginn in Zürich.
    const strecken = suche.getByRole('group', { name: 'Strecken deiner Reise' })
    await strecken.getByRole('button', { name: /Bangkok → Ko Chang/ }).click()
    await suche.locator('.ov-list [data-merkherz]').first().waitFor()
  }

  async function mietwagenSuchen(page: Page) {
    const suche = page.locator('[data-organisieren-suche="mietwagen"]')
    const station = suche.getByRole('combobox').first()
    await station.fill('Phuket'); await suche.getByRole('option').first().click()
    await suche.locator('.sl-ausloeser').click()
    await suche.locator('.sl-felder input[type="number"]').fill('35')
    const land = suche.locator('.sl-felder').getByLabel('Wohnsitzland', { exact: false }).first()
    if (await land.evaluate((el) => el.tagName === 'SELECT')) await land.selectOption('CH')
    else { await land.fill('Schweiz'); await page.getByRole('option', { name: /Schweiz/ }).first().click() }
    await suche.getByRole('button', { name: 'Übernehmen', exact: true }).click()
    await suche.locator('button.org-go').click()
    await suche.locator('article').first().waitFor()
  }

  /** Das Herz sitzt auf der Karte, ist gross genug und hebt sich von seiner eigenen Fläche ab. */
  async function herzPruefen(page: Page, karte: string) {
    const lage = await page.locator(`${karte} [data-merkherz]`).first().evaluate((el, auswahl) => {
      const r = el.getBoundingClientRect(), k = el.closest(auswahl)!.getBoundingClientRect(), s = getComputedStyle(el)
      const ueberdeckt: string[] = []
      const trifft = (b: DOMRect) => b.left < r.right - 1 && b.right > r.left + 1 && b.top < r.bottom - 1 && b.bottom > r.top + 1
      for (const teil of el.closest(auswahl)!.querySelectorAll('*')) {
        if (el.contains(teil) || teil.contains(el) || teil.closest('.sr-only')) continue
        if (teil.matches('a,button,input,select,summary') && trifft(teil.getBoundingClientRect())) ueberdeckt.push(`Bedienung: ${teil.textContent}`)
        for (const kind of teil.childNodes) {
          if (kind.nodeType !== Node.TEXT_NODE || !kind.textContent?.trim()) continue
          const text = document.createRange(); text.selectNodeContents(kind)
          if ([...text.getClientRects()].some(trifft)) ueberdeckt.push(`Text: ${kind.textContent}`)
        }
      }
      const zahl = (t: string) => (t.match(/[\d.]+/g) ?? []).map(Number)
      return { ueberdeckt, breite: r.width, hoehe: r.height, drin: r.left >= k.left && r.right <= k.right && r.top >= k.top && r.bottom <= k.bottom, farbe: zahl(s.color), grund: zahl(s.backgroundColor) }
    }, karte)
    assert.ok(lage.breite >= 44 && lage.hoehe >= 44, `Trefferfläche ${lage.breite}×${lage.hoehe}`)
    assert.deepEqual(lage.ueberdeckt, [], 'Das Herz überdeckt keinen Text und kein Bedienelement')
    assert.ok(lage.drin, 'Herz liegt nicht auf der Karte')
    const rgb = (f: number[]) => [f[0]!, f[1]!, f[2]!] as const
    assert.ok(kontrast(rgb(lage.farbe), rgb(lage.grund)) >= 3, `Herzkontrast ${JSON.stringify(lage)}`)
  }

  async function beleg(page: Page, name: string) {
    const ziel = process.env.MERKHERZ_EVIDENCE_DIR
    if (!ziel) return
    mkdirSync(ziel, { recursive: true })
    await page.screenshot({ path: join(ziel, `${name}.png`) })
  }

  const gedrueckt = (page: Page, wert: string) => page.waitForFunction(
    (w) => document.querySelector('.org-actgrid [data-merkherz]')?.getAttribute('aria-pressed') === w, wert)

  for (const name of MOTOREN) {
  test(`${name}: Aktivität merken: Das Herz bestätigt den Stand, entfernt nichts und verweist auf die Merkliste`, async () => {
    for (const thema of ['light', 'dark'] as const) for (const breite of [390, 1280]) {
      const { context, page, fehler, konto, loeschrufe } = await kategorie(name, 'aktivitaeten', { konto: [FREMD], thema, breite })
      try {
        await bangkokIdeen(page)
        const herz = page.locator('.org-actgrid [data-merkherz]').first()
        await gedrueckt(page, 'false')
        const label = await herz.getAttribute('aria-label')
        assert.match(label ?? '', /^Merken: .+/)
        await herzPruefen(page, 'article')
        await herz.focus(); await page.keyboard.press('Enter')
        await page.getByText('In deinem Konto gemerkt.').waitFor()
        assert.equal(await herz.getAttribute('aria-pressed'), 'true')
        assert.equal(await herz.getAttribute('aria-label'), label!.replace('Merken', 'In deiner Merkliste'), 'Verspricht kein Entfernen')
        assert.equal(await herz.evaluate((el) => el === document.activeElement), true, 'Fokus bleibt am Herz')
        await herzPruefen(page, 'article')
        await herz.scrollIntoViewIfNeeded(); await beleg(page, `${name}-aktivitaet-gemerkt-${breite}-${thema}`)
        const gespeichert = await konto()
        assert.equal(gespeichert?.length, 2)
        assert.match(String(gespeichert?.[1]?.url), /^https:\/\/www\.getyourguide\.com\//)
        assert.equal(gespeichert?.[1]?.starts_on, null, 'Kein erfundenes Datum')
        await page.keyboard.press('Enter')
        await page.getByText('Liegt bereits in deiner Merkliste').waitFor()
        assert.deepEqual(await konto(), gespeichert, 'Der zweite Klick ändert nichts')

        await page.reload()
        await page.locator('[data-organisieren-suche="aktivitaeten"] .sl').waitFor()
        await bangkokIdeen(page)
        await gedrueckt(page, 'true')
        assert.equal(await herz.getAttribute('aria-label'), label!.replace('Merken', 'In deiner Merkliste'), 'Verspricht kein Entfernen')
        await herz.click()
        await page.getByText('Liegt bereits in deiner Merkliste').waitFor()
        assert.equal(await page.locator('.org-actgrid').getByRole('link', { name: 'Merkliste öffnen' }).getAttribute('href'), '/account/merkliste')
        assert.deepEqual([await konto(), await loeschrufe()], [gespeichert, 0])
        await beleg(page, `${name}-aktivitaet-geschuetzt-${breite}-${thema}`)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })

  test(`${name}: von Hand erfasste Einträge mit derselben Adresse überstehen jeden Klick`, async () => {
    const vonHand = {
      undatiert: [zeile({ id: 'h1', url: TOUR })],
      'andere Kategorie': [zeile({ id: 'h2', url: TOUR, category: 'stay' })],
      datiert: [zeile({ id: 'h3', url: TOUR, starts_on: '2027-05-10' }), zeile({ id: 'h4', url: TOUR, starts_on: '2027-05-12', starts_at: '10:00' })],
      gemischt: [zeile({ id: 'h5', url: TOUR, starts_on: '2027-05-10' }), zeile({ id: 'h6', url: TOUR })],
    }
    for (const [fall, zeilen] of Object.entries(vonHand)) {
      const { context, page, fehler, konto, loeschrufe } = await oeffnen(name, '/karten', { konto: zeilen })
      try {
        const herz = page.locator('[data-karte="a"] [data-merkherz]')
        const erwartet = fall === 'datiert' ? 'false' : 'true'
        await page.locator(`[data-karte="a"] [data-merkherz][aria-pressed="${erwartet}"]`).waitFor()
        for (let i = 0; i < 2; i += 1) {
          await herz.click()
          await page.locator('[data-karte="a"] [role="status"]').waitFor()
          await page.locator('[data-karte="a"] [data-merkherz]:not([aria-busy])').waitFor()
        }
        const danach = await konto()
        assert.deepEqual(danach?.slice(0, zeilen.length), zeilen, `${fall}: Bestand unverändert`)
        assert.deepEqual([danach?.length, await loeschrufe()], [zeilen.length + (fall === 'datiert' ? 1 : 0), 0], fall)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })

  test(`${name}: legt ein zweites Fenster zwischen Vorablesung und Speichern denselben Inhalt an, löscht kein Klick`, async () => {
    const { context, page, fehler, konto, loeschrufe } = await oeffnen(name, '/karten', { konto: [] })
    try {
      const zweites = await context.newPage()
      zweites.on('pageerror', (e) => fehler.push(e.message))
      await zweites.goto(`${origin}/karten`)
      const herz = (fenster: Page) => fenster.locator('[data-karte="a"] [data-merkherz]')
      const bereit = (fenster: Page, wert: string) => fenster.locator(`[data-karte="a"] [data-merkherz][aria-pressed="${wert}"]:not([aria-busy])`).waitFor()
      await bereit(page, 'false'); await bereit(zweites, 'false')

      await page.evaluate((key) => sessionStorage.setItem(key, 'merken'), TOR)
      await herz(page).click()
      await page.locator('[data-karte="a"] [data-merkherz][aria-busy]').waitFor()
      await page.waitForFunction((key) => localStorage.getItem(key) === '1', SCHREIBRUFE)
      assert.deepEqual(await konto(), [], 'Vorablesung ist durch, Speichern wartet')
      await herz(zweites).click()
      await bereit(zweites, 'true')
      await page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) ?? '[]') as unknown[]).length === 1, KONTO)
      const bestand = await konto()
      await page.evaluate((key) => sessionStorage.removeItem(key), TOR)
      await page.locator('[data-karte="a"]').getByText('In deinem Konto gemerkt.').waitFor()

      for (const fenster of [page, zweites, page]) {
        await bereit(fenster, 'true')
        await herz(fenster).click()
        await fenster.locator('[data-karte="a"]').getByText('Liegt bereits in deiner Merkliste').waitFor()
        await bereit(fenster, 'true')
      }
      assert.deepEqual([await konto(), await loeschrufe()], [bestand, 0])
      assert.deepEqual(fehler, [])
    } finally { await context.close() }
  })

  test(`${name}: das Herz bleibt bei 320 px, 390 px und 200 % Schrift frei und gross genug`, async () => {
    for (const thema of ['light', 'dark'] as const) for (const [breite, schrift] of [[320, 100], [320, 200], [390, 200], [1280, 200]] as const) {
      const { context, page, fehler } = await oeffnen(name, '/karten', { konto: [zeile({ id: 'h1', url: TOUR })], thema, breite })
      try {
        await page.addStyleTag({ content: `html{font-size:${schrift}% !important}` })
        await page.locator('[data-karte="a"] [data-merkherz][aria-pressed="true"]').waitFor()
        await page.locator('[data-karte="a"] [data-merkherz]').click()
        await page.locator('[data-karte="a"] [role="status"]').waitFor()
        await beleg(page, `${name}-karten-${breite}-${thema}-${schrift}`)
        assert.deepEqual(await page.locator('[data-karte="a"] [role="status"]').evaluate(el => {
          const text = el.firstChild!, inhalt = text.textContent!
          return [...inhalt.matchAll(/\p{L}+/gu)].filter(wort => {
            const bereich = document.createRange(); bereich.setStart(text, wort.index); bereich.setEnd(text, wort.index + wort[0].length)
            return new Set([...bereich.getClientRects()].map(r => Math.round(r.top))).size > 1
          }).map(wort => wort[0])
        }), [], `Der Hinweis trennt Wörter bei ${breite}px und ${schrift} %`)
        const flaeche = await page.locator('[data-karte="a"] article').evaluate(el => (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number))
        assert.equal(Math.max(...flaeche) < 128, thema === 'dark', `Karte steht nicht in ${thema}: ${flaeche}`)
        for (const karte of ['a', 'b', 'c']) await herzPruefen(page, `[data-karte="${karte}"] article`)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Überlauf bei ${breite}px und ${schrift} %`)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
    for (const breite of [320, 390, 1280]) for (const key of ['aktivitaeten', 'mietwagen', 'verbindungen']) {
      const { context, page, fehler } = await kategorie(name, key, { konto: [], breite })
      try {
        if (key === 'aktivitaeten') await bangkokIdeen(page)
        else if (key === 'mietwagen') await mietwagenSuchen(page)
        else {
          // Keine geplante Teilstrecke. Beide Orte manuell wählen und explizit suchen.
          const suche = page.locator('.ov-search')
          await suche.locator('fieldset:not(:disabled)').waitFor()
          for (const [name, ort] of [['Von', 'Bangkok'], ['Nach', 'Phuket']]) {
            await suche.getByRole('combobox', { name }).fill(ort)
            await suche.getByRole('option', { name: new RegExp(ort) }).first().click()
          }
          await suche.locator('button.org-go').click()
          await page.locator('.ov-list [data-merkherz]').first().waitFor()
        }
        await page.addStyleTag({ content: 'html{font-size:200% !important}' })
        const herz = page.locator(`[data-organisieren-suche="${key}"] article [data-merkherz]:not([aria-busy])`).first()
        await herz.waitFor()
        await herz.click()
        await page.locator(`[data-organisieren-suche="${key}"] article [data-merkherz][aria-pressed="true"]`).waitFor()
        await herzPruefen(page, `[data-organisieren-suche="${key}"] article`)
        await herz.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
        await beleg(page, `${name}-${key}-${breite}-200`)
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })

  test(`${name}: zwei Karten mit derselben Adresse teilen Zustand, Sperre und Ergebnis`, async () => {
    const { context, page, fehler, konto, setzen, schreibrufe, loeschrufe } = await oeffnen(name, '/karten', { konto: [] })
    try {
      const zustand = () => page.locator('[data-merkherz]').evaluateAll((els) => els.map((el) => `${el.getAttribute('aria-pressed')}${el.hasAttribute('aria-busy') ? ' beschäftigt' : ''}`))
      const herz = (karte: KartenId) => page.locator(`[data-karte="${karte}"] [data-merkherz]`)
      const alle = (wert: string) => page.waitForFunction((w) => ['a', 'b'].every((k) => {
        const el = document.querySelector(`[data-karte="${k}"] [data-merkherz]`)
        return el?.getAttribute('aria-pressed') === w && !el.hasAttribute('aria-busy')
      }), wert)
      await alle('false')
      await setzen(TOR, 'merken')
      await page.evaluate(() => { for (const el of document.querySelectorAll<HTMLElement>('[data-karte="a"] [data-merkherz],[data-karte="b"] [data-merkherz]')) { el.click(); el.click() } })
      await page.locator('[data-karte="b"] [data-merkherz][aria-busy]').waitFor()
      assert.deepEqual(await zustand(), ['false beschäftigt', 'false beschäftigt', 'false'], 'Kein vorweggenommener Erfolg; die dritte Karte bleibt frei')
      await setzen(TOR, null)
      await alle('true')
      assert.deepEqual([(await konto())?.length, await schreibrufe()], [1, 1], 'Vier Klicks, ein Schreibvorgang')
      for (const karte of ['a', 'b', 'c']) await herzPruefen(page, `[data-karte="${karte}"] article`)

      // Die Merkliste wird anderswo geleert. Eine leere Lesung kommt danach erst nach dem bestätigten Speichern an.
      await setzen(KONTO, '[]')
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
      await alle('false')
      await setzen(TOR, 'merken')
      await herz('b').click()
      await page.waitForFunction((key) => localStorage.getItem(key) === '2', SCHREIBRUFE)
      await page.evaluate((key) => {
        localStorage.setItem(key, 'liste')
        document.dispatchEvent(new Event('visibilitychange'))
      }, TOR)
      await alle('true')
      await setzen(TOR, null)
      await page.waitForTimeout(150)
      assert.deepEqual([await zustand(), (await konto())?.length], [['true', 'true', 'false'], 1])
      await setzen(KONTO, '[]')
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
      await alle('false')

      for (const [stoerung, text, gemerkt] of [
        ['absage', 'konnte nicht gespeichert werden', false],
        ['abbruch-vorher', 'Speichern konnte nicht bestätigt werden', false],
        ['abbruch-nachher', 'In deinem Konto gemerkt.', true],
      ] as const) {
        await setzen(STOERUNG, stoerung)
        await herz('a').click()
        await page.locator('[data-karte="a"]').getByText(text).waitFor()
        await alle(String(gemerkt))
        assert.equal((await konto())?.length, gemerkt ? 1 : 0, stoerung)
        await beleg(page, `${name}-herz-${stoerung}`)
      }
      await herz('b').click()
      await page.locator('[data-karte="b"]').getByText('Liegt bereits in deiner Merkliste').waitFor()
      assert.deepEqual([(await konto())?.length, await loeschrufe()], [1, 0], 'Wiederholung nach unbestätigter Antwort ohne Doppel und ohne Löschung')
      assert.deepEqual(fehler, [])
    } finally { await context.close() }
  })

  test(`${name}: Mietwagen: das Herz am Bild merkt genau dieses Angebot, auch nach gestörter Speicherung`, async () => {
    for (const thema of ['light', 'dark'] as const) {
      const { context, page, fehler, konto, setzen, schreibrufe } = await kategorie(name, 'mietwagen', { konto: [FREMD], thema, breite: thema === 'dark' ? 390 : 1280 })
      try {
        await mietwagenSuchen(page)
        const karten = page.locator('[data-organisieren-suche="mietwagen"] article')
        assert.equal(await karten.count(), 2)
        assert.equal(await karten.locator('[data-merkherz]').count(), 2, 'Jede Karte hat genau ein Herz')
        const erstes = karten.first().locator('[data-merkherz]')
        await page.waitForFunction(() => document.querySelector('article [data-merkherz]')?.getAttribute('aria-pressed') === 'false')
        await herzPruefen(page, 'article')
        await setzen(STOERUNG, 'absage')
        await erstes.click()
        await karten.first().getByText('konnte nicht gespeichert werden').waitFor()
        assert.deepEqual([await erstes.getAttribute('aria-pressed'), (await konto())?.length], ['false', 1], 'Absage ist kein Erfolg')
        await setzen(STOERUNG, 'abbruch-nachher')
        await erstes.click()
        await karten.first().getByText('nicht bestätigt').waitFor()
        await setzen(TOR, 'merken')
        const vorher = await schreibrufe()
        await erstes.evaluate((el: HTMLElement) => { el.click(); el.click() })
        await page.locator('article [data-merkherz][aria-busy]').waitFor()
        await erstes.evaluate((el: HTMLElement) => el.click())
        await setzen(TOR, null)
        await karten.first().getByText('In deinem Konto gemerkt.').waitFor()
        assert.deepEqual(await karten.locator('[data-merkherz]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-pressed'))), ['true', 'false'])
        const station = page.locator('.org-station').first()
        assert.equal(await station.locator('input').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)', 'Das Eingabefeld überdeckt die Kante der Station nicht')
        await erstes.scrollIntoViewIfNeeded(); await beleg(page, `${name}-mietwagen-gemerkt-${thema}`)
        assert.equal((await konto())?.[1]?.token, 'token-a1')
        assert.equal((await konto())?.length, 2, 'Wiederholung nach unbestätigter Antwort ohne Doppel')
        assert.ok(await schreibrufe() - vorher <= 2)
        await erstes.click()
        await karten.first().getByText('Aus deiner Merkliste entfernt.').waitFor()
        assert.deepEqual((await konto())?.map((z) => z.id), [FREMD.id])
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    }
  })

  test(`${name}: Verbindungen: Merken auf diesem Gerät überlebt das Neuladen und nutzt den bisherigen Speicher`, async () => {
    const { context, page, fehler } = await kategorie(name, 'verbindungen', { konto: null })
    try {
      const suche = page.locator('[data-organisieren-suche="verbindungen"]')
      await verbindungenVergleichen(page)
      const herz = suche.locator('.ov-list [data-merkherz]').first()
      assert.equal(await herz.getAttribute('aria-pressed'), 'false')
      await herz.click()
      assert.equal(await herz.getAttribute('aria-pressed'), 'true')
      await herz.scrollIntoViewIfNeeded(); await beleg(page, `${name}-verbindung-gemerkt`)
      await page.reload(); await verbindungenVergleichen(page)
      assert.equal(await herz.getAttribute('aria-pressed'), 'true')
      await herz.click()
      assert.equal(await herz.getAttribute('aria-pressed'), 'false')
      assert.deepEqual(fehler, [])
    } finally { await context.close() }
  })

  test(`${name}: Gast: das Herz erklärt die Anmeldung und behauptet keinen gemerkten Stand`, async () => {
    const { context, page, fehler, konto } = await kategorie(name, 'aktivitaeten', { konto: null })
    try {
      await bangkokIdeen(page)
      const herz = page.locator('.org-actgrid [data-merkherz]').first()
      await page.waitForFunction(() => {
        const el = document.querySelector('.org-actgrid [data-merkherz]')
        return el && !el.hasAttribute('aria-busy')
      })
      assert.equal(await herz.getAttribute('aria-pressed'), null)
      await herz.click()
      const karte = page.locator('.org-actgrid article', { has: page.locator('[data-merkherz]') }).first()
      await karte.getByText('Bitte melde dich an').waitFor()
      assert.match(await karte.getByRole('link', { name: 'Zur Anmeldung' }).getAttribute('href') ?? '', /^\/login\?next=/)
      assert.equal(await konto(), null)
      assert.deepEqual(fehler, [])
    } finally { await context.close() }
  })
  }
})
