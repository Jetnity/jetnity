#!/usr/bin/env node
// scripts/unsplash-ortsbilder/video.mjs
//
// Zwei kurze Videos (Desktop 1440 px, Telefon 390 px) gegen denselben lokalen Production-Build wie `abnahme.mjs`:
// Reise mit Unsplash-Foto und Nennung, ⓘ, Wechsel nach Dunkel über die echte Auswahl «Darstellung», Reise mit
// gekennzeichneter Illustration, Reise mit Katalogbild und Reise mit neutralem Motiv. Sichtbarer Zeiger, Klick auf
// jedes Bedienelement. Antworten der Unsplash-API und Bild sind Testdaten (siehe `abnahme.mjs`).
//
//   node scripts/unsplash-ortsbilder/video.mjs --base http://127.0.0.1:3470 --fixtures /tmp/pra/fixtures --out /opt/cursor/artifacts/unsplash-ortsbilder

import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { testbild } from './testbild.mjs'

function argument(name, standard) {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : standard
}

const BASIS = argument('base', 'http://127.0.0.1:3470')
const FIXTURES = argument('fixtures', '/tmp/pra/fixtures')
const AUS = argument('out', '/tmp/unsplash-ortsbilder/video')
const CHROME = process.env.CHROME_PFAD ?? '/opt/google/chrome/chrome'
const ROH = join(AUS, '.roh-video')

function laden(name) {
  const datei = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'))
  return { id: datei.id, schluessel: datei.schluessel, roh: datei.roh }
}

function bali() {
  const graz = laden('graz')
  const roh = JSON.parse(graz.roh)
  roh.title = 'Zwei Wochen Bali'
  roh.stages = roh.stages.map((etappe) => ({ ...etappe, name: 'Bali', countryCode: 'ID', placeId: 'geonames:1650535', latitude: -8.33333, longitude: 115.16667 }))
  return { ...graz, roh: JSON.stringify(roh) }
}

const REISEN = { graz: laden('graz'), bali: bali(), lissabon: laden('lissabon'), zermatt: laden('zermatt') }

async function aufnehmen({ name, breite, hoehe, telefon, ablauf }) {
  const browser = await chromium.launch({ executablePath: CHROME })
  const bild = await testbild(browser)
  const kontext = await browser.newContext({
    viewport: { width: breite, height: hoehe },
    isMobile: telefon,
    hasTouch: telefon,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
    deviceScaleFactor: 1,
    recordVideo: { dir: ROH, size: { width: breite, height: hoehe } },
  })
  await kontext.addInitScript(
    () => {
      const aufbauen = () => {
        if (document.getElementById('uo-zeiger')) return
        const zeiger = document.createElement('div')
        zeiger.id = 'uo-zeiger'
        zeiger.style.cssText = 'position:fixed;z-index:2147483647;left:-40px;top:-40px;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,90,0,.82);border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none'
        const band = document.createElement('div')
        band.id = 'uo-band'
        band.style.cssText = 'position:fixed;z-index:2147483646;left:8px;top:8px;max-width:calc(100vw - 16px);padding:4px 10px;border-radius:8px;font:600 13px system-ui,sans-serif;color:#fff;background:#000;pointer-events:none'
        band.textContent = 'Testdaten: Unsplash-Antwort und Bild sind künstlich'
        document.documentElement.append(zeiger, band)
        window.addEventListener('mousemove', (e) => { zeiger.style.left = `${e.clientX}px`; zeiger.style.top = `${e.clientY}px` }, true)
      }
      if (document.documentElement) aufbauen()
      window.addEventListener('DOMContentLoaded', aufbauen)
    },
  )
  await kontext.route('https://images.unsplash.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: bild }))
  const seite = await kontext.newPage()
  await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
  const aktionen = {
    seite,
    pause: (ms) => seite.waitForTimeout(ms),
    band: (text) => seite.evaluate((wert) => { const el = document.getElementById('uo-band'); if (el) el.textContent = wert }, text),
    async zeigen(locator) {
      const rahmen = await locator.boundingBox()
      if (!rahmen) return
      await seite.mouse.move(rahmen.x + rahmen.width / 2, rahmen.y + rahmen.height / 2, { steps: 22 })
      await seite.waitForTimeout(450)
    },
    async klicken(locator) {
      await aktionen.zeigen(locator)
      await locator.click()
      await seite.waitForTimeout(700)
    },
    async reise(schluessel, erwartet) {
      // Gastreisen teilen sich einen Speicherplatz auf dem Gerät: vor jeder Reise wird genau diese eingelegt.
      if (!seite.url().startsWith(BASIS)) await seite.goto(`${BASIS}/datenquellen`, { waitUntil: 'domcontentloaded' })
      await seite.evaluate(({ speicher, wert }) => localStorage.setItem(speicher, wert), { speicher: REISEN[schluessel].schluessel, wert: REISEN[schluessel].roh })
      await seite.goto(`${BASIS}/reisen/${REISEN[schluessel].id}`, { waitUntil: 'domcontentloaded' })
      await seite.waitForSelector('.reisekopf h1', { timeout: 30_000 })
      if (erwartet) await seite.waitForSelector(erwartet, { timeout: 20_000 })
      else await seite.waitForTimeout(2200)
      await seite.waitForFunction(() => {
        const el = document.querySelector('.reisekopf-grund img')
        return !el || (el.complete && el.naturalWidth > 0)
      }, undefined, { timeout: 15_000 }).catch(() => undefined)
      await seite.evaluate(() => window.scrollTo(0, 0))
      await seite.waitForTimeout(1100)
    },
  }
  await ablauf(aktionen)
  const video = seite.video()
  await kontext.close()
  const quelle = await video.path()
  mkdirSync(AUS, { recursive: true })
  copyFileSync(quelle, join(AUS, `${name}.webm`))
  await browser.close()
  console.log(`geschrieben: ${join(AUS, `${name}.webm`)}`)
}

async function nachweisPruefen(a) {
  const knopf = a.seite.locator('.reisekopf .bildnachweis-knopf')
  await a.klicken(knopf)
  await a.pause(2200)
  await a.seite.keyboard.press('Escape')
  await a.pause(600)
}

await aufnehmen({
  name: 'unsplash-ortsbilder-desktop-1440',
  breite: 1440,
  hoehe: 900,
  telefon: false,
  ablauf: async (a) => {
    await a.band('1/4 Graz: Unsplash-Foto mit Nennung (Testdaten)')
    await a.reise('graz', '[data-bildnennung="unsplash"]')
    await a.pause(1200)
    await a.zeigen(a.seite.locator('.reisekopf-nennung a').first())
    await a.zeigen(a.seite.locator('.reisekopf-nennung a').nth(1))
    await nachweisPruefen(a)
    await a.band('Dunkel über «Darstellung»')
    await a.klicken(a.seite.getByRole('group', { name: 'Darstellung' }).getByRole('button', { name: 'Dunkel' }))
    await a.pause(1600)
    await a.zeigen(a.seite.locator('.reisekopf-nennung a').first())
    await nachweisPruefen(a)
    await a.band('2/4 Bali: kein Foto, gekennzeichnete KI-Illustration')
    await a.reise('bali', '[data-bildnennung="illustration"]')
    await a.pause(1200)
    await nachweisPruefen(a)
    await a.band('3/4 Lissabon: Katalogbild, keine Suche')
    await a.reise('lissabon')
    await a.pause(1800)
    await a.band('4/4 Zermatt: Zürich ohne Foto, neutrales Motiv')
    await a.reise('zermatt')
    await a.pause(2200)
    await a.klicken(a.seite.getByRole('group', { name: 'Darstellung' }).getByRole('button', { name: 'Hell' }))
    await a.pause(1800)
  },
})

await aufnehmen({
  name: 'unsplash-ortsbilder-telefon-390',
  breite: 390,
  hoehe: 844,
  telefon: true,
  ablauf: async (a) => {
    await a.band('1/3 Graz: Unsplash-Foto (Testdaten)')
    await a.reise('graz', '[data-bildnennung="unsplash"]')
    await a.pause(1200)
    await a.zeigen(a.seite.locator('.reisekopf-nennung a').first())
    await nachweisPruefen(a)
    await a.band('Dunkel über das Menü')
    await a.klicken(a.seite.getByRole('button', { name: /Menü/i }).first())
    await a.klicken(a.seite.getByRole('group', { name: 'Darstellung' }).getByRole('button', { name: 'Dunkel' }))
    await a.pause(900)
    await a.seite.keyboard.press('Escape')
    await a.pause(1200)
    await a.seite.evaluate(() => window.scrollTo(0, 0))
    await a.pause(900)
    await a.zeigen(a.seite.locator('.reisekopf-nennung a').first())
    await a.band('2/3 Bali: gekennzeichnete KI-Illustration')
    await a.reise('bali', '[data-bildnennung="illustration"]')
    await a.pause(1500)
    await nachweisPruefen(a)
    await a.band('3/3 Lissabon: Katalogbild')
    await a.reise('lissabon')
    await a.pause(2000)
  },
})

rmSync(ROH, { recursive: true, force: true })
