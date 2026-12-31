import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import type { Browser, Page } from 'playwright'

import { kontoAttrappe, kuenftigeReise, motorStarten, SPEICHER, werkbankServer } from '@/lib/trips/organisieren/browser-werkbank'
import type { Trip } from '@/types/trips'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

let browser: Browser
let server: Awaited<ReturnType<typeof werkbankServer>>
before(async () => {
  const [css, js] = await Promise.all([projektCss(), bundeln(false, undefined, [kontoAttrappe])])
  const html = dokument(css, js)
  server = await werkbankServer(() => html)
  browser = await motorStarten('chromium')
}, { timeout: 120_000 })
after(async () => {
  await browser?.close()
  await server?.schliessen()
})

async function oeffnen(breite: number, { query = '', thema = 'light', schrift = 16, titel = 'Panama' } = {}) {
  const page = await browser.newPage({ viewport: { width: breite, height: 844 }, locale: 'de-CH', reducedMotion: 'reduce' })
  page.setDefaultTimeout(8000)
  const fremd: string[] = []
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === server.origin) return route.continue()
    fremd.push(url.host)
    return route.abort()
  })
  await page.addInitScript(({ key, trip, thema, schrift }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    if (schrift !== 16) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = `${schrift}px` })
  }, { key: SPEICHER, trip: { ...kuenftigeReise(), title: titel }, thema, schrift })
  await page.goto(`${server.origin}/reisen/trip-white-mint${query}`)
  await page.locator('[data-workspace-kopf]').waitFor()
  return { page, fremd }
}

/** Einspaltig stehen Übersicht, Vorbereitung und Einreise nicht in der unteren Leiste, sondern in Tagesleiste und Titelkarte. */
const wechsel = async (page: Page, breite: number, name: string) => {
  const nav = page.locator(`[data-workspace-mode-nav="${breite < 1024 ? 'mobile' : 'sidebar'}"]`).getByRole('button', { name, exact: true })
  if (await nav.count()) return nav.click()
  if (await page.locator('[data-reise-leiste]').count() === 0) await page.locator('[data-workspace-mode-nav="mobile"]').getByRole('button', { name: 'Reiseplan', exact: true }).click()
  if (name === 'Übersicht') return page.locator('[data-reise-leiste]').getByRole('button', { name, exact: true }).click()
  await page.locator('.reise-titel .reiseoptionen-knopf').click()
  await page.locator('.reiseoptionen-feld').getByRole('button', { name, exact: true }).click()
}
const passt = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const reiseLesen = async (page: Page): Promise<Trip> => JSON.parse(await page.evaluate((key) => localStorage.getItem(key)!, SPEICHER))

test('Jede Regel in reise-stil.css steht unter data-reise-stil', () => {
  const css = readFileSync('components/workspace/reise-stil.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const selektoren = [...css.matchAll(/([^{}]+)\{/g)].map((treffer) => treffer[1]!.trim()).filter((selektor) => !selektor.startsWith('@'))
  assert.ok(selektoren.length > 30)
  for (const selektor of selektoren) {
    for (const teil of selektor.split(/,(?![^(]*\))/)) assert.match(teil, /\[data-reise-stil/, teil.trim())
  }
})

for (const breite of [1440, 390]) {
  test(`Der neue Stil gilt nur in Übersicht und Reiseplan · ${breite}`, { timeout: 60_000 }, async () => {
    const { page, fremd } = await oeffnen(breite)
    try {
      for (const [name, stil, kopf] of [
        ['Reiseplan', 'plan', '.reise-titel'], ['Organisieren', null, '.reisekopf'], ['Vorbereitung', null, '.trip-bar'],
        ['Einreise & Visum', null, '.trip-bar'], ['Übersicht', 'uebersicht', '.reise-titel'],
      ] as const) {
        await wechsel(page, breite, name)
        await page.locator(kopf).waitFor()
        assert.equal(await page.locator('[data-unified-workspace]').getAttribute('data-reise-stil'), stil, name)
        assert.equal(await page.locator('[data-workspace-kopf]').count(), 1)
        assert.equal(await passt(page), true, name)
      }
      assert.equal(await page.locator('.reise-titel img').count(), 0)
      assert.deepEqual(fremd, [], 'keine Anfrage an fremde Dienste')
    } finally { await page.close() }
  })

  test(`Entwurf überlebt den Wechsel; Anlegen, Bearbeiten, Verschieben und Löschen werden gespeichert · ${breite}`, { timeout: 60_000 }, async () => {
    const { page } = await oeffnen(breite, { query: '?ansicht=plan' })
    try {
      const editor = page.locator('[data-planpunkt-editor]')
      const titel = editor.locator('input[type="text"], input:not([type])').first()
      const punkt = async (name: string) => {
        const trip = await reiseLesen(page)
        return [...trip.days.flatMap((tag) => tag.items), ...trip.ohneTag].filter((eintrag) => eintrag.title === name)
      }
      const gespeichert = (name: string, da = true) => page.waitForFunction(([key, text, soll]) => localStorage.getItem(key as string)!.includes(text as string) === soll, [SPEICHER, name, da] as const)
      const aktion = async (name: string, was: string) => {
        await page.getByRole('button', { name: `${name}: Aktionen` }).click()
        await page.getByRole('button', { name: `${name} ${was}` }).click()
      }

      await page.locator('[data-plan-hinzufuegen]').first().click()
      await page.getByText('Notiz', { exact: true }).first().click()
      await titel.fill('Entwurf bleibt')
      await wechsel(page, breite, 'Übersicht')
      await page.locator('[data-routenkarten]').waitFor()
      await wechsel(page, breite, 'Reiseplan')
      assert.equal(await titel.inputValue(), 'Entwurf bleibt')
      await editor.locator('button[type="submit"]').click()
      await gespeichert('Entwurf bleibt')

      const [neu] = await punkt('Entwurf bleibt')
      if (neu!.dayId) await page.goto(`${server.origin}/reisen/trip-white-mint?ansicht=plan&tag=${neu!.dayId}`)
      await aktion('Entwurf bleibt', 'bearbeiten')
      await titel.fill('Neuer Name')
      await editor.locator('button[type="submit"]').click()
      await gespeichert('Neuer Name')

      await aktion('Neuer Name', 'verschieben')
      const wahl = page.locator('[data-plan-verschieben]')
      await wahl.locator('select').selectOption({ index: 1 })
      await wahl.getByRole('button', { name: /Verschieben|Einplanen/ }).click()
      await page.waitForFunction(([key, tag]) => {
        const trip = JSON.parse(localStorage.getItem(key!)!)
        return trip.days.some((d: { id: string; items: { title: string }[] }) => d.id !== tag && d.items.some((i) => i.title === 'Neuer Name'))
      }, [SPEICHER, neu!.dayId] as const)

      const [verschoben] = await punkt('Neuer Name')
      await page.goto(`${server.origin}/reisen/trip-white-mint?ansicht=plan&tag=${verschoben!.dayId}`)
      await aktion('Neuer Name', 'löschen')
      await page.locator('[data-plan-entfernen-frage]').getByRole('button', { name: 'Löschen' }).click()
      await gespeichert('Neuer Name', false)
    } finally { await page.close() }
  })
}

test('Reiseoptionen: per Tastatur öffnen, im Bild bleiben, mit Escape schliessen', { timeout: 60_000 }, async () => {
  for (const breite of [320, 390, 1440]) {
    const { page } = await oeffnen(breite)
    try {
      const knopf = page.locator('.reise-titel .reiseoptionen-knopf')
      await page.locator('.reise-titel .reise-aendern-knopf').focus()
      await page.keyboard.press('Tab')
      assert.equal(await knopf.evaluate((el) => el === document.activeElement && el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth) > 0), true)
      await page.keyboard.press('Enter')
      const feld = await page.locator('.reiseoptionen-feld').boundingBox()
      assert.ok(feld && feld.x >= 0 && feld.x + feld.width <= breite, `${breite}: Menü im Bild`)
      assert.equal(await passt(page), true, `${breite}: kein seitliches Scrollen`)
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('[data-reiseoptionen]').evaluate((el) => (el as HTMLDetailsElement).open), false)
      assert.equal(await knopf.evaluate((el) => el === document.activeElement), true)
    } finally { await page.close() }
  }
})

test('200 % Schrift und langer Reisename: kein seitliches Scrollen, nichts abgeschnitten', { timeout: 90_000 }, async () => {
  const titel = 'Unsere lange Sommerreise mit Donaudampfschifffahrtsgesellschaftskapitän'
  for (const breite of [320, 390, 900, 1440]) for (const query of ['', '?ansicht=plan']) {
    const { page } = await oeffnen(breite, { query, schrift: 32, thema: 'dark', titel })
    try {
      assert.equal(await passt(page), true, `${breite}${query}`)
      const raus = await page.locator('.reise-titel').evaluate((kopf) => [...kopf.querySelectorAll<HTMLElement>('h1, li, dd, button, summary, .reise-titel-phase')]
        .filter((el) => el.getClientRects().length && (el.getBoundingClientRect().right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)).map((el) => el.textContent))
      assert.deepEqual(raus, [], `${breite}${query}`)
    } finally { await page.close() }
  }
})

/** Schriften fallen je Rechner anders breit aus. Etwas mehr Laufweite prüft dieselbe Grenze überall. */
test('200 % Schrift, breitere Zeichen: Titelkarte und geöffnetes Menü bleiben ganz lesbar und bedienbar', { timeout: 90_000 }, async () => {
  for (const breite of [320, 390]) for (const query of ['', '?ansicht=plan']) for (const laufweite of ['0', '.08em']) {
    const { page } = await oeffnen(breite, { query, schrift: 32, thema: 'dark', titel: 'Unsere lange Sommerreise mit Donaudampfschifffahrtsgesellschaftskapitän' })
    const wo = `${breite}${query} ${laufweite}`
    try {
      await page.addStyleTag({ content: `.reise-titel * { letter-spacing: ${laufweite} !important }` })
      const abgeschnitten = () => page.locator('.reise-titel').evaluate((kopf) => [...kopf.querySelectorAll<HTMLElement>('h1, li, dd, button, summary, .reise-titel-phase, .reiseoptionen-feld')]
        .filter((el) => { const r = el.getBoundingClientRect(); return el.getClientRects().length && (r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1) }).map((el) => el.textContent))
      assert.deepEqual(await abgeschnitten(), [], wo)
      const knopf = page.locator('.reise-titel .reiseoptionen-knopf')
      const imFokus = () => knopf.evaluate((el) => el === document.activeElement && el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth) > 0)
      const offen = () => page.locator('[data-reiseoptionen]').evaluate((el) => (el as HTMLDetailsElement).open)
      await page.locator('.reise-titel .reise-aendern-knopf').focus()
      await page.keyboard.press('Tab')
      assert.equal(await imFokus(), true, `${wo}: Fokus sichtbar`)
      await page.keyboard.press('Enter')
      assert.equal(await offen(), true, wo)
      assert.deepEqual(await abgeschnitten(), [], `${wo}: Menü offen`)
      assert.equal(await passt(page), true, `${wo}: Menü offen, kein seitliches Scrollen`)
      const eintraege = page.locator('.reiseoptionen-feld button')
      const anzahl = await eintraege.count()
      assert.ok(anzahl >= 4, `${wo}: ${anzahl} Einträge`)
      for (let i = 0; i < anzahl; i++) {
        await page.keyboard.press('Tab')
        // Im Fokus liegt der Eintrag frei: weder die Leiste oben noch die Navigation unten verdeckt ihn.
        const lage = await eintraege.nth(i).evaluate((el) => {
          const r = el.getBoundingClientRect()
          const frei = [r.top + 4, r.bottom - 4].every((y) => el.contains(document.elementFromPoint(r.left + r.width / 2, y)))
          return { fokus: el === document.activeElement, frei }
        })
        assert.deepEqual(lage, { fokus: true, frei: true }, `${wo}: ${await eintraege.nth(i).textContent()}`)
      }
      // Letzter Eintrag ist «Reise löschen»: Die Rückfrage passt auch, und Escape führt erst zu ihm zurück, dann zum Knopf.
      await page.keyboard.press('Enter')
      await page.getByRole('button', { name: 'Behalten' }).waitFor()
      assert.deepEqual(await abgeschnitten(), [], `${wo}: Rückfrage`)
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => document.activeElement?.textContent === 'Reise löschen')
      assert.equal(await offen(), true, wo)
      await page.keyboard.press('Escape')
      assert.equal(await offen(), false, `${wo}: Escape schliesst`)
      assert.equal(await imFokus(), true, `${wo}: Fokus zurück`)
    } finally { await page.close() }
  }
})

test('200 % Schrift: Tag, Einträge und Verschiebe-Vorschau sind ganze Wörter breit und nicht abgeschnitten', { timeout: 60_000 }, async () => {
  for (const breite of [320, 390]) {
    const { page } = await oeffnen(breite, { query: '?ansicht=plan', schrift: 32 })
    try {
      const ziel = await page.evaluate((key) => {
        const trip = JSON.parse(localStorage.getItem(key)!)
        const [punkt] = trip.ohneTag.length ? trip.ohneTag : trip.days.flatMap((t: { items: unknown[] }) => t.items)
        const tag = trip.days[2]
        tag.items = [{ ...punkt, id: 'grosse-schrift', kind: 'activity', dayId: tag.id, stageId: tag.stageId ?? null, title: 'Abendessen im Viertel', note: 'Früh hingehen, weniger Leute', startTime: '19:00' }]
        localStorage.setItem(key, JSON.stringify(trip))
        return tag.id as string
      }, SPEICHER)
      await page.goto(`${server.origin}/reisen/trip-white-mint?ansicht=plan&tag=${ziel}`)
      const eintrag = page.locator('[data-plan-punkt="grosse-schrift"]')
      const vorher = await reiseLesen(page)
      // Das längste Wort des Titels steht in einer Zeile. Früher lief er Buchstabe für Buchstabe nach unten.
      assert.ok(await eintrag.locator('strong').first().evaluate((el) => el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) * 3.1), `${breite}: Titel lesbar`)
      await page.getByRole('button', { name: 'Abendessen im Viertel: Aktionen' }).click()
      await page.getByRole('button', { name: 'Abendessen im Viertel verschieben' }).click()
      const wahl = page.locator('[data-plan-verschieben]')
      await wahl.locator('select').selectOption({ index: 1 })
      await wahl.locator('dl').waitFor()
      const raus = await eintrag.evaluate((el) => {
        const rand = el.lastElementChild!.getBoundingClientRect()
        return [...el.querySelectorAll<HTMLElement>('strong, span, dl, dt, dd, p, button, select')]
          .filter((teil) => teil.getClientRects().length && !teil.classList.contains('sr-only') && teil.getBoundingClientRect().right > rand.right + 1).map((teil) => teil.textContent)
      })
      assert.deepEqual(raus, [], `${breite}`)
      assert.equal(await passt(page), true, `${breite}`)
      assert.deepEqual(await reiseLesen(page), vorher, 'die Vorschau speichert nichts')
    } finally { await page.close() }
  }
})

test('200 % Schrift: In der Übersicht steht der Text der Schritte unter dem Symbol und nutzt die ganze Karte', { timeout: 60_000 }, async () => {
  for (const breite of [320, 390]) {
    const { page } = await oeffnen(breite, { schrift: 32 })
    try {
      const schritte = await page.locator('.reise-schritt').evaluateAll((karten) => karten.map((karte) => {
        const stil = getComputedStyle(karte)
        const innen = karte.clientWidth - parseFloat(stil.paddingLeft) - parseFloat(stil.paddingRight)
        return { anteil: karte.querySelector('h3')!.parentElement!.getBoundingClientRect().width / innen, trennung: getComputedStyle(karte.querySelector('h3')!).hyphens }
      }))
      assert.ok(schritte.length > 0)
      for (const { anteil, trennung } of schritte) assert.ok(anteil > 0.98 && trennung === 'auto', `${breite}: ${anteil} ${trennung}`)
      assert.equal(await passt(page), true, `${breite}`)
    } finally { await page.close() }
  }
})
