#!/usr/bin/env node
// Browser- und Abnahmematrix fuer WORKSPACE-A-D-INTEGRATION-1.
// Nur localhost. Keine Production, keine echten Provider-Aufrufe, CHF 0.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium, webkit } from 'playwright'

const hier = dirname(fileURLToPath(import.meta.url))
const AUS = join(hier, 'nachweise')
const BILDER = join(AUS, 'bilder')
const BASIS = process.env.WORKSPACE_AD_BASE || 'http://127.0.0.1:3477'
const WEBKIT_BASIS = process.env.WORKSPACE_AD_WEBKIT_BASE || BASIS
const ORIGIN = new URL(BASIS).origin
if (!['localhost', '127.0.0.1'].includes(new URL(BASIS).hostname) || !['localhost', '127.0.0.1'].includes(new URL(WEBKIT_BASIS).hostname)) {
  throw new Error('WORKSPACE-A-D Nachweis ist nur lokal erlaubt.')
}

const THEME_KEY = 'jetnity:workspace-theme:v1'
const REISE_KEY = 'jetnity:reise:v3'
const HELL = 'rgb(242, 247, 244)'
const DUNKEL = 'rgb(17, 21, 20)'
const ZITRUS = 'rgb(223, 244, 122)'
const BREITEN = [1440, 1024, 390, 320]
const THEMEN = ['light', 'dark']
const MOTOREN = ['chromium', 'webkit']
const SCHRIFT_200 = [1440, 390, 320]
const PROVIDER = /stay22\.com|viator\.com|getyourguide\.com|discovercars\.com|travelpayouts|kayak\.com|duffel\.com|booking\.com/i
const BROWSER_ARGS = ['--no-sandbox', '--disable-dev-shm-usage']

mkdirSync(BILDER, { recursive: true })

const JETZT = '2026-06-01T00:00:00.000Z'
function punkt(teil) {
  return {
    dayId: null,
    stageId: null,
    note: null,
    position: 1,
    startsOn: null,
    startsAt: null,
    endsOn: null,
    endsAt: null,
    priceAmount: null,
    priceCurrency: null,
    provider: null,
    externalRef: null,
    bookingUrl: null,
    bookingStatus: 'unconfirmed',
    bookingSource: null,
    bookingConfirmedAt: null,
    mobilityMode: null,
    originPlaceId: null,
    destinationPlaceId: null,
    originName: null,
    destinationName: null,
    connectionRef: null,
    mobilityChanges: null,
    mobilityEvidence: null,
    rentalSupplier: null,
    vehicleClass: null,
    transmission: null,
    rentalEvidence: null,
    ...teil,
  }
}

function integrationsReise() {
  const days = []
  for (let index = 1; index <= 6; index += 1) {
    days.push({
      id: `day-${index}`,
      dayIndex: index,
      dayDate: `2026-06-0${index}`,
      stageId: 'stage-bkk',
      title: null,
      items: [],
    })
  }
  days[0].items = [
    punkt({
      id: 'flug-zrh-bkk',
      kind: 'flight',
      title: 'ZRH–BKK',
      dayId: 'day-1',
      stageId: 'stage-bkk',
      startsOn: '2026-06-01',
      startsAt: '22:10',
      priceAmount: 640,
      priceCurrency: 'CHF',
      bookingStatus: 'booked',
      bookingSource: 'user',
      bookingConfirmedAt: JETZT,
    }),
  ]
  days[1].items = [
    punkt({
      id: 'hotel-bkk',
      kind: 'stay',
      title: 'Hotel Bangkok',
      dayId: 'day-2',
      stageId: 'stage-bkk',
      startsOn: '2026-06-02',
      endsOn: '2026-06-05',
      priceAmount: 200,
      priceCurrency: 'CHF',
    }),
    punkt({
      id: 'tour-bkk',
      kind: 'activity',
      title: 'Altstadt Tour',
      dayId: 'day-2',
      stageId: 'stage-bkk',
      startsOn: '2026-06-02',
    }),
  ]
  days[2].items = [
    punkt({
      id: 'wagen-bkk',
      kind: 'rental_car',
      title: 'Mietwagen Bangkok',
      dayId: 'day-3',
      stageId: 'stage-bkk',
      startsOn: '2026-06-03',
      priceAmount: 90,
      priceCurrency: 'CHF',
    }),
    punkt({
      id: 'zug-bkk',
      kind: 'transfer',
      title: 'Zug zum Pier',
      dayId: 'day-3',
      stageId: 'stage-bkk',
      startsOn: '2026-06-03',
      startsAt: '09:00',
      mobilityMode: 'rail',
      mobilityEvidence: 'user',
    }),
  ]
  return {
    id: 'trip-workspace-ad',
    clientRef: 'trip-workspace-ad',
    title: 'Bangkok Integration',
    origin: 'Zürich',
    originPlaceId: 'geonames:2657896',
    startDate: '2026-06-01',
    endDate: '2026-06-06',
    travellers: 2,
    currency: 'CHF',
    budgetAmount: null,
    status: 'draft',
    pace: 'calm',
    interests: ['culture'],
    travelWish: null,
    dayStageAssignmentMode: 'explicit',
    revision: 1,
    lastMutationId: null,
    stages: [{
      id: 'stage-bkk',
      name: 'Bangkok',
      countryCode: 'TH',
      position: 1,
      arrivalDate: '2026-06-01',
      departureDate: '2026-06-06',
      latitude: 13.75,
      longitude: 100.52,
      placeId: null,
    }],
    days,
    ohneTag: [],
    createdAt: JETZT,
    updatedAt: JETZT,
  }
}

const REISE = integrationsReise()
const REISE_JSON = JSON.stringify(REISE)

const fehler = []
const hinweise = []
const messungen = []
const providerAufrufe = []
const pruefe = (wahr, text) => { if (!wahr) fehler.push(text) }

function rgb(wert) {
  const treffer = String(wert ?? '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  return treffer ? `rgb(${treffer[1]}, ${treffer[2]}, ${treffer[3]})` : String(wert ?? '')
}

async function motorStarten(name) {
  if (name === 'webkit') return webkit.launch({ headless: true })
  try {
    return await chromium.launch({ headless: true, args: BROWSER_ARGS })
  } catch (ursache) {
    if (!String(ursache).includes("Executable doesn't exist")) throw ursache
    return chromium.launch({ headless: true, channel: 'chrome', args: BROWSER_ARGS })
  }
}

function ursprung(motor) {
  return new URL(motor === 'webkit' ? WEBKIT_BASIS : BASIS).origin
}

async function kontext(browser, optionen) {
  const context = await browser.newContext({
    viewport: { width: optionen.breite, height: optionen.hoehe ?? 900 },
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
    hasTouch: optionen.touch === true,
    reducedMotion: 'reduce',
    ignoreHTTPSErrors: true,
  })
  await context.addInitScript(({ thema, reise }) => {
    try {
      localStorage.setItem('jetnity:workspace-theme:v1', thema)
      if (reise) localStorage.setItem('jetnity:reise:v3', reise)
    } catch {
      /* Messung bleibt moeglich. */
    }
  }, { thema: optionen.thema, reise: optionen.reise ? REISE_JSON : null })
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  page.on('request', (request) => {
    if (PROVIDER.test(request.url())) providerAufrufe.push(request.url())
  })
  await page.route(PROVIDER, (route) => route.abort())
  return { context, page }
}

async function lage(page) {
  return page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
    const huelle = document.querySelector('[data-white-mint="home"], .workspace-shell')
    const header = document.querySelector('[data-white-mint="home"] > header, .workspace-header, .workspace-shell header')
    const footer = document.querySelector('[data-white-mint="home"] footer, .workspace-shell footer')
    const sidebar = document.querySelector('.workspace-sidebar')
    const inhalt = document.querySelector('.workspace-page')
    const hero = document.querySelector('.hs-hero')
    const cta = document.querySelector('main form button[type="submit"]')
    const karte = document.querySelector('#reisebeispiel, article.bg-card, .bg-card')
    const lesen = (el) => (el instanceof HTMLElement ? getComputedStyle(el).backgroundColor : null)
    return {
      overflow,
      canvas: huelle instanceof HTMLElement ? getComputedStyle(huelle).backgroundColor : getComputedStyle(document.body).backgroundColor,
      header: lesen(header),
      footer: lesen(footer),
      karte: lesen(karte),
      headerDa: Boolean(header),
      footerDa: Boolean(footer),
      heroHoehe: hero?.getBoundingClientRect().height ?? 0,
      citrus: cta ? getComputedStyle(cta).backgroundColor : '',
      sidebar: sidebar?.getBoundingClientRect().width ?? null,
      inhaltX: inhalt?.getBoundingClientRect().x ?? null,
      collapsed: document.querySelector('.workspace-shell')?.getAttribute('data-collapsed') ?? null,
      titel: document.querySelector('#start-titel, h1')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      text: document.body.innerText,
    }
  })
}

async function schrift200(page) {
  await page.addStyleTag({ content: 'html { font-size: 32px !important }' })
}

async function bild(page, name) {
  await page.screenshot({ path: join(BILDER, `${name}.png`), fullPage: false })
}

async function startseite(browser, motor, thema, breite, gross) {
  const { context, page } = await kontext(browser, { breite, thema })
  const laufzeit = []
  page.on('pageerror', (error) => laufzeit.push(error.message))
  await page.goto(`${ursprung(motor)}/`, { waitUntil: 'networkidle' })
  await page.waitForSelector('#start-titel')
  if (gross) await schrift200(page)
  const sicht = await lage(page)
  const label = `${motor} start ${thema} ${breite}${gross ? ' 200%' : ''}`
  pruefe(sicht.overflow <= 1, `${label}: Ueberlauf ${sicht.overflow}`)
  pruefe(sicht.headerDa && sicht.footerDa, `${label}: Header/Footer fehlen`)
  pruefe(sicht.titel.includes('Deine ganze Reise'), `${label}: H1 ${sicht.titel}`)
  pruefe(sicht.text.includes('Dein Flug ändert sich. Jetnity denkt die Reise weiter.'), `${label}: alter Inhalt fehlt`)
  pruefe(rgb(sicht.citrus) === ZITRUS, `${label}: Zitrus ${sicht.citrus}`)
  pruefe(rgb(sicht.canvas) === (thema === 'dark' ? DUNKEL : HELL), `${label}: Canvas ${sicht.canvas}`)
  if (!gross && breite === 320) {
    hinweise.push({
      art: 'PO-HOLD Hero 320',
      motor,
      thema,
      gemessen: sicht.heroHoehe,
      ziel: 629,
      deltaPx: +(sicht.heroHoehe - 629).toFixed(2),
    })
  } else if (!gross && breite !== 320) {
    const ziel = breite >= 1024 ? 544 : 593
    pruefe(sicht.heroHoehe > 0 && sicht.heroHoehe <= ziel + 1.5, `${label}: Hero ${sicht.heroHoehe} Ziel ${ziel}`)
  }
  pruefe(laufzeit.length === 0, `${label}: ${laufzeit.join(' | ')}`)
  messungen.push({ art: 'startseite', motor, thema, breite, schrift: gross ? 200 : 100, ...sicht, canvas: rgb(sicht.canvas), citrus: rgb(sicht.citrus) })
  if (!gross && ((breite === 1440 || breite === 320) && thema === 'light' && motor === 'chromium')) {
    await bild(page, `start-${motor}-${thema}-${breite}`)
  }
  await context.close()
}

async function sidebarUndPlanen(browser, motor, thema, breite) {
  const desktop = breite >= 1024
  const { context, page } = await kontext(browser, { breite, thema, touch: !desktop })
  await page.goto(`${ursprung(motor)}/planen`, { waitUntil: 'networkidle' })
  await page.waitForSelector('form.planen-formular')
  const start = await lage(page)
  const label = `${motor} planen ${thema} ${breite}`
  pruefe(start.overflow <= 1, `${label}: Ueberlauf ${start.overflow}`)
  pruefe(rgb(start.canvas) === (thema === 'dark' ? DUNKEL : HELL), `${label}: Canvas ${start.canvas}`)
  const trenn = await page.evaluate(() => {
    const form = document.querySelector('form.planen-formular')
    const wohin = [...(form?.querySelectorAll('h2') ?? [])].find((el) => el.textContent?.trim() === 'Wohin geht es?')
    const wohinGruppe = wohin?.closest('section')
    const mein = [...document.querySelectorAll('.workspace-kicker')].find((el) => el.textContent?.trim() === 'Mein Bereich')
    const meinGruppe = mein?.closest('.workspace-nav-group')
    return {
      wohin: wohinGruppe ? getComputedStyle(wohinGruppe).borderTopWidth : null,
      mein: meinGruppe ? getComputedStyle(meinGruppe).borderTopWidth : null,
    }
  })
  pruefe(trenn.wohin === '0px', `${label}: Trennstrich Wohin ${trenn.wohin}`)
  if (desktop) pruefe(trenn.mein === '0px', `${label}: Trennstrich Mein Bereich ${trenn.mein}`)
  if (desktop && breite >= 1280) {
    pruefe(start.collapsed === 'true', `${label}: Sidebar nicht eingeklappt`)
    pruefe(start.sidebar === 72, `${label}: Sidebar ${start.sidebar}`)
    pruefe(start.inhaltX === 72, `${label}: Inhalt ${start.inhaltX}`)
    const kasten = await page.locator('.workspace-sidebar').boundingBox()
    await page.mouse.move((kasten?.x ?? 0) + 20, (kasten?.y ?? 0) + 40)
    await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 240)
    const hover = await lage(page)
    pruefe(hover.sidebar === 240 && hover.inhaltX === 72, `${label}: Hover verschiebt ${JSON.stringify({ sidebar: hover.sidebar, x: hover.inhaltX })}`)
    await page.mouse.move(breite / 2, 400)
    await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 72)
    const zu = await lage(page)
    pruefe(zu.sidebar === 72 && zu.inhaltX === 72, `${label}: Verlassen ${JSON.stringify({ sidebar: zu.sidebar, x: zu.inhaltX })}`)
    await page.locator('summary[aria-label="Kontomenü"]').focus()
    await page.keyboard.press('Tab')
    await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 240)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 72)
  }
  messungen.push({ art: 'planen', motor, thema, breite, canvas: rgb(start.canvas), overflow: start.overflow, sidebar: start.sidebar, inhaltX: start.inhaltX, collapsed: start.collapsed, trenn })
  if (motor === 'chromium' && thema === 'light' && (breite === 1440 || breite === 320)) {
    await bild(page, `planen-${motor}-${thema}-${breite}`)
  }
  await context.close()
}

async function sidebar1920(browser, motor, thema) {
  const { context, page } = await kontext(browser, { breite: 1920, thema })
  await page.goto(`${ursprung(motor)}/planen`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.workspace-sidebar')
  const start = await lage(page)
  const label = `${motor} sidebar 1920 ${thema}`
  pruefe(start.sidebar === 72 && start.inhaltX === 72 && start.collapsed === 'true', `${label}: Start ${JSON.stringify(start)}`)
  const kasten = await page.locator('.workspace-sidebar').boundingBox()
  await page.mouse.move((kasten?.x ?? 0) + 20, (kasten?.y ?? 0) + 40)
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 240)
  const hover = await lage(page)
  pruefe(hover.sidebar === 240 && hover.inhaltX === 72, `${label}: Hover`)
  if (motor === 'chromium' && thema === 'light') await bild(page, `sidebar-1920-${thema}-hover`)
  messungen.push({ art: 'sidebar-1920', motor, thema, start: { sidebar: start.sidebar, x: start.inhaltX }, hover: { sidebar: hover.sidebar, x: hover.inhaltX } })
  await context.close()
}

async function touchSidebar(browser, motor) {
  const { context, page } = await kontext(browser, { breite: 1440, thema: 'light', touch: true })
  await page.goto(`${ursprung(motor)}/planen`, { waitUntil: 'networkidle' })
  const toggle = page.getByRole('button', { name: 'Seitenleiste öffnen' })
  pruefe(await toggle.isVisible(), `${motor} Touch: Oeffnen-Knopf fehlt`)
  await toggle.tap()
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 240)
  pruefe((await lage(page)).inhaltX === 72, `${motor} Touch: Layout-Shift`)
  await page.getByRole('button', { name: 'Seitenleiste schliessen' }).tap()
  await page.waitForFunction(() => document.querySelector('.workspace-sidebar')?.getBoundingClientRect().width === 72)
  messungen.push({ art: 'touch-sidebar', motor, ok: true })
  await context.close()
}

async function reiseplanUndOrganisieren(browser, motor, thema, breite) {
  const { context, page } = await kontext(browser, { breite, thema, reise: true })
  await page.goto(`${ursprung(motor)}/reisen/${REISE.id}?ansicht=plan`, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-in-deiner-reise], [data-plan-rahmen]')
  const start = await lage(page)
  const label = `${motor} reiseplan ${thema} ${breite}`
  pruefe(start.overflow <= 1, `${label}: Ueberlauf ${start.overflow}`)
  const rahmen = await page.evaluate(() => {
    const panel = document.querySelector('.et-panel, [data-plan-rahmen]')
    const karte = document.querySelector('.et-map')
    const stil = (el) => (el instanceof HTMLElement ? { border: getComputedStyle(el).borderTopWidth, radius: getComputedStyle(el).borderTopLeftRadius } : null)
    return { panel: stil(panel), karte: stil(karte) }
  })
  if (rahmen.panel && rahmen.karte) {
    pruefe(rahmen.panel.border === rahmen.karte.border, `${label}: Rahmen ${JSON.stringify(rahmen)}`)
  }
  const klapp = page.locator('[data-in-deiner-reise-klapp]')
  pruefe(await klapp.count() === 1, `${label}: Bestandsklappe fehlt`)
  pruefe(await klapp.getAttribute('aria-expanded') === 'false', `${label}: Bestand nicht zugeklappt`)
  const vorher = await page.evaluate((key) => localStorage.getItem(key), REISE_KEY)
  await klapp.click()
  pruefe(await klapp.getAttribute('aria-expanded') === 'true', `${label}: Bestand oeffnet nicht`)
  const bestand = await page.evaluate(() => {
    const gruppen = [...document.querySelectorAll('[data-organisieren-bestand]')].map((el) => el.getAttribute('data-organisieren-bestand'))
    const text = document.querySelector('[data-in-deiner-reise]')?.innerText ?? ''
    const ids = [...document.querySelectorAll('[data-in-deiner-reise] [data-bestand-eintrag], [data-in-deiner-reise] button, [data-in-deiner-reise] a')].map((el) => el.textContent?.trim())
    return { gruppen, text, ids }
  })
  for (const gruppe of ['fluege', 'unterkunft', 'aktivitaeten', 'mietwagen', 'verbindungen']) {
    pruefe(bestand.gruppen.includes(gruppe), `${label}: Gruppe ${gruppe} fehlt ${bestand.gruppen.join(',')}`)
  }
  pruefe(bestand.text.includes('ZRH–BKK'), `${label}: Flug fehlt`)
  pruefe(bestand.text.includes('Hotel Bangkok'), `${label}: Hotel fehlt`)
  pruefe(/als gebucht markiert/i.test(bestand.text), `${label}: Buchungsstand fehlt`)
  pruefe(/640/.test(bestand.text) && /200/.test(bestand.text), `${label}: Preise fehlen ${bestand.text}`)
  const titel = ['ZRH–BKK', 'Hotel Bangkok', 'Altstadt Tour', 'Mietwagen Bangkok', 'Zug zum Pier']
  for (const name of titel) {
    const anzahl = bestand.text.split(name).length - 1
    pruefe(anzahl === 1, `${label}: ${name} erscheint ${anzahl} mal`)
  }
  await klapp.click()
  pruefe(await klapp.getAttribute('aria-expanded') === 'false', `${label}: Bestand schliesst nicht`)
  const nachher = await page.evaluate((key) => localStorage.getItem(key), REISE_KEY)
  pruefe(vorher === nachher, `${label}: Reise-Speicher hat sich beim Aufklappen geaendert`)
  if (motor === 'chromium' && thema === 'light' && breite === 1440) {
    await klapp.click()
    await bild(page, 'reiseplan-in-deiner-reise-offen')
  }

  await page.goto(`${ursprung(motor)}/reisen/${REISE.id}?ansicht=organisieren`, { waitUntil: 'networkidle' })
  await page.waitForSelector('[role="tabpanel"]:not([hidden]) [data-organisieren-suche]')
  const org = await lage(page)
  const orgLabel = `${motor} organisieren ${thema} ${breite}`
  pruefe(org.overflow <= 1, `${orgLabel}: Ueberlauf ${org.overflow}`)
  pruefe(!org.text.includes('Das hast du schon'), `${orgLabel}: alter Bestandsblock sichtbar`)
  for (const name of ['Flüge', 'Unterkunft', 'Aktivitäten', 'Mietwagen', 'Verbindungen']) {
    const tab = page.getByRole('tab', { name, exact: true })
    pruefe(await tab.count() === 1, `${orgLabel}: Kategorie ${name} fehlt`)
    await tab.click()
    await page.waitForSelector('[role="tabpanel"]:not([hidden]) [data-organisieren-suche]')
    const suche = await page.locator('[role="tabpanel"]:not([hidden]) [data-organisieren-suche]').count()
    pruefe(suche >= 1, `${orgLabel}: Suche ${name} nicht direkt erreichbar`)
  }
  const speicherNachOrg = await page.evaluate((key) => localStorage.getItem(key), REISE_KEY)
  pruefe(speicherNachOrg === REISE_JSON || speicherNachOrg === vorher, `${orgLabel}: unerwartete Speicheraenderung`)
  messungen.push({ art: 'reiseplan-organisieren', motor, thema, breite, rahmen, gruppen: bestand.gruppen, overflowPlan: start.overflow, overflowOrg: org.overflow })
  if (motor === 'chromium' && thema === 'light' && breite === 1440) await bild(page, 'organisieren-suche')
  await context.close()
}

async function planenErstellen(browser) {
  const { context, page } = await kontext(browser, { breite: 1440, thema: 'light' })
  await page.goto(`${ursprung('chromium')}/planen`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Reise erstellen' }).click()
  await page.getByRole('alert').first().waitFor({ timeout: 10_000 })
  pruefe(await page.locator('#feld-ziel').count() === 1, 'Planen: Validierung ohne Zielfeld')
  await page.locator('#feld-ziel').click()
  await page.locator('#feld-ziel').pressSequentially('Zürich', { delay: 40 })
  await page.getByRole('option').first().waitFor({ timeout: 20_000 })
  await page.getByRole('option').first().click()
  await page.locator('#feld-abreiseort').click()
  await page.locator('#feld-abreiseort').pressSequentially('Bern', { delay: 40 })
  await page.getByRole('option').first().waitFor({ timeout: 20_000 })
  await page.getByRole('option').first().click()
  await page.locator('button[aria-label^="Abreise"]').click()
  const tage = page.locator('dialog.reise-kalender button[data-datum]:not([disabled])')
  await tage.nth(2).click()
  await tage.nth(6).click()
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await page.getByRole('button', { name: 'Reise erstellen' }).click()
  await page.waitForURL(/\/reisen\//, { timeout: 30_000 })
  pruefe(/\/reisen\//.test(page.url()), 'Planen: Gastreise wurde nicht erstellt')
  messungen.push({ art: 'planen-erstellen', url: page.url() })
  await bild(page, 'planen-reise-erstellt')
  await context.close()
}

async function oeffentlicheFlaechen(browser, motor, thema) {
  for (const pfad of ['/einreise', '/entdecken', '/login']) {
    const { context, page } = await kontext(browser, { breite: 390, thema })
    await page.goto(`${ursprung(motor)}${pfad}`, { waitUntil: 'networkidle' })
    const sicht = await lage(page)
    pruefe(sicht.overflow <= 1, `${motor} ${pfad} ${thema}: Ueberlauf ${sicht.overflow}`)
    messungen.push({ art: 'oeffentlich', motor, thema, pfad, overflow: sicht.overflow, canvas: rgb(sicht.canvas) })
    await context.close()
  }
}

const ssr = await fetch(`${ORIGIN}/`).then(async (res) => {
  pruefe(res.ok, `SSR Status ${res.status}`)
  return res.text()
})
pruefe(ssr.includes('Dein Flug ändert sich. Jetnity denkt die Reise weiter.'), 'SSR alter Inhalt fehlt')
pruefe(ssr.includes('Deine ganze Reise.'), 'SSR H1 fehlt')

for (const motor of MOTOREN) {
  const browser = await motorStarten(motor)
  try {
    for (const thema of THEMEN) {
      for (const breite of BREITEN) {
        await startseite(browser, motor, thema, breite, false)
        await sidebarUndPlanen(browser, motor, thema, breite)
        await reiseplanUndOrganisieren(browser, motor, thema, breite)
      }
      for (const breite of SCHRIFT_200) {
        await startseite(browser, motor, thema, breite, true)
      }
      await sidebar1920(browser, motor, thema)
      await oeffentlicheFlaechen(browser, motor, thema)
    }
    await touchSidebar(browser, motor)
    if (motor === 'chromium') await planenErstellen(browser)
  } finally {
    await browser.close()
  }
}

pruefe(providerAufrufe.length === 0, `Provider-Aufrufe: ${providerAufrufe.join(' | ')}`)

const bericht = {
  zeit: new Date().toISOString(),
  basis: ORIGIN,
  webkitBasis: new URL(WEBKIT_BASIS).origin,
  ok: fehler.length === 0,
  fehler,
  hinweise,
  providerAufrufe,
  messungen,
}
writeFileSync(join(AUS, 'browser-matrix.json'), JSON.stringify(bericht, null, 2))
if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log(JSON.stringify({ ok: true, messungen: messungen.length, hinweise: hinweise.length, providerAufrufe: providerAufrufe.length }, null, 2))
