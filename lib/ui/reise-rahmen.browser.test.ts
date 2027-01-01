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

/** Die gemeinsame Testreise mit Positionen, damit es eine Karte gibt. */
function mitOrten(): Trip {
  const reise = kuenftigeReise()
  const orte = [[13.75, 100.5], [12.05, 102.3], [7.88, 98.39]] as const
  return { ...reise, stages: reise.stages.map((etappe, i) => ({ ...etappe, latitude: orte[i % 3]![0], longitude: orte[i % 3]![1] })) }
}

async function oeffnen(breite: number, { query = '', schrift = 16, hoehe = 844, reise = mitOrten() }: { query?: string; schrift?: number; hoehe?: number; reise?: Trip } = {}) {
  const page = await browser.newPage({ viewport: { width: breite, height: hoehe }, locale: 'de-CH', reducedMotion: 'reduce' })
  page.setDefaultTimeout(8000)
  const fremd: string[] = []
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === server.origin) return route.continue()
    fremd.push(url.host)
    return route.abort()
  })
  await page.addInitScript(({ key, trip, schrift }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
    if (schrift !== 16) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = `${schrift}px` })
  }, { key: SPEICHER, trip: reise, schrift })
  await page.goto(`${server.origin}/reisen/trip-white-mint${query}`)
  await page.locator('[data-workspace-kopf]').waitFor()
  await page.locator('[data-unified-workspace][data-reise-karte]').waitFor()
  return { page, fremd }
}

const lage = (page: Page) => page.locator('[data-unified-workspace]').getAttribute('data-reise-karte')
const passt = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const nav = (page: Page, name: string) => page.locator('[data-workspace-mode-nav]:visible').getByRole('button', { name, exact: true })
const tag = (page: Page) => page.locator('[data-reise-tag]:visible')
const fokussiert = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')

test('Jede Regel für den Inhalt gilt nur in Übersicht und Reiseplan', () => {
  const css = readFileSync('components/workspace/reise-rahmen.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  // Navigation und Tage gehören zur Reise und stehen in jeder Ansicht. Alles andere bleibt unter der Markierung.
  const navigation = /^\.(reise-tag|reise-leiste|reise-tage|workspace-(nav-link|bottom-nav|sidebar|trip-navigation|shell|page \{|page$))/
  const selektoren = [...css.matchAll(/([^{}]+)\{/g)].map((treffer) => treffer[1]!.trim()).filter((selektor) => !selektor.startsWith('@'))
  assert.ok(selektoren.length > 60)
  for (const selektor of selektoren) for (const teil of selektor.split(/,(?![^(]*\))/).map((wert) => wert.trim())) {
    assert.ok(teil.includes('[data-reise-stil') || navigation.test(teil), teil)
  }
})

for (const breite of [900, 1440]) {
  test(`Plan links, Karte rechts über die ganze Höhe · ${breite}`, { timeout: 60_000 }, async () => {
    const { page, fremd } = await oeffnen(breite, { hoehe: 900 })
    try {
      for (const ansicht of ['Übersicht', 'Reiseplan']) {
        if (ansicht === 'Reiseplan') await nav(page, ansicht).click()
        await page.locator('.leaflet-container').waitFor()
        assert.equal(await lage(page), 'neben')
        // Bis ans Ende des Arbeitsbereichs, nicht in den Rahmen der Testseite darunter.
        await page.evaluate(() => window.scrollTo(0, Math.min(700, document.querySelector('.workspace-page')!.getBoundingClientRect().bottom - innerHeight)))
        const mass = await page.evaluate(() => {
          const karte = document.querySelector('[data-reise-kartenfeld]')!.getBoundingClientRect()
          const plan = document.querySelector('[data-unified-workspace] > div')!.getBoundingClientRect()
          const kopf = document.querySelector('.workspace-header')!.getBoundingClientRect()
          const unten = document.querySelector('.workspace-bottom-nav')?.getBoundingClientRect()
          return { oben: karte.top - kopf.bottom, rechts: innerWidth - karte.right, unten: (unten?.height ? unten.top : innerHeight) - karte.bottom, luecke: karte.left - plan.right }
        })
        for (const [name, wert] of Object.entries(mass)) assert.ok(Math.abs(wert) <= 1.5, `${ansicht} ${name}: ${wert}`)
        assert.equal(await page.locator('.leaflet-container').count(), 1, 'eine Karte')
        assert.equal(await nav(page, 'Karte').count(), 0)
        assert.equal(await passt(page), true)
      }
      assert.deepEqual(fremd, [], 'keine Anfrage an fremde Dienste')
    } finally { await page.close() }
  })
}

test('Grosse Schrift, schmale Fläche und Reisen ohne Position: eine Spalte', { timeout: 90_000 }, async () => {
  for (const [breite, schrift, erwartet] of [[1440, 32, 'zu'], [900, 32, 'zu'], [768, 16, 'zu'], [320, 32, 'zu'], [900, 16, 'neben']] as const) {
    const { page } = await oeffnen(breite, { schrift })
    try {
      assert.equal(await lage(page), erwartet, `${breite}/${schrift}`)
      assert.equal(await passt(page), true, `${breite}/${schrift}`)
    } finally { await page.close() }
  }
  const { page } = await oeffnen(1440, { reise: kuenftigeReise() })
  try {
    assert.equal(await lage(page), 'ohne')
    assert.equal(await page.locator('[data-reise-kartenfeld]').count(), 0)
    assert.equal(await nav(page, 'Karte').count(), 0)
    await tag(page).first().click()
    await page.locator('[data-plan-hinzufuegen]').first().waitFor()
  } finally { await page.close() }
})

for (const breite of [1440, 900, 390]) {
  test(`Eine Tagesnavigation: Übersicht → Tag → anderer Tag, mit Adresse und Verlauf · ${breite}`, { timeout: 60_000 }, async () => {
    const { page } = await oeffnen(breite, { hoehe: 900 })
    try {
      const tage = kuenftigeReise().days
      assert.equal(await page.locator('[data-reise-tage]:visible').count(), 1)
      assert.equal(await tag(page).count(), tage.length)
      const namen = await tag(page).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')!))
      assert.ok(namen.every((name, i) => name.startsWith(`Tag ${i + 1}`)), 'Nummer steht unabhängig von der Farbe')
      assert.ok((await tag(page).allInnerTexts()).every((text) => /\d/.test(text)), 'Datum steht unabhängig von der Farbe')
      await tag(page).nth(1).click()
      await page.waitForFunction((id) => new URL(location.href).searchParams.get('tag') === id, tage[1]!.id)
      assert.equal(await tag(page).nth(1).getAttribute('aria-current'), 'date')
      assert.equal(await page.locator('.et-days [data-timeline-tag]').count(), 0, 'keine zweite Tagesleiste im Plan')
      await tag(page).nth(2).click()
      await page.waitForFunction((id) => new URL(location.href).searchParams.get('tag') === id, tage[2]!.id)
      assert.equal(await page.locator('[data-reise-tag]:visible[aria-current="date"]').count(), 1)
      await page.goBack()
      await page.waitForFunction((id) => new URL(location.href).searchParams.get('tag') === id, tage[1]!.id)
      assert.equal(await tag(page).nth(1).getAttribute('aria-current'), 'date')
      assert.equal(await passt(page), true)
    } finally { await page.close() }
  })
}

test('Handy: Plan und Karte wechseln, Entwurf und Scrollposition bleiben, nichts verdeckt', { timeout: 60_000 }, async () => {
  const { page, fremd } = await oeffnen(390, { query: '?ansicht=plan' })
  try {
    assert.deepEqual(await page.locator('.workspace-bottom-nav button').allInnerTexts(), ['Plan', 'Karte', 'Organisieren'])
    assert.equal(await nav(page, 'Reiseplan').getAttribute('aria-current'), 'page')
    await page.locator('[data-reise-leiste]').getByRole('button', { name: 'Übersicht', exact: true }).click()
    await page.locator('[data-reise-bereich]').first().waitFor()
    assert.equal(await nav(page, 'Reiseplan').getAttribute('aria-current'), 'true', 'die Übersicht gehört zum Bereich Plan')
    await nav(page, 'Reiseplan').click()
    await page.locator('[data-plan-hinzufuegen]').first().click()
    await page.getByText('Notiz', { exact: true }).first().click()
    const titel = page.locator('[data-planpunkt-editor]').locator('input[type="text"], input:not([type])').first()
    await titel.fill('Bleibt stehen')
    await page.evaluate(() => window.scrollTo(0, 240))
    await page.waitForTimeout(100)
    const vorher = await page.evaluate(() => scrollY)
    await nav(page, 'Karte').click()
    assert.equal(await lage(page), 'gross')
    assert.equal(await nav(page, 'Karte').getAttribute('aria-current'), 'true')
    assert.equal(await titel.isVisible(), false)
    const mass = await page.evaluate(() => {
      const karte = document.querySelector('[data-reise-kartenfeld]')!.getBoundingClientRect()
      return { oben: karte.top - document.querySelector('.reise-leiste')!.getBoundingClientRect().bottom, unten: document.querySelector('.workspace-bottom-nav')!.getBoundingClientRect().top - karte.bottom }
    })
    assert.ok(Math.abs(mass.oben) <= 1.5 && mass.unten >= -1.5 && mass.unten < 12, JSON.stringify(mass))
    await nav(page, 'Reiseplan').click()
    assert.equal(await lage(page), 'zu')
    assert.equal(await titel.inputValue(), 'Bleibt stehen')
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - vorher) <= 2, 'Scrollposition')
    await nav(page, 'Organisieren').click()
    await page.locator('.reisekopf').waitFor()
    assert.equal(await page.locator('[data-reise-leiste], [data-reise-kartenfeld]').count(), 0, '«Organisieren» bleibt ohne Rahmen')
    await nav(page, 'Karte').click()
    assert.equal(await lage(page), 'gross')
    assert.deepEqual(fremd, [])
  } finally { await page.close() }
})

test('Handy: Fokus landet nie unter der unteren Leiste oder der Tagesleiste', { timeout: 90_000 }, async () => {
  for (const query of ['', '?ansicht=plan']) {
    const { page } = await oeffnen(390, { query })
    try {
      for (let i = 0; i < 60; i += 1) {
        await page.keyboard.press('Tab')
        const verdeckt = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null
          if (!el?.closest('[data-unified-workspace]') || el.closest('.reise-leiste, .leaflet-container')) return null
          const r = el.getBoundingClientRect()
          const oben = document.querySelector('.reise-leiste')!.getBoundingClientRect().bottom
          const unten = document.querySelector('.workspace-bottom-nav')!.getBoundingClientRect().top
          return r.bottom <= oben + 4 || r.top >= unten - 4 ? el.textContent : null
        })
        assert.equal(verdeckt, null, `${query} Tab ${i}`)
      }
    } finally { await page.close() }
  }
})

test('Bereiche: auf und zu mit der Tastatur, Stand bleibt beim Ansichtswechsel, Navigation öffnet sie', { timeout: 60_000 }, async () => {
  const { page } = await oeffnen(1440, { hoehe: 900 })
  try {
    const bereich = (name: string) => page.locator('[data-reise-bereich] h2').getByRole('button', { name, exact: true })
    assert.deepEqual(await page.locator('[data-reise-bereich] h2').allInnerTexts(),
      ['Noch zu erledigen', 'Reservierungen', 'Entdecken', 'Budget', 'Notizen', 'Reiseplan', 'Einreise und Vorbereitung'])
    await bereich('Budget').focus()
    await page.keyboard.press('Enter')
    assert.equal(await bereich('Budget').getAttribute('aria-expanded'), 'false')
    assert.equal(await page.locator('[data-workspace-kosten]').isVisible(), false)
    await nav(page, 'Reiseplan').click()
    await page.locator('[data-trip-atlas]').waitFor()
    await nav(page, 'Übersicht').click()
    assert.equal(await bereich('Budget').getAttribute('aria-expanded'), 'false', 'Stand bleibt')
    await nav(page, 'Reiseplan').click()
    await nav(page, 'Budget').click()
    await page.locator('[data-workspace-kosten]').waitFor()
    assert.equal(await bereich('Budget').getAttribute('aria-expanded'), 'true')
    assert.equal(await fokussiert(page), 'Budget')
    const kopf = await page.locator('.workspace-header').boundingBox()
    const knopf = await bereich('Budget').boundingBox()
    assert.ok(kopf && knopf && knopf.y >= kopf.y + kopf.height && knopf.y < 400, JSON.stringify(knopf))
  } finally { await page.close() }
})

test('Reservierungen, Notizen und Tage führen dorthin, wo bearbeitet wird', { timeout: 60_000 }, async () => {
  const { page } = await oeffnen(1440, { hoehe: 900 })
  try {
    for (const art of ['fluege', 'unterkunft', 'aktivitaeten', 'mietwagen', 'verbindungen']) {
      await page.locator(`[data-reservierung-art="${art}"]`).click()
      await page.locator(`[data-organisieren-suche="${art}"]`).waitFor()
      await page.goBack()
      await page.locator('[data-reise-bereich="reservierungen"]').waitFor()
    }
    await page.locator('[data-notiz-hinzufuegen]').click()
    const editor = page.locator('[data-planpunkt-editor]')
    await editor.locator('input[type="text"], input:not([type])').first().fill('Adapter einpacken')
    await editor.locator('button[type="submit"]').click()
    await page.waitForFunction((key) => localStorage.getItem(key)!.includes('Adapter einpacken'), SPEICHER)
    await nav(page, 'Notizen').click()
    const notiz = page.locator('[data-reise-bereich="notizen"]').getByRole('button', { name: /Adapter einpacken/ })
    await notiz.click()
    await page.waitForFunction(() => new URL(location.href).searchParams.get('ansicht') === 'plan')
    await nav(page, 'Übersicht').click()
    await page.locator('[data-uebersicht-tage] button').nth(1).click()
    await page.waitForFunction((id) => new URL(location.href).searchParams.get('tag') === id, kuenftigeReise().days[1]!.id)
  } finally { await page.close() }
})

test('Vorbereitung und Einreise sind auf dem Handy in zwei Schritten erreichbar', { timeout: 60_000 }, async () => {
  for (const [ziel, modus] of [['vorbereitung', 'vorbereitung'], ['einreise', 'einreise']] as const) {
    const { page } = await oeffnen(320, { query: '?ansicht=plan' })
    try {
      await page.locator('.reise-titel .reiseoptionen-knopf').click()
      await page.locator(`[data-reiseoptionen-weg="${ziel}"]`).click()
      await page.locator(`[data-workspace-modus="${modus}"]`).waitFor()
      assert.equal(new URL(page.url()).searchParams.get('ansicht'), ziel)
    } finally { await page.close() }
  }
})
