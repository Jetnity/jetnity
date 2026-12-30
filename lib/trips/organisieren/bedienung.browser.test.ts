import { isolierteAnbieter } from '@/scripts/privacybee-cmp-widget-consent-s2/anbieter-browser'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'

import type { Browser, Locator, Page } from 'playwright'

import { prepareTestBanner, testOrigin } from '@/scripts/privacybee-cmp-widget-consent-s2/banner-fixture'
import { kontoAttrappe, kuenftigeReise, MOTOREN, motorStarten, SPEICHER, werkbankServer, type Motor } from '@/lib/trips/organisieren/browser-werkbank'
import { leistenPruefen } from '@/lib/ui/reise-leisten.browser'
import { kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { ANBIETER_RAHMEN, bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

/**
 * Bediennachweis der fünf Suchen von Organisieren: Fenstergrössen, Themen, doppelte Schrift, das
 * Angabenfenster und der Weg jeder gewählten Zahl bis in den bestehenden Suchvertrag.
 * Anbieterrahmen werden im Browser abgefangen und durch eine leere Seite ersetzt; keine Anfrage
 * verlässt den Rechner. Die Flugsuche läuft in beiden Fassungen, mit und ohne Anbieterrahmen.
 * Erfolgreiche Rahmenfälle setzen einen isolierten CMP-Testmock; ohne gültige Einwilligung bleibt
 * der Travelpayouts-Rahmen gesperrt.
 */
const REITER = [
  ['fluege', 'Flüge'], ['unterkunft', 'Unterkunft'], ['aktivitaeten', 'Aktivitäten'], ['mietwagen', 'Mietwagen'], ['verbindungen', 'Verbindungen'],
] as const
type Kategorie = (typeof REITER)[number][0]
const FENSTER = [[320, 800], [390, 844], [768, 1024], [1280, 960], [1280, 680]] as const
const GROSSE_SCHRIFT = [[390, 844], [1280, 960]] as const
const FAELLE = [...FENSTER.map(f => [...f, 100] as const), ...GROSSE_SCHRIFT.map(f => [...f, 200] as const)]

const browser: Partial<Record<Motor, Browser>> = {}
let server: Awaited<ReturnType<typeof werkbankServer>>

before(async () => {
  const [css, booking, vergleich, unterkunft] = await Promise.all([
    projektCss(), bundeln(false, undefined, [kontoAttrappe]), bundeln(true, undefined, [kontoAttrappe]),
    // Nur die positive Adressprobe braucht die isolierte Stay22-Freigabe.
    bundeln(false, undefined, [kontoAttrappe, isolierteAnbieter]),
  ])
  const seite = (js: string, schrift: number) => dokument(`${css}\nhtml{font-size:${schrift}% !important}`, js)
  server = await werkbankServer(({ searchParams }) => {
    const js = searchParams.has('test-unterkunft') ? unterkunft : searchParams.get('test-rahmen') === '1' ? vergleich : booking
    return seite(js, searchParams.get('test-schrift') === '200' ? 200 : 100)
  })
  for (const name of MOTOREN) browser[name] = await motorStarten(name)
}, { timeout: 120_000 })
after(async () => {
  for (const b of Object.values(browser)) await b?.close()
  await server?.schliessen()
})

const suchbereich = (page: Page, key: Kategorie) => page.locator(`[data-organisieren-suche="${key}"]`)

async function oeffnen(name: Motor, opt: { breite?: number; hoehe?: number; thema?: 'light' | 'dark'; schrift?: number; rahmen?: boolean; unterkunft?: boolean; reisende?: number } = {}) {
  const context = await browser[name]!.newContext({ viewport: { width: opt.breite ?? 1280, height: opt.hoehe ?? 960 }, locale: 'de-CH' })
  /** Alles, was den Rechner verlassen hätte. Es wird hier beantwortet, nicht weitergereicht. */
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
  }, { trip: { ...kuenftigeReise(), travellers: opt.reisende ?? 2 }, thema: opt.thema ?? 'light', key: SPEICHER })
  const page = await context.newPage()
  page.on('pageerror', e => fehler.push(e.message))
  await prepareTestBanner(page, server.origin)
  await page.goto(`${testOrigin}/reisen/trip-white-mint?ansicht=organisieren&kategorie=fluege&test-schrift=${opt.schrift ?? 100}&test-rahmen=${opt.rahmen ? 1 : 0}${opt.unterkunft ? '&test-unterkunft=1' : ''}`)
  await suchbereich(page, 'fluege').locator('.sl').waitFor()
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
  return { context, page, abgefangen, fehler }
}

async function reiter(page: Page, key: Kategorie) {
  await page.getByRole('tab', { name: REITER.find(([k]) => k === key)![1], exact: true }).click()
  await suchbereich(page, key).locator('.sl').waitFor()
  if (key === 'verbindungen') await suchbereich(page, key).locator('.ov-search fieldset:not(:disabled)').waitFor()
  await ruhig(page)
}

async function ruhig(page: Page) {
  await page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}

/** Überlauf, Trefferflächen, Schriftgrössen und abgeschnittener Text in der Suche samt offenem Fenster. */
async function messen(page: Page, key: Kategorie, kontext: string) {
  const suche = suchbereich(page, key)
  // Auch Flugart und geplante Strecken ausserhalb von .sl bis zu beiden Rändern durchscrollen.
  await leistenPruefen(suche)
  const messung = await suche.evaluate(root => {
    const fehler: string[] = []
    const kurz = (el: Element) => `${el.tagName.toLowerCase()} «${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 50)}»`
    for (const el of root.querySelectorAll<HTMLElement>('.sl, .sl *')) {
      if (el.closest('svg,option')) continue
      const r = el.getBoundingClientRect(), s = getComputedStyle(el)
      if (r.width <= 2 || r.height <= 2 || s.visibility === 'hidden') continue
      // Nur die zuvor einzeln geprüften Tasten dürfen initial ausserhalb des Fensters liegen.
      const leiste = el.matches('.trip-chips > button, .trip-segments > button') ? el.parentElement : null
      const scrollt = leiste && getComputedStyle(leiste).overflowX === 'auto' && leiste.scrollWidth > leiste.clientWidth
      if (!scrollt && (r.left < -0.5 || r.right > innerWidth + 0.5)) fehler.push(`ausserhalb: ${kurz(el)}`)
      if (el.matches('button,select,input:not([type=hidden],[type=checkbox])') && (r.width < 43.99 || r.height < 43.99)) {
        // Ein Feld ohne eigenen Rahmen gehört zur Fläche seines `.org-field`.
        const flaeche = el.closest('.org-field,.org-station,.ov-place')?.getBoundingClientRect() ?? r
        if (flaeche.width < 43.99 || flaeche.height < 43.99) fehler.push(`Ziel ${r.width.toFixed(1)}×${r.height.toFixed(1)}: ${kurz(el)}`)
      }
      if (el.matches('select,input:not([type=hidden],[type=checkbox])') && parseFloat(s.fontSize) < 16) fehler.push(`Feldschrift ${s.fontSize}: ${kurz(el)}`)
      for (const kind of el.childNodes) {
        if (kind.nodeType !== Node.TEXT_NODE || !kind.textContent?.trim()) continue
        if (parseFloat(s.fontSize) < 12) fehler.push(`Schrift ${s.fontSize}: ${kurz(el)}`)
        const bereich = document.createRange(); bereich.selectNodeContents(kind)
        for (const text of bereich.getClientRects()) {
          for (let p: HTMLElement | null = el; p && p !== root; p = p.parentElement) {
            const ps = getComputedStyle(p), b = p.getBoundingClientRect()
            const klemmt = p.matches('button,.org-field') || ['hidden', 'clip'].includes(ps.overflowX)
            if (klemmt && (text.left < b.left - 1 || text.right > b.right + 1 || text.top < b.top - 1 || text.bottom > b.bottom + 1)) fehler.push(`abgeschnitten: ${kurz(el)}`)
          }
        }
      }
    }
    return { ueberlauf: document.documentElement.scrollWidth - document.documentElement.clientWidth, fehler: [...new Set(fehler)] }
  })
  assert.ok(messung.ueberlauf <= 0, `${kontext}: horizontaler Überlauf ${messung.ueberlauf}px`)
  assert.deepEqual(messung.fehler, [], kontext)
}

async function kontrastPruefen(page: Page, key: Kategorie, kontext: string) {
  const paare = await page.evaluate(auswahl => window.__whiteMintPaareSammeln?.(auswahl) ?? [], `[data-organisieren-suche="${key}"] .sl`)
  const lesbar = paare.filter(p => p.background && !p.unsupported)
  assert.ok(lesbar.some(p => p.kind === 'text'), `${kontext}: gerenderte Textpaare`)
  assert.deepEqual(lesbar.filter(p => kontrast(p.color, p.background!) < (p.kind === 'text' ? 4.5 : 3)).map(p => `${p.name}: ${kontrast(p.color, p.background!).toFixed(2)}`), [], kontext)
}

/** Jedes Bedienelement des Fensters lässt sich in den sichtbaren Bereich holen und liegt dort obenauf. */
async function fensterErreichbar(fenster: Locator, kontext: string) {
  const verdeckt = await fenster.evaluate(async el => {
    const fehler: string[] = []
    for (const ziel of el.querySelectorAll<HTMLElement>('button,input,select')) {
      ziel.scrollIntoView({ block: 'center', behavior: 'instant' })
      await new Promise(r => requestAnimationFrame(r))
      const r = ziel.getBoundingClientRect()
      for (const [x, y] of [[r.left + 4, r.top + r.height / 2], [r.left + r.width / 2, r.top + r.height / 2], [r.right - 4, r.top + r.height / 2]] as const) {
        const oben = document.elementFromPoint(x, y)
        if (!oben || !(ziel.contains(oben) || oben.contains(ziel) && oben.matches('label'))) fehler.push(`${ziel.getAttribute('aria-label') ?? ziel.textContent}: ${oben?.className ?? 'ausserhalb'}`)
      }
    }
    return [...new Set(fehler)]
  })
  assert.deepEqual(verdeckt, [], `${kontext}: verdeckt oder abgeschnitten`)
}

async function beleg(page: Page, name: string) {
  const ziel = process.env.ORGANISIEREN_EVIDENCE_DIR
  if (!ziel) return
  mkdirSync(ziel, { recursive: true })
  await ruhig(page)
  await page.screenshot({ path: join(ziel, `${name}.png`) })
}

const hatFokus = (ziel: Locator) => ziel.evaluate(el => el === document.activeElement)
const taste = (fenster: Locator, name: string) => fenster.getByRole('button', { name, exact: true })
/** Auch an der Grenze: `aria-disabled` hält Playwright sonst vom Klicken ab, einen Menschen nicht. */
const druecken = async (fenster: Locator, name: string, mal = 1) => { for (let i = 0; i < mal; i += 1) await taste(fenster, name).click({ force: true }) }
const stand = (fenster: Locator) => fenster.locator('output').allInnerTexts()
const UNTERKUNFT_ZAEHLER = ['Erwachsene', 'Kinder', 'Zimmer'] as const

/**
 * Nur die regulären Unterkunft-Klickfolgen: normale Playwright-Aktionsprüfung, danach den
 * exakten Output-Zwischenstand. `druecken()` bleibt für Grenzprüfungen unverändert.
 */
async function zaehlenSynchron(fenster: Locator, name: string, erwartet: readonly (readonly [string, string, string])[]) {
  for (const zwischen of erwartet) {
    await taste(fenster, name).click()
    const outputs = fenster.locator('output')
    for (const [i, wert] of zwischen.entries()) {
      await outputs.nth(i).filter({ hasText: new RegExp(`^${wert}$`) }).waitFor()
      assert.equal(await fenster.getByRole('group', { name: UNTERKUNFT_ZAEHLER[i], exact: true }).locator('output').innerText(), wert)
    }
    assert.deepEqual(await stand(fenster), [...zwischen])
  }
}

/** #1387: zwei angekommene Klicks dürfen nicht denselben alten Stand lesen. Keine Zwischenstandswartezeit. */
async function raschKlicken(fenster: Locator, name: string, mal: number) {
  await taste(fenster, name).evaluate((el, n) => {
    for (let i = 0; i < n; i += 1) (el as HTMLButtonElement).click()
  }, mal)
}

describe('Organisieren: Bedienung der fünf Suchen', { timeout: 1_200_000 }, () => {
  for (const name of MOTOREN) {
    test(`${name}: Matrix 320, 390, 768, 1280×960, 1280×680, hell und dunkel, dazu 200 % Schrift`, async () => {
      for (const [breite, hoehe, schrift] of FAELLE) for (const thema of ['light', 'dark'] as const) for (const rahmen of [false, true]) {
        const { context, page, abgefangen, fehler } = await oeffnen(name, { breite, hoehe, thema, schrift, rahmen })
        try {
          // Mit Anbieterrahmen unterscheidet sich nur die Flugsuche.
          for (const [key] of rahmen ? REITER.slice(0, 1) : REITER) {
            const kontext = `${name}-${breite}x${hoehe}-${thema}-${schrift}-${key}${rahmen ? '-vergleich' : ''}`
            await reiter(page, key)
            const suche = suchbereich(page, key), leiste = suche.locator('.sl')
            assert.equal(await suche.locator('details .sl, [hidden] .sl').count() + await page.locator('[data-organisieren-suche-toggle]').count(), 0, `${kontext}: Suche hinter einem Schalter`)
            assert.equal(await suche.locator('button.org-go').isVisible(), true)
            await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
            const lage = await leiste.evaluate(el => {
              const zeilen = new Set([...el.querySelectorAll('.sl-orte > :not(.sl-tausch), .sl-rest > *')].map(k => { const r = k.getBoundingClientRect(); return Math.round(r.top / 12) }))
              const reiter = document.querySelector('[role="tab"][aria-selected="true"]')!.closest('[role="tablist"]')!
              const r = el.getBoundingClientRect(), kopf = document.querySelector('header')?.getBoundingClientRect().height ?? 0
              return { oben: r.top + scrollY, abstand: kopf + r.top - reiter.getBoundingClientRect().top, hoehe: r.height, zeilen: zeilen.size, zwei: el.hasAttribute('data-zweizeilig') }
            })
            // Beim Wechsel stehen die Reiter im Bild; das erste Suchfeld muss es dann ebenfalls. Ab 390 px gilt das schon beim Laden.
            if (schrift === 100) {
              assert.ok(lage.abstand + 60 <= hoehe, `${kontext}: erstes Feld ${lage.abstand}px unter den Reitern`)
              assert.ok(breite === 320 || lage.oben + 60 <= hoehe, `${kontext}: Suche beginnt erst bei ${lage.oben}px`)
            }
            if (breite === 1280 && schrift === 100) {
              assert.equal(lage.zwei, key !== 'verbindungen', `${kontext}: falscher Leistentyp`)
              assert.equal(lage.zeilen, lage.zwei ? 2 : 1, `${kontext}: ${lage.zeilen} Zeilen`)
              assert.ok(lage.hoehe <= (lage.zwei ? 150 : 76), `${kontext}: ${lage.hoehe}px hoch`)
            }
            assert.deepEqual(await page.getByRole('tab').evaluateAll(els => els.filter(el => {
              const bereich = document.createRange(); bereich.selectNodeContents(el.lastChild!)
              return bereich.getClientRects().length !== 1
            }).map(el => el.textContent)), [], `${kontext}: Reiterwort umgebrochen`)
            await messen(page, key, kontext)
            await kontrastPruefen(page, key, kontext)
            if (lage.oben + lage.hoehe > hoehe) await page.getByRole('tab', { selected: true }).first().evaluate(el => el.closest('[role="tablist"]')!.scrollIntoView({ block: 'start', behavior: 'instant' }))
            await beleg(page, kontext)
            const ausloeser = suche.locator('.sl-ausloeser'), fenster = suche.locator('.sl-flaeche')
            assert.equal(await ausloeser.count(), key === 'aktivitaeten' ? 0 : 1)
            if (key === 'aktivitaeten') continue
            await ausloeser.focus(); await page.keyboard.press('Enter')
            await fenster.waitFor()
            assert.equal(await hatFokus(fenster), true, `${kontext}: Fokus im Fenster`)
            const sichtbar = await fenster.evaluate(el => {
              const r = el.getBoundingClientRect(), kopf = document.querySelector('header')?.getBoundingClientRect().height ?? 0
              return r.height > innerHeight - kopf - 40 || (r.top >= 0 && r.bottom <= innerHeight)
            })
            assert.equal(sichtbar, true, `${kontext}: das Fenster steht nach dem Öffnen ganz im Bild, sofern es hineinpasst`)
            assert.equal(await fenster.locator('.sl-zaehler').evaluateAll(els => els.every(el => new Set([...el.querySelectorAll('button,output')].map(k => { const r = k.getBoundingClientRect(); return Math.round((r.top + r.height / 2) / 4) })).size === 1)), true, `${kontext}: Minus, Zahl und Plus in einer Zeile`)
            await messen(page, key, `${kontext}-fenster`)
            await kontrastPruefen(page, key, `${kontext}-fenster`)
            await beleg(page, `${kontext}-fenster`)
            await fensterErreichbar(fenster, kontext)
            await page.keyboard.press('Escape')
            assert.deepEqual([await fenster.count(), await hatFokus(ausloeser)], [0, true], `${kontext}: Escape schliesst und gibt den Fokus zurück`)
          }
          assert.deepEqual(fehler, [], 'Keine Browserfehler')
          assert.deepEqual(abgefangen.map(String), [], 'Ansehen und Einstellen fragt keinen Anbieter')
        } finally { await context.close() }
      }
    })

    test(`${name}: Der Sprung zum Auslöser ist mit dem Fokus fertig und läuft beim Öffnen nicht nach`, async () => {
      const { context, page, fehler } = await oeffnen(name, { breite: 1280, hoehe: 420 })
      try {
        for (const key of ['fluege', 'unterkunft', 'mietwagen', 'verbindungen'] as const) {
          await reiter(page, key)
          const lage = await suchbereich(page, key).locator('.sl-ausloeser').evaluate(async (el: HTMLElement) => {
            window.scrollTo({ top: 0, behavior: 'instant' })
            const vorher = scrollY
            el.focus()
            // WebKit springt erst im nächsten Bild; ein weicher Scroll wäre nach zwei Bildern noch weit vom Ziel.
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
            const sofort = scrollY
            await new Promise(r => setTimeout(r, 600))
            return { vorher, sofort, spaeter: scrollY }
          })
          assert.notEqual(lage.spaeter, lage.vorher, `${key}: der Auslöser lag ausserhalb des Bildes`)
          assert.equal(lage.sofort, lage.spaeter, `${key}: nach dem Fokus läuft kein Scroll mehr`)
        }
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Angabenfenster mit Escape, Klick daneben, Tab, Shift+Tab, Übernehmen und Reiterwechsel`, async () => {
      for (const breite of [390, 1280]) {
        const { context, page, fehler } = await oeffnen(name, { breite, hoehe: breite === 390 ? 844 : 680 })
        try {
          for (const key of ['fluege', 'unterkunft', 'mietwagen', 'verbindungen'] as const) {
            await reiter(page, key)
            const suche = suchbereich(page, key), ausloeser = suche.locator('.sl-ausloeser'), fenster = suche.locator('.sl-flaeche')
            const auf = async () => { await ausloeser.click(); await fenster.waitFor() }
            assert.equal(await ausloeser.getAttribute('aria-expanded'), 'false')
            await auf()
            assert.equal(await ausloeser.getAttribute('aria-expanded'), 'true')
            assert.equal(await ausloeser.getAttribute('aria-controls'), await fenster.getAttribute('id'))
            assert.ok(await fenster.getAttribute('aria-label'))

            // Tab läuft durch das Fenster und danach zur Suche; Shift+Tab aus dem Fenster führt zum Auslöser.
            const elemente = fenster.locator('button,input,select')
            await page.keyboard.press('Tab')
            assert.equal(await hatFokus(elemente.first()), true, `${key}: erster Tab`)
            await page.keyboard.press('Shift+Tab')
            assert.equal(await hatFokus(ausloeser), true, `${key}: Shift+Tab zum Auslöser`)
            assert.equal(await fenster.count(), 1, `${key}: der Auslöser gehört zum Fenster`)
            await page.keyboard.press('Shift+Tab')
            assert.equal(await fenster.count(), 0, `${key}: Shift+Tab hinaus schliesst`)
            await auf()
            await elemente.last().focus(); await page.keyboard.press('Tab')
            assert.deepEqual([await fenster.count(), await hatFokus(suche.locator('button.org-go'))], [0, true], `${key}: Tab hinaus schliesst und erreicht die Suche`)

            await auf()
            await elemente.first().focus(); await page.keyboard.press('Escape')
            assert.deepEqual([await fenster.count(), await hatFokus(ausloeser)], [0, true], `${key}: Escape`)
            await auf()
            await taste(fenster, 'Übernehmen').click()
            assert.deepEqual([await fenster.count(), await hatFokus(ausloeser)], [0, true], `${key}: Übernehmen`)
            await auf()
            await suche.locator('h2').first().click()
            assert.equal(await fenster.count(), 0, `${key}: Klick daneben`)

            await auf()
            const anderer = key === 'fluege' ? 'aktivitaeten' : 'fluege'
            await reiter(page, anderer)
            assert.equal(await page.locator('.sl-flaeche').count(), 0, `${key}: Reiterwechsel schliesst`)
            await reiter(page, key)
            assert.equal(await fenster.count(), 0, `${key}: bleibt nach der Rückkehr zu`)
          }
          assert.deepEqual(fehler, [])
        } finally { await context.close() }
      }
    })

    test(`${name}: Unterkunft trennt offen, null und Anzahl bis zur Stay22-Adresse`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { unterkunft: true })
      try {
        await reiter(page, 'unterkunft')
        const suche = suchbereich(page, 'unterkunft'), ausloeser = suche.locator('.sl-ausloeser'), fenster = suche.locator('.sl-flaeche'), los = suche.locator('button[type="submit"]')
        const gesucht = async () => {
          await los.click()
          await page.locator('iframe.stay22-frame').waitFor()
          const q = new URL((await page.locator('iframe.stay22-frame').getAttribute('src'))!).searchParams
          return ['adults', 'children', 'rooms'].map(k => q.get(k))
        }
        await ausloeser.click()
        assert.deepEqual(await stand(fenster), ['2', '0', '1'])
        await taste(fenster, 'Belegung zurücksetzen').click()
        await ausloeser.click()
        assert.deepEqual(await stand(fenster), ['–', '–', '–'])
        await taste(fenster, 'Erwachsene hinzufügen').click()
        await taste(fenster, 'Zimmer hinzufügen').click()
        assert.deepEqual(await stand(fenster), ['1', '–', '1'], 'Kinder bleiben offen')
        assert.match(await ausloeser.innerText(), /Noch offen: Kinder/)
        await los.click()
        await suche.getByRole('alert').waitFor()
        assert.deepEqual([await page.locator('iframe.stay22-frame').count(), abgefangen.length], [0, 0], 'Offen ist keine Null: keine Suche')

        await taste(fenster, 'Kinder auf 0 setzen').click()
        assert.deepEqual(await stand(fenster), ['1', '0', '1'])
        assert.equal(await hatFokus(taste(fenster, 'Kinder verringern')), true, 'Die Taste behält den Fokus')
        assert.equal(await taste(fenster, 'Kinder verringern').getAttribute('aria-disabled'), 'true')
        assert.match(await ausloeser.innerText(), /1 Erwachsener, 1 Zimmer/)
        assert.deepEqual(await gesucht(), ['1', '0', '1'])

        await ausloeser.click()
        await zaehlenSynchron(fenster, 'Erwachsene hinzufügen', [['2', '0', '1'], ['3', '0', '1']])
        await zaehlenSynchron(fenster, 'Kinder hinzufügen', [['3', '1', '1'], ['3', '2', '1']])
        await taste(fenster, 'Zimmer hinzufügen').click()
        assert.deepEqual(await gesucht(), ['3', '2', '2'])
        await ausloeser.click()
        await zaehlenSynchron(fenster, 'Kinder verringern', [['3', '1', '2'], ['3', '0', '2']])
        assert.deepEqual(await gesucht(), ['3', '0', '2'], 'Zurück auf null bleibt eine ausdrückliche Null')

        // Grenzen: höchstens 9 Erwachsene, 8 Kinder und ein Zimmer je Erwachsenen bis 8.
        await ausloeser.click()
        const grenzen: string[] = []
        for (const [zaehler, richtung] of [['Erwachsene', 'hinzufügen'], ['Kinder', 'hinzufügen'], ['Zimmer', 'hinzufügen'], ['Zimmer', 'verringern'], ['Kinder', 'verringern'], ['Erwachsene', 'verringern']] as const) {
          const knopf = taste(fenster, `${zaehler} ${richtung}`)
          let schritte = 0
          while (await knopf.getAttribute('aria-disabled') !== 'true') { await knopf.click(); assert.ok(++schritte < 60, `${zaehler} ohne Grenze`) }
          const vorher = await stand(fenster)
          await knopf.click({ force: true })
          assert.deepEqual(await stand(fenster), vorher, `${zaehler}: an der Grenze ändert sich nichts`)
          grenzen.push(await fenster.getByRole('group', { name: zaehler, exact: true }).locator('output').innerText())
        }
        assert.deepEqual(grenzen, ['9', '8', '8', '1', '0', '1'])
        await page.keyboard.press('Escape')
        await fenster.waitFor({ state: 'hidden' })
        await ausloeser.click()
        await taste(fenster, 'Belegung zurücksetzen').click()
        await ausloeser.click()
        assert.deepEqual(await stand(fenster), ['–', '–', '–'], 'Zurücksetzen macht die Belegung wieder offen')
        assert.ok(abgefangen.every(url => url.origin === 'https://www.stay22.com'), String(abgefangen))
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Unterkunft zählt zwei rasche native Klicks ohne Zwischenstand`, async () => {
      const { context, page, fehler } = await oeffnen(name)
      try {
        await reiter(page, 'unterkunft')
        const suche = suchbereich(page, 'unterkunft'), ausloeser = suche.locator('.sl-ausloeser'), fenster = suche.locator('.sl-flaeche')
        await ausloeser.click()
        await taste(fenster, 'Erwachsene verringern').click()
        assert.deepEqual(await stand(fenster), ['1', '0', '1'])
        await raschKlicken(fenster, 'Erwachsene hinzufügen', 2)
        await raschKlicken(fenster, 'Kinder hinzufügen', 2)
        await fenster.locator('output').nth(0).filter({ hasText: /^3$/ }).waitFor()
        await fenster.locator('output').nth(1).filter({ hasText: /^2$/ }).waitFor()
        assert.deepEqual(await stand(fenster), ['3', '2', '1'], 'Zwei rasche native Klicks zählen beide Schritte')
        await raschKlicken(fenster, 'Kinder verringern', 2)
        await fenster.locator('output').nth(1).filter({ hasText: /^0$/ }).waitFor()
        assert.deepEqual(await stand(fenster), ['3', '0', '1'], 'Rasche native Minus-Klicks zählen beide Schritte')
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Flüge übergeben Erwachsene, Kinder, Babys und Klasse unverändert`, async () => {
      const booking = await oeffnen(name)
      try {
        const { page } = booking, suche = suchbereich(page, 'fluege'), fenster = suche.locator('.sl-flaeche')
        const ziel = async () => new URL(await suche.locator('input[name="url"]').inputValue()).searchParams
        await suche.locator('input[name="url"]').waitFor({ state: 'attached' })
        await suche.locator('.sl-ausloeser').click()
        assert.deepEqual(await stand(fenster), ['2'], 'Vorschlag aus der Personenzahl der Reise; keine erfundene Aufteilung')
        assert.equal((await ziel()).get('adults'), '2')
        await druecken(fenster, 'Erwachsene hinzufügen', 10)
        assert.deepEqual([await stand(fenster), (await ziel()).get('adults')], [['9'], '9'])
        await druecken(fenster, 'Erwachsene verringern', 12)
        await taste(fenster, 'Business').click()
        const q = await ziel()
        assert.deepEqual([await stand(fenster), q.get('adults'), q.get('cabinClass')], [['1'], '1', 'BUSINESS'])
        assert.deepEqual([booking.fehler, booking.abgefangen], [[], []])
      } finally { await booking.context.close() }

      const vergleich = await oeffnen(name, { rahmen: true })
      try {
        const { page } = vergleich, suche = suchbereich(page, 'fluege'), ausloeser = suche.locator('.sl-ausloeser'), fenster = suche.locator('.sl-flaeche')
        const personen = async () => {
          await taste(fenster, 'Übernehmen').click()
          await suche.locator('button.org-go').click()
          const rahmen = suche.locator('.flug-frame-host iframe')
          await rahmen.waitFor()
          const wert = /[A-Z]{3}\d{4}([wcf]?)(\d+)$/.exec(new URL((await rahmen.getAttribute('src'))!).searchParams.get('flightSearch')!)
          await ausloeser.click()
          return wert ? wert[1]! + wert[2]! : null
        }
        await ausloeser.click()
        assert.deepEqual(await stand(fenster), ['2', '0', '0'])
        assert.equal(await personen(), '2')
        await taste(fenster, 'Kinder hinzufügen').click(); await taste(fenster, 'Babys hinzufügen').click()
        await taste(fenster, 'Business').click()
        assert.equal(await personen(), 'c211', 'Erwachsene, Kinder, Babys in der Reihenfolge des Vertrags')
        await taste(fenster, 'Kinder verringern').click()
        assert.deepEqual(await stand(fenster), ['2', '0', '1'])
        assert.equal(await personen(), 'c201', 'Die Null der Kinder bleibt neben dem Baby erhalten')
        await druecken(fenster, 'Babys hinzufügen', 4)
        assert.deepEqual(await stand(fenster), ['2', '0', '2'], 'Höchstens ein Baby pro Erwachsenen')
        await druecken(fenster, 'Erwachsene verringern')
        assert.deepEqual(await stand(fenster), ['2', '0', '2'], 'Erwachsene nicht unter die Zahl der Babys')
        await druecken(fenster, 'Kinder hinzufügen', 10)
        assert.deepEqual(await stand(fenster), ['2', '5', '2'], 'Zusammen höchstens neun')
        for (const zaehler of ['Erwachsene', 'Kinder', 'Babys']) assert.equal(await taste(fenster, `${zaehler} hinzufügen`).getAttribute('aria-disabled'), 'true')
        assert.equal(await personen(), 'c252')
        assert.ok(vergleich.abgefangen.every(url => url.origin === ANBIETER_RAHMEN), String(vergleich.abgefangen))
        assert.deepEqual(vergleich.fehler, [])
      } finally { await vergleich.context.close() }
    })

    test(`${name}: vier Kabinenklassen bleiben wählbar, sichtbar und ohne Suche vor «Suchen»`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name, { rahmen: true, breite: 390, hoehe: 844, thema: 'dark' })
      try {
        const suche = suchbereich(page, 'fluege'), ausloeser = suche.locator('.sl-ausloeser'), fenster = suche.locator('.sl-flaeche')
        const klassen = ['Economy', 'Premium Economy', 'Business', 'First Class'] as const
        const codes = { Economy: '2', 'Premium Economy': 'w2', Business: 'c2', 'First Class': 'f2' } as const
        await ausloeser.click()
        await fenster.waitFor()
        assert.deepEqual(await fenster.getByRole('group', { name: 'Reiseklasse' }).getByRole('button').allInnerTexts(), [...klassen])
        assert.equal(await fenster.getByRole('button', { name: 'Economy', exact: true }).getAttribute('aria-pressed'), 'true')
        assert.match(await ausloeser.innerText(), /Economy/)
        for (const klasse of klassen) {
          await fenster.getByRole('button', { name: klasse, exact: true }).click()
          assert.equal(await page.locator('iframe.flug-frame').count(), 0, `${klasse}: Klasse allein sucht nicht`)
          assert.match(await ausloeser.innerText(), new RegExp(klasse.replace(' ', '\\s')))
        }
        await fenster.getByRole('button', { name: 'Premium Economy', exact: true }).focus()
        await page.keyboard.press('Enter')
        await taste(fenster, 'Übernehmen').click()
        assert.equal(await page.locator('iframe.flug-frame').count(), 0, 'Übernehmen sucht nicht')
        await suche.locator('button.org-go').click()
        const rahmen = suche.locator('.flug-frame-host iframe')
        await rahmen.waitFor()
        assert.match(new URL((await rahmen.getAttribute('src'))!).searchParams.get('flightSearch')!, /w2$/)
        assert.match(await suche.getByRole('region', { name: 'Deine Flugangebote' }).innerText(), /Premium Economy/)
        await ausloeser.click()
        await fenster.waitFor()
        await fenster.getByRole('button', { name: 'First Class', exact: true }).click()
        await taste(fenster, 'Übernehmen').click()
        assert.match(await suche.getByRole('status').filter({ hasText: 'Suche geändert' }).innerText(), /Suche geändert/)
        assert.match(new URL((await rahmen.getAttribute('src'))!).searchParams.get('flightSearch')!, /w2$/, 'ohne Aktualisieren bleibt die letzte Suche')
        await suche.locator('button.org-go').click()
        await rahmen.waitFor()
        assert.match(new URL((await rahmen.getAttribute('src'))!).searchParams.get('flightSearch')!, /f2$/)
        assert.match(await suche.getByRole('region', { name: 'Deine Flugangebote' }).innerText(), /First Class/)
        for (const klasse of ['Economy', 'Business'] as const) {
          await ausloeser.click()
          await fenster.waitFor()
          await fenster.getByRole('button', { name: klasse, exact: true }).click()
          await taste(fenster, 'Übernehmen').click()
          await suche.locator('button.org-go').click()
          await rahmen.waitFor()
          assert.match(new URL((await rahmen.getAttribute('src'))!).searchParams.get('flightSearch')!, new RegExp(codes[klasse] + '$'))
          assert.match(await suche.getByRole('region', { name: 'Deine Flugangebote' }).innerText(), new RegExp(klasse))
        }
        assert.ok(abgefangen.every(url => url.origin === ANBIETER_RAHMEN), String(abgefangen))
        assert.deepEqual(fehler, [])
      } finally { await context.close() }
    })

    test(`${name}: Verbindungen und Mietwagen übergeben Personenzahl und Alter unverändert`, async () => {
      const { context, page, abgefangen, fehler } = await oeffnen(name)
      try {
        const anfragen = (pfad: string) => server.anfragen.filter(a => a.pfad === pfad).map(a => a.koerper)
        server.anfragen.length = 0
        await reiter(page, 'verbindungen')
        const verbindung = suchbereich(page, 'verbindungen'), fenster = verbindung.locator('.sl-flaeche')
        const suchen = async () => {
          await taste(fenster, 'Übernehmen').click()
          await verbindung.locator('button.org-go').click()
          await verbindung.locator('[data-vergleich-personen]').waitFor()
          return verbindung.locator('[data-vergleich-personen]').getAttribute('data-vergleich-personen')
        }
        await verbindung.locator('.sl-ausloeser').click()
        assert.deepEqual(await stand(fenster), ['2'])
        await taste(fenster, 'Reisende hinzufügen').click()
        assert.equal(await suchen(), '3')
        await verbindung.locator('.sl-ausloeser').click()
        await druecken(fenster, 'Reisende hinzufügen', 9)
        assert.deepEqual(await stand(fenster), ['9'])
        assert.equal(await suchen(), '9')
        await verbindung.locator('.sl-ausloeser').click()
        await druecken(fenster, 'Reisende verringern', 11)
        assert.deepEqual(await stand(fenster), ['1'])
        assert.equal(await suchen(), '1')

        await reiter(page, 'mietwagen')
        const wagen = suchbereich(page, 'mietwagen'), angaben = wagen.locator('.sl-flaeche'), alter = angaben.locator('input[type="number"]')
        const suchrufe = () => anfragen('/api/rental-cars/discovercars').filter(k => k.action === 'search') as { search: { age: number; pickupTime: string } }[]
        await wagen.getByRole('combobox').first().fill('Phuket'); await wagen.getByRole('option').first().click()
        assert.match(await wagen.locator('.sl-ausloeser').innerText(), /Alter offen/)
        await wagen.locator('button.org-go').click()
        await wagen.getByRole('alert').waitFor()
        await angaben.waitFor()
        assert.deepEqual([await alter.inputValue(), await alter.getAttribute('min'), await alter.getAttribute('max'), suchrufe().length], ['', '18', '99', 0], 'Kein angenommenes Alter')
        const land = angaben.getByLabel('Wohnsitzland', { exact: false }).first()
        await land.selectOption('CH')
        for (const [wert, erlaubt] of [['17', false], ['18', true], ['99', true], ['100', false]] as const) {
          if (!await angaben.count()) await wagen.locator('.sl-ausloeser').click()
          await alter.fill(wert)
          await taste(angaben, 'Übernehmen').click()
          const vorher = suchrufe().length
          await wagen.locator('button.org-go').click()
          await (erlaubt ? wagen.locator('article').first() : wagen.getByRole('alert')).waitFor()
          assert.equal(suchrufe().length, vorher + (erlaubt ? 1 : 0), `Alter ${wert}`)
          if (erlaubt) assert.equal(suchrufe().at(-1)!.search.age, Number(wert))
        }
        // Nur Kartenkacheln der Streckenkarte, auch sie abgefangen; kein Anbieter.
        assert.deepEqual([fehler, abgefangen.filter(url => url.host !== 'tile.openstreetmap.org').map(String)], [[], []])
      } finally { await context.close() }
    })
  }
})
