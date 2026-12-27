#!/usr/bin/env node
// Isolierter Nachweis für PO-NAV-PLANEN-R1.
// Misst die echte /planen-Seite: eingeklappte Seitenleiste, Hover ohne Layout-Shift,
// Tastatur/Escape/Touch/Mobil, entfernte Trennstriche, Formular und Kontomenü.

import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const basis = process.env.PO_NAV_PLANEN_BASE_URL?.trim() || 'http://localhost:3000'
const aus = process.env.PO_NAV_PLANEN_EVIDENCE_DIR?.trim() || '/tmp/po-nav-planen-r1'
mkdirSync(aus, { recursive: true })

const fehler = []
const messungen = {}

function pruefen(bedingung, text) {
  if (!bedingung) fehler.push(text)
}

async function starten() {
  try {
    return await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  } catch {
    return await chromium.launch({ headless: true, channel: 'chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  }
}

async function oeffnen(browser, optionen) {
  const context = await browser.newContext({
    viewport: { width: optionen.breite, height: optionen.hoehe ?? 900 },
    locale: 'de-CH',
    hasTouch: optionen.touch === true,
  })
  const page = await context.newPage()
  const seitenfehler = []
  page.on('pageerror', (error) => seitenfehler.push(error.message))
  await page.goto(`${basis}/planen`, { waitUntil: 'networkidle', timeout: 60_000 })
  await page.waitForSelector('.workspace-shell', { timeout: 30_000 })
  await page.waitForSelector('form.planen-formular', { timeout: 30_000 })
  return { context, page, seitenfehler }
}

async function leiste(page) {
  return page.evaluate(() => {
    const sidebar = document.querySelector('.workspace-sidebar')
    const inhalt = document.querySelector('.workspace-page')
    const shell = document.querySelector('.workspace-shell')
    const mein = [...document.querySelectorAll('.workspace-kicker')].find((el) => el.textContent?.trim() === 'Mein Bereich')
    const meinGruppe = mein?.closest('.workspace-nav-group')
    const form = document.querySelector('form.planen-formular')
    const status = form?.querySelector('[role="status"]')
    const wohin = [...(form?.querySelectorAll('h2') ?? [])].find((el) => el.textContent?.trim() === 'Wohin geht es?')
    const wohinGruppe = wohin?.closest('section')
    const text = document.body.innerText
    return {
      collapsed: shell?.getAttribute('data-collapsed'),
      sidebarWidth: sidebar?.getBoundingClientRect().width ?? null,
      pageX: inhalt?.getBoundingClientRect().x ?? null,
      meinBorderTop: meinGruppe ? getComputedStyle(meinGruppe).borderTopWidth : null,
      wohinBorderTop: wohinGruppe ? getComputedStyle(wohinGruppe).borderTopWidth : null,
      statusClass: status?.className ?? null,
      statusPrevOfWohin: wohinGruppe?.previousElementSibling?.getAttribute('role') ?? null,
      formHeight: form?.getBoundingClientRect().height ?? null,
      kiSichtbar: /\bKI\b/.test(text),
      jetnityPro: text.includes('Jetnity Pro'),
    }
  })
}

const browser = await starten()

for (const breite of [1440, 1920]) {
  const { context, page, seitenfehler } = await oeffnen(browser, { breite })
  const start = await leiste(page)
  messungen[`start-${breite}`] = start
  pruefen(start.collapsed === 'true', `${breite}: Sidebar startet nicht eingeklappt`)
  pruefen(start.sidebarWidth === 72, `${breite}: Sidebar-Breite ${start.sidebarWidth}, erwartet 72`)
  pruefen(start.pageX === 72, `${breite}: Inhalt beginnt bei ${start.pageX}, erwartet 72`)
  pruefen(start.meinBorderTop === '0px', `${breite}: Trennstrich über «Mein Bereich» ist ${start.meinBorderTop}`)
  pruefen(start.wohinBorderTop === '0px', `${breite}: Trennstrich über «Wohin geht es?» ist ${start.wohinBorderTop}`)
  pruefen(start.statusClass === 'sr-only', `${breite}: Statuselement ist nicht sr-only`)
  pruefen(start.kiSichtbar === false, `${breite}: kundensichtbarer Text enthält «KI»`)
  await page.screenshot({ path: `${aus}/planen-${breite}-eingeklappt.png` })

  const kasten = await page.locator('.workspace-sidebar').boundingBox()
  await page.mouse.move((kasten?.x ?? 0) + 20, (kasten?.y ?? 0) + 40)
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 240)
  const offen = await leiste(page)
  messungen[`hover-${breite}`] = offen
  pruefen(offen.collapsed === 'false', `${breite}: Hover öffnet die Sidebar nicht`)
  pruefen(offen.sidebarWidth === 240, `${breite}: Hover-Breite ${offen.sidebarWidth}`)
  pruefen(offen.pageX === 72, `${breite}: Hover verschiebt den Inhalt auf ${offen.pageX}`)
  await page.screenshot({ path: `${aus}/planen-${breite}-hover.png` })

  await page.mouse.move(breite / 2, 400)
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 72)
  const zu = await leiste(page)
  messungen[`leave-${breite}`] = zu
  pruefen(zu.collapsed === 'true' && zu.sidebarWidth === 72 && zu.pageX === 72, `${breite}: Verlassen schliesst nicht ohne Layout-Shift`)

  await page.locator('summary[aria-label="Kontomenü"]').focus()
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 240)
  pruefen(await page.locator('.workspace-sidebar').evaluate((el) => el.contains(document.activeElement)), `${breite}: Tab erreicht die Sidebar nicht`)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 72)
  pruefen((await leiste(page)).pageX === 72, `${breite}: Escape verschiebt den Inhalt`)

  await page.locator('summary[aria-label="Kontomenü"]').click()
  await page.locator('.workspace-account-panel').waitFor()
  const kontoText = await page.locator('.workspace-account-panel').innerText()
  pruefen(kontoText.includes('Anmelden') || kontoText.includes('Einstellungen'), `${breite}: Kontomenü zeigt keine Kontoziele`)
  pruefen(!/\bKI\b/.test(kontoText), `${breite}: Kontomenü enthält «KI»`)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Reise erstellen' }).click()
  await page.getByRole('alert').first().waitFor({ timeout: 10_000 })
  pruefen(await page.locator('#feld-ziel').count() === 1, `${breite}: Reiseziel-Feld fehlt nach Validierung`)
  pruefen(seitenfehler.length === 0, `${breite}: Seitenfehler ${seitenfehler.join(' | ')}`)
  await context.close()
}

{
  const { context, page, seitenfehler } = await oeffnen(browser, { breite: 1440, touch: true })
  const start = await leiste(page)
  messungen['touch-1440-start'] = start
  const toggle = page.getByRole('button', { name: 'Seitenleiste öffnen' })
  pruefen(await toggle.isVisible(), 'Touch 1440: Öffnen-Knopf fehlt')
  await toggle.tap()
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 240)
  pruefen((await leiste(page)).pageX === 72, 'Touch 1440: Öffnen verschiebt den Inhalt')
  await page.getByRole('button', { name: 'Seitenleiste schliessen' }).tap()
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 72)
  pruefen(seitenfehler.length === 0, `Touch 1440: Seitenfehler ${seitenfehler.join(' | ')}`)
  await page.screenshot({ path: `${aus}/planen-1440-touch.png` })
  await context.close()
}

{
  const { context, page, seitenfehler } = await oeffnen(browser, { breite: 1440 })
  await page.locator('#feld-ziel').fill('Zürich')
  await page.getByRole('option').first().waitFor({ timeout: 15_000 })
  await page.getByRole('option').first().click()
  await page.locator('#feld-abreiseort').fill('Bern')
  await page.getByRole('option').first().waitFor({ timeout: 15_000 })
  await page.getByRole('option').first().click()
  await page.locator('button[aria-label^="Abreise"]').click()
  const tage = page.locator('dialog.reise-kalender button[data-datum]:not([disabled])')
  await tage.nth(2).click()
  await tage.nth(6).click()
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await page.getByRole('button', { name: 'Reise erstellen' }).click()
  await page.waitForURL(/\/reisen\//, { timeout: 30_000 })
  messungen.reiseErstellt = { url: page.url() }
  pruefen(/\/reisen\//.test(page.url()), 'Gastreise wurde nicht erstellt')
  pruefen(seitenfehler.length === 0, `Erstellung: Seitenfehler ${seitenfehler.join(' | ')}`)
  await page.screenshot({ path: `${aus}/reise-erstellt.png` })
  await context.close()
}

{
  const { context, page, seitenfehler } = await oeffnen(browser, { breite: 390, hoehe: 844, touch: true })
  await page.getByRole('button', { name: 'Menü', exact: true }).tap()
  const dialog = page.getByRole('dialog', { name: 'Workspace-Navigation' })
  await dialog.waitFor()
  pruefen(await page.evaluate(() => document.body.style.overflow) === 'hidden', 'Mobil: Scrollsperre fehlt')
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  pruefen(await page.getByRole('button', { name: 'Menü', exact: true }).evaluate((el) => el === document.activeElement), 'Mobil: Fokus kehrt nicht zum Menü zurück')
  pruefen(seitenfehler.length === 0, `Mobil: Seitenfehler ${seitenfehler.join(' | ')}`)
  await page.screenshot({ path: `${aus}/planen-390.png` })
  await context.close()
}

await browser.close()

const bericht = {
  basis,
  ok: fehler.length === 0,
  fehler,
  messungen,
}
writeFileSync(`${aus}/bericht.json`, JSON.stringify(bericht, null, 2))
if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log(JSON.stringify(bericht, null, 2))
