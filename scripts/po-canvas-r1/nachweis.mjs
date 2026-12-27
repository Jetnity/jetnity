#!/usr/bin/env node
// Playwright-Nachweis PO-CANVAS-R1.
// Misst den tatsächlich gerenderten Kundenhintergrund gegen einen laufenden Next-Server.
//
//   node --import tsx scripts/po-canvas-r1/nachweis.mjs --base http://127.0.0.1:3471 --out scripts/po-canvas-r1/nachweise

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

import werkbank from '../../lib/trips/organisieren/browser-werkbank.ts'

const { kuenftigeReise } = werkbank

function argument(name, standard) {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : standard
}

const BASIS = argument('base', 'http://127.0.0.1:3471')
const AUS = argument('out', 'scripts/po-canvas-r1/nachweise')
const THEMA_SCHLUESSEL = 'jetnity:workspace-theme:v1'
const REISE_SCHLUESSEL = 'jetnity:reise:v3'
const HUELLE = '[data-white-mint="home"], .workspace-shell'
const HELL = 'rgb(242, 247, 244)'
const DUNKEL = 'rgb(17, 21, 20)'
const ALT_HELL = 'rgb(247, 248, 246)'
const BROWSER_ARGS = ['--no-sandbox', '--disable-dev-shm-usage']

const REISE = kuenftigeReise()
const REISE_ID = REISE.id

const ANSICHTEN = [
  { id: 'startseite', pfad: '/', bereich: 'oeffentlich' },
  { id: 'planen', pfad: '/planen', bereich: 'planen' },
  { id: 'meine-reisen', pfad: '/reisen', bereich: 'meine-reisen' },
  { id: 'entdecken', pfad: '/entdecken', bereich: 'oeffentlich' },
  { id: 'einreise-oeffentlich', pfad: '/einreise', bereich: 'einreise' },
  { id: 'datenquellen', pfad: '/datenquellen', bereich: 'oeffentlich' },
  { id: 'login', pfad: '/login', bereich: 'oeffentlich' },
  { id: 'register', pfad: '/register', bereich: 'oeffentlich' },
  { id: 'impressum', pfad: '/impressum', bereich: 'oeffentlich' },
  { id: 'privacy', pfad: '/privacy', bereich: 'oeffentlich' },
  { id: 'terms', pfad: '/terms', bereich: 'oeffentlich' },
  { id: 'reiseuebersicht', pfad: `/reisen/${REISE_ID}`, bereich: 'reise' },
  { id: 'reiseplan', pfad: `/reisen/${REISE_ID}?ansicht=plan`, bereich: 'reise' },
  { id: 'organisieren', pfad: `/reisen/${REISE_ID}?ansicht=organisieren`, bereich: 'organisieren' },
  { id: 'vorbereitung', pfad: `/reisen/${REISE_ID}?ansicht=vorbereitung`, bereich: 'reise' },
  { id: 'reise-einreise', pfad: `/reisen/${REISE_ID}?ansicht=einreise`, bereich: 'einreise' },
  { id: 'konto', pfad: '/account', bereich: 'konto', sitzung: true },
  { id: 'konto-einstellungen', pfad: '/account/settings', bereich: 'konto', sitzung: true },
  { id: 'konto-sicherheit', pfad: '/account/security', bereich: 'konto', sitzung: true },
  { id: 'konto-reisende', pfad: '/account/travellers', bereich: 'konto', sitzung: true },
  { id: 'konto-buchungen', pfad: '/account/bookings', bereich: 'konto', sitzung: true },
  { id: 'konto-welt', pfad: '/account/welt', bereich: 'konto', sitzung: true },
  { id: 'merkliste', pfad: '/account/merkliste', bereich: 'merkliste', sitzung: true },
  { id: 'konto-audit', pfad: '/ui-audit/account', bereich: 'konto', audit: true },
  { id: 'konto-einstellungen-audit', pfad: '/ui-audit/account-settings-security', bereich: 'konto', audit: true },
  { id: 'konto-sicherheit-audit', pfad: '/ui-audit/account-settings-security?flaeche=sicherheit', bereich: 'konto', audit: true },
  { id: 'konto-reisende-audit', pfad: '/ui-audit/account-travellers', bereich: 'konto', audit: true },
  { id: 'meine-reisen-audit', pfad: '/ui-audit/meine-reisen', bereich: 'meine-reisen', audit: true },
  { id: 'admin-login', pfad: '/admin/login', bereich: 'admin-login' },
]

function rgbNorm(wert) {
  if (!wert) return null
  const treffer = String(wert).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  return treffer ? `rgb(${treffer[1]}, ${treffer[2]}, ${treffer[3]})` : String(wert).trim()
}

async function messen(page) {
  return page.evaluate((selektor) => {
    const lesen = (el) => {
      if (!(el instanceof HTMLElement)) return null
      const stil = getComputedStyle(el)
      return { hintergrund: stil.backgroundColor, farbe: stil.color }
    }
    const huelleEl = document.querySelector(selektor)
    const header = document.querySelector('[data-white-mint="home"] > header, .workspace-header, .workspace-shell header')
    const footer = document.querySelector('[data-white-mint="home"] footer, .workspace-shell footer')
    const sidebar = document.querySelector('.workspace-sidebar')
    const karte = document.querySelector('article.bg-card, .bg-card')
    return {
      html: getComputedStyle(document.documentElement).backgroundColor,
      body: getComputedStyle(document.body).backgroundColor,
      canvasToken: getComputedStyle(document.documentElement).getPropertyValue('--white-mint-canvas').trim()
        || (huelleEl instanceof HTMLElement ? getComputedStyle(huelleEl).getPropertyValue('--white-mint-canvas').trim() : ''),
      themaToken: getComputedStyle(document.documentElement).getPropertyValue('--thema-canvas').trim()
        || (huelleEl instanceof HTMLElement ? getComputedStyle(huelleEl).getPropertyValue('--thema-canvas').trim() : ''),
      huelle: lesen(huelleEl),
      header: lesen(header),
      footer: lesen(footer),
      sidebar: lesen(sidebar),
      karte: lesen(karte),
      titel: document.title,
      url: location.pathname + location.search,
    }
  }, HUELLE)
}

async function hintergrundProben(page) {
  return page.evaluate((selektor) => {
    const proben = []
    const start = performance.now()
    return new Promise((resolve) => {
      const tick = () => {
        const el = document.querySelector(selektor)
        proben.push({
          t: Math.round(performance.now() - start),
          html: getComputedStyle(document.documentElement).backgroundColor,
          huelle: el ? getComputedStyle(el).backgroundColor : null,
        })
        if (proben.length >= 24) resolve(proben)
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  }, HUELLE)
}

function pruefeFlaeche(name, wert, erwartet, fehler) {
  const norm = rgbNorm(wert)
  if (norm !== erwartet) fehler.push(`${name}: ${wert} ≠ ${erwartet}`)
}

async function kontext(browser, thema) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
  })
  await context.addInitScript(
    ({ themaSchluessel, themaWert, reiseSchluessel, reise }) => {
      try {
        localStorage.setItem(themaSchluessel, themaWert)
        localStorage.setItem(reiseSchluessel, JSON.stringify(reise))
      } catch {
        /* Messung bleibt möglich, die Reiseansicht kann dann fehlen. */
      }
    },
    { themaSchluessel: THEMA_SCHLUESSEL, themaWert: thema, reiseSchluessel: REISE_SCHLUESSEL, reise: REISE },
  )
  return context
}

async function main() {
  mkdirSync(AUS, { recursive: true })
  const browser = await chromium.launch({ headless: true, args: BROWSER_ARGS })
  const protokoll = {
    basis: BASIS,
    sollHell: HELL,
    sollDunkel: DUNKEL,
    zeit: new Date().toISOString(),
    ansichten: [],
    navigation: [],
    fehler: [],
    hinweise: [],
  }

  try {
    for (const thema of ['light', 'dark']) {
      const erwartet = thema === 'light' ? HELL : DUNKEL
      const context = await kontext(browser, thema)
      const page = await context.newPage()
      const seitenfehler = []
      page.on('pageerror', (fehler) => seitenfehler.push(fehler.message))

      for (const ansicht of ANSICHTEN) {
        const eintrag = { thema, id: ansicht.id, pfad: ansicht.pfad, bereich: ansicht.bereich, ok: false }
        try {
          const antwort = await page.goto(`${BASIS}${ansicht.pfad}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
          eintrag.status = antwort?.status() ?? null
          eintrag.ziel = new URL(page.url()).pathname + new URL(page.url()).search
          if (ansicht.audit && (antwort?.status() === 404 || eintrag.status === 404)) {
            eintrag.uebersprungen = 'UI-Audit lokal nicht freigeschaltet'
            eintrag.ok = true
            protokoll.hinweise.push(`${thema} ${ansicht.id}: Audit-Seite 404, Produktkonto ohne Sitzung separat gemessen`)
            protokoll.ansichten.push(eintrag)
            console.log(`SKIP ${thema} ${ansicht.id} ${ansicht.pfad}`)
            continue
          }
          await page.waitForSelector(HUELLE, { timeout: 20_000 })
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
          const werte = await messen(page)
          const proben = await hintergrundProben(page)
          eintrag.werte = werte
          eintrag.proben = proben
          const fehler = []
          if ((antwort?.status() ?? 500) >= 400) fehler.push(`HTTP ${antwort?.status()}`)
          if (ansicht.sitzung && eintrag.ziel.startsWith('/login')) {
            eintrag.ohneSitzung = true
            protokoll.hinweise.push(`${thema} ${ansicht.id}: ohne Sitzung auf ${eintrag.ziel}, Canvas der Login-Fläche gemessen`)
          }
          pruefeFlaeche('html', werte.html, erwartet, fehler)
          if (werte.huelle) pruefeFlaeche('huelle', werte.huelle.hintergrund, erwartet, fehler)
          else fehler.push('Hülle fehlt')
          if (thema === 'light' && (rgbNorm(werte.html) === ALT_HELL || rgbNorm(werte.huelle?.hintergrund) === ALT_HELL)) {
            fehler.push('alter Canvas rgb(247, 248, 246) noch sichtbar')
          }
          if (thema === 'dark' && (rgbNorm(werte.html) === HELL || rgbNorm(werte.huelle?.hintergrund) === HELL)) {
            fehler.push('heller Canvas im Dunkelmodus sichtbar')
          }
          const abweichendeProben = proben.filter((probe) => {
            const html = rgbNorm(probe.html)
            const huelle = rgbNorm(probe.huelle)
            return (html && html !== erwartet) || (huelle && huelle !== erwartet)
          })
          if (abweichendeProben.length) {
            fehler.push(`Farbwechsel nach dem Laden: ${JSON.stringify(abweichendeProben.slice(0, 3))}`)
          }
          eintrag.fehler = fehler
          eintrag.ok = fehler.length === 0
          if (!eintrag.ok) protokoll.fehler.push(`${thema} ${ansicht.id}: ${fehler.join('; ')}`)
          const bild = join(AUS, `${thema}-${ansicht.id}.png`)
          await page.screenshot({ path: bild, fullPage: false })
          eintrag.bild = bild
        } catch (fehler) {
          eintrag.fehler = [fehler instanceof Error ? fehler.message : String(fehler)]
          protokoll.fehler.push(`${thema} ${ansicht.id}: ${eintrag.fehler[0]}`)
        }
        protokoll.ansichten.push(eintrag)
        console.log(`${eintrag.ok ? 'PASS' : 'FAIL'} ${thema} ${ansicht.id} ${eintrag.ziel ?? ansicht.pfad}`)
      }

      try {
        await page.goto(`${BASIS}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
        await page.waitForSelector(HUELLE, { timeout: 20_000 })
        const vorher = rgbNorm((await messen(page)).html)
        const weiter = page.locator('header a[href="/reisen"], header a[href^="/reisen/"]').first()
        await weiter.waitFor({ state: 'visible', timeout: 15_000 })
        await weiter.click()
        await page.waitForSelector(HUELLE, { timeout: 20_000 })
        const nachherWerte = await messen(page)
        const nachher = rgbNorm(nachherWerte.html)
        const nav = { thema, von: '/', nach: nachherWerte.url, vorher, nachher, ok: vorher === erwartet && nachher === erwartet }
        if (!nav.ok) protokoll.fehler.push(`${thema} Navigation: ${vorher} → ${nachher}`)
        protokoll.navigation.push(nav)
        console.log(`${nav.ok ? 'PASS' : 'FAIL'} ${thema} navigation ${vorher} → ${nachher}`)

        await page.goto(`${BASIS}/reisen/${REISE_ID}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
        await page.waitForSelector('.workspace-shell', { timeout: 20_000 })
        const uebersicht = rgbNorm((await messen(page)).html)
        await page.goto(`${BASIS}/reisen/${REISE_ID}?ansicht=organisieren`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
        await page.waitForSelector('.workspace-shell', { timeout: 20_000 })
        const organisieren = rgbNorm((await messen(page)).html)
        const reiseNav = {
          thema,
          von: 'reiseuebersicht',
          nach: 'organisieren',
          vorher: uebersicht,
          nachher: organisieren,
          ok: uebersicht === erwartet && organisieren === erwartet,
        }
        if (!reiseNav.ok) protokoll.fehler.push(`${thema} Reise-Navigation: ${uebersicht} → ${organisieren}`)
        protokoll.navigation.push(reiseNav)
        console.log(`${reiseNav.ok ? 'PASS' : 'FAIL'} ${thema} reise-navigation ${uebersicht} → ${organisieren}`)
      } catch (fehler) {
        const meldung = fehler instanceof Error ? fehler.message : String(fehler)
        protokoll.navigation.push({ thema, ok: false, grund: meldung })
        protokoll.fehler.push(`${thema} Navigation: ${meldung}`)
      }

      if (seitenfehler.length) {
        protokoll.hinweise.push(`${thema} pageerror: ${seitenfehler.join(' | ')}`)
      }
      await context.close()
    }
  } finally {
    await browser.close()
  }

  const ziel = join(AUS, 'messwerte.json')
  writeFileSync(ziel, `${JSON.stringify(protokoll, null, 2)}\n`)
  const gemessen = protokoll.ansichten.filter((eintrag) => !eintrag.uebersprungen)
  const bestanden = gemessen.filter((eintrag) => eintrag.ok).length
  console.log(`Ansichten ${bestanden}/${gemessen.length}`)
  console.log(`Protokoll ${ziel}`)
  if (protokoll.fehler.length) {
    console.error(protokoll.fehler.join('\n'))
    process.exit(1)
  }
}

await main()
