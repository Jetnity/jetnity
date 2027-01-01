#!/usr/bin/env node
// scripts/unsplash-ortsbilder/video.mjs
//
// Zwei kurze Videos (Desktop 1440 px, Telefon 390 px) gegen denselben lokalen Production-Build wie `abnahme.mjs`
// (normaler Modus): Startseiten-Hero, Inspirationen auf der Startseite, Entdecken, Reisekopf im Arbeitsbereich und die
// Miniaturen der Etappen im Reiseplan (Wien: neutrales Motiv ohne ⓘ, Graz: Foto mit eigenem ⓘ).
// Gezeigt wird, dass nirgends eine Nennung sichtbar steht, nur das kleine ⓘ, und was Hover, Tippen und Escape tun;
// dazu der Wechsel nach Dunkel im Arbeitsbereich und, wo Unsplash nichts Passendes liefert (Lissabon, Zermatt), das
// neutrale Jetnity-Motiv. (Den Ausfall von Unsplash und ein Foto, das nicht lädt, prüft `abnahme.mjs` mit Screenshots.)
// Sichtbarer Zeiger, Klick auf jedes Bedienelement. Antworten der Unsplash-API und Bilder sind Testdaten (siehe
// `abnahme.mjs`): künstliche Testbilder aus `testbild.mjs`, nur die Zuordnung zum Ort ist willkürlich.
//
//   node scripts/unsplash-ortsbilder/video.mjs --base http://127.0.0.1:3470 --fixtures /tmp/pra/fixtures --out /opt/cursor/artifacts/unsplash-ortsbilder

import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { testbilder } from './testbild.mjs'

function argument(name, standard) {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : standard
}

const BASIS = argument('base', 'http://127.0.0.1:3470')
const FIXTURES = argument('fixtures', '/tmp/pra/fixtures')
const AUS = argument('out', '/tmp/unsplash-ortsbilder/video')
const CHROME = process.env.CHROME_PFAD ?? '/opt/google/chrome/chrome'
const ROH = join(AUS, '.roh-video')
// Statt eines einzigen Testbilds zeigt das Video verschiedene künstliche Testbilder, damit sichtbar wird, wie viel vom Foto
// bleibt. Welches Testbild zu welcher Kennung der Testantwort gehört, ist willkürlich (Testdaten).
const TESTBILD_JE_FOTO = { amsgut1: 'sonnenuntergang', baligut4: 'himmel', baligut3: 'gruen', grazgut4: 'himmel' }

function laden(name) {
  const datei = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'))
  return { id: datei.id, schluessel: datei.schluessel, roh: datei.roh }
}

const REISEN = { graz: laden('graz'), lissabon: laden('lissabon'), zermatt: laden('zermatt'), 'wien-graz': laden('wien-graz') }

async function aufnehmen({ name, breite, hoehe, telefon, ablauf }) {
  const browser = await chromium.launch({ executablePath: CHROME })
  const bilder = await testbilder(browser)
  const kontext = await browser.newContext({
    viewport: { width: breite, height: hoehe },
    isMobile: telefon,
    hasTouch: telefon,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
    deviceScaleFactor: 1,
    recordVideo: { dir: ROH, size: { width: breite, height: hoehe } },
  })
  await kontext.addInitScript(() => {
    const aufbauen = () => {
      if (document.getElementById('uo-zeiger')) return
      const zeiger = document.createElement('div')
      zeiger.id = 'uo-zeiger'
      zeiger.style.cssText = 'position:fixed;z-index:2147483647;left:-40px;top:-40px;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,90,0,.82);border:2px solid #fff;box-shadow:0 0 0 1px #000;pointer-events:none'
      const band = document.createElement('div')
      band.id = 'uo-band'
      band.style.cssText = 'position:fixed;z-index:2147483646;left:8px;bottom:8px;max-width:calc(100vw - 16px);padding:4px 10px;border-radius:8px;font:600 13px system-ui,sans-serif;color:#fff;background:#000;pointer-events:none'
      band.textContent = 'Testdaten: Unsplash-Antwort und Testbilder künstlich, willkürlich zugeordnet'
      document.documentElement.append(zeiger, band)
      window.addEventListener('mousemove', (e) => { zeiger.style.left = `${e.clientX}px`; zeiger.style.top = `${e.clientY}px` }, true)
    }
    if (document.documentElement) aufbauen()
    window.addEventListener('DOMContentLoaded', aufbauen)
  })
  await kontext.route('https://images.unsplash.com/**', (route) => {
    const adresse = route.request().url().toLowerCase()
    const name = Object.entries(TESTBILD_JE_FOTO).find(([kennung]) => adresse.includes(kennung))?.[1] ?? 'himmel'
    return route.fulfill({ status: 200, contentType: 'image/jpeg', body: bilder[name] })
  })
  const seite = await kontext.newPage()
  await seite.clock.setFixedTime(new Date('2026-12-03T10:00:00.000Z'))
  const aktionen = {
    seite,
    pause: (ms) => seite.waitForTimeout(ms),
    band: (text) => seite.evaluate((wert) => { const el = document.getElementById('uo-band'); if (el) el.textContent = wert }, text),
    async zeigen(locator) {
      await locator.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }))
      await seite.waitForTimeout(350)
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
    async oeffnen(url, warten) {
      await seite.goto(`${BASIS}${url}`, { waitUntil: 'domcontentloaded' })
      await seite.waitForSelector(warten, { timeout: 30_000 })
      await seite.waitForFunction(() => [...document.images].every((img) => img.complete), undefined, { timeout: 15_000 }).catch(() => undefined)
      await seite.waitForTimeout(1200)
    },
    async reise(schluessel, warten, ansicht = '') {
      // Gastreisen teilen sich einen Speicherplatz auf dem Gerät: vor jeder Reise wird genau diese eingelegt.
      if (!seite.url().startsWith(BASIS)) await seite.goto(`${BASIS}/datenquellen`, { waitUntil: 'domcontentloaded' })
      await seite.evaluate(({ speicher, wert }) => localStorage.setItem(speicher, wert), { speicher: REISEN[schluessel].schluessel, wert: REISEN[schluessel].roh })
      await seite.goto(`${BASIS}/reisen/${REISEN[schluessel].id}${ansicht}`, { waitUntil: 'domcontentloaded' })
      await seite.waitForSelector('.reisekopf h1, .reise-titel h1', { timeout: 30_000 })
      if (warten) await seite.waitForSelector(warten, { timeout: 20_000 })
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

/** Öffnet das ⓘ (Hover bzw. Klick), zeigt die Nennung kurz und schliesst mit Escape. */
async function nachweisZeigen(a, knopf, { hover = false } = {}) {
  if (hover) {
    await a.zeigen(knopf)
    await a.pause(1600)
    await a.seite.mouse.move(2, 2, { steps: 12 })
    await a.pause(700)
  }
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
    await a.band('1/6 Startseite: Hero-Foto, nur ein kleines ⓘ (Testdaten)')
    await a.oeffnen('/', '.hs-hero h1')
    await a.pause(1500)
    await nachweisZeigen(a, a.seite.locator('.hs-hero .bildnachweis-knopf'), { hover: true })
    await a.band('2/6 Inspirationen: Fotos mit ⓘ, ohne passendes Foto still das neutrale Motiv (ohne ⓘ)')
    const karten = a.seite.locator('#entdecken ul > li .bildnachweis-knopf')
    await a.zeigen(a.seite.locator('#entdecken'))
    await a.pause(900)
    await nachweisZeigen(a, karten.nth(0), { hover: true })
    await a.zeigen(a.seite.locator('#entdecken ul > li').nth(1))
    await a.pause(1400)
    await a.zeigen(a.seite.locator('#entdecken ul > li').nth(2))
    await a.pause(1400)
    await nachweisZeigen(a, karten.nth(1))
    await a.band('3/6 Entdecken: dieselben Regeln')
    await a.oeffnen('/entdecken', 'main ul > li:has(article)')
    const entdecken = a.seite.locator('main ul > li:has(article) .bildnachweis-knopf')
    await nachweisZeigen(a, entdecken.nth(0), { hover: true })
    await a.band('4/6 Arbeitsbereich: Reisekopf mit Foto, Verlauf statt Fläche')
    await a.reise('graz', '.reisekopf-grund img[src^="https://images.unsplash.com/"]', '?ansicht=organisieren')
    await a.pause(1200)
    await nachweisZeigen(a, a.seite.locator('.reisekopf .bildnachweis-knopf'), { hover: true })
    await a.band('Dunkel über «Darstellung»')
    await a.klicken(a.seite.getByRole('group', { name: 'Darstellung' }).getByRole('button', { name: 'Dunkel' }))
    await a.pause(1600)
    await nachweisZeigen(a, a.seite.locator('.reisekopf .bildnachweis-knopf'))
    await a.band('5/6 Etappen: Miniatur Wien ohne Foto (Motiv, kein ⓘ), Miniatur Graz mit eigenem ⓘ')
    await a.reise('wien-graz', '[data-et-stage-zeile]', '?ansicht=plan')
    await a.pause(1200)
    await a.zeigen(a.seite.locator('[data-et-stage-zeile]').first())
    await a.pause(1200)
    await nachweisZeigen(a, a.seite.locator('[data-et-stage-zeile] .bildnachweis-knopf').first(), { hover: true })
    await a.band('6/6 Lissabon und Zermatt: kein passendes Foto, neutrales Motiv (kein Ort behauptet)')
    await a.reise('lissabon', undefined, '?ansicht=organisieren')
    await a.pause(1500)
    await a.reise('zermatt', undefined, '?ansicht=organisieren')
    await a.pause(1500)
    await a.klicken(a.seite.getByRole('group', { name: 'Darstellung' }).getByRole('button', { name: 'Hell' }))
    await a.pause(1200)
  },
})

await aufnehmen({
  name: 'unsplash-ortsbilder-telefon-390',
  breite: 390,
  hoehe: 844,
  telefon: true,
  ablauf: async (a) => {
    await a.band('1/6 Startseite: Hero-Foto, ⓘ antippen (Testdaten)')
    await a.oeffnen('/', '.hs-hero h1')
    await a.pause(1500)
    await nachweisZeigen(a, a.seite.locator('.hs-hero .bildnachweis-knopf'))
    await a.band('2/6 Inspirationen: ⓘ in der Kartenecke, Motiv ohne ⓘ')
    const karten = a.seite.locator('#entdecken ul > li .bildnachweis-knopf')
    await nachweisZeigen(a, karten.nth(0))
    await a.zeigen(a.seite.locator('#entdecken ul > li').nth(1))
    await a.pause(1400)
    await nachweisZeigen(a, karten.nth(1))
    await a.band('3/6 Entdecken')
    await a.oeffnen('/entdecken', 'main ul > li:has(article)')
    await nachweisZeigen(a, a.seite.locator('main ul > li:has(article) .bildnachweis-knopf').nth(0))
    await a.band('4/6 Arbeitsbereich: Reisekopf, dann Dunkel über das Menü')
    await a.reise('graz', '.reisekopf-grund img[src^="https://images.unsplash.com/"]', '?ansicht=organisieren')
    await a.pause(1200)
    await nachweisZeigen(a, a.seite.locator('.reisekopf .bildnachweis-knopf'))
    await a.klicken(a.seite.getByRole('button', { name: /Menü/i }).first())
    await a.klicken(a.seite.getByRole('group', { name: 'Darstellung' }).getByRole('button', { name: 'Dunkel' }))
    await a.pause(900)
    await a.seite.keyboard.press('Escape')
    await a.pause(1200)
    await a.band('5/6 Etappen: Miniatur Graz mit eigenem ⓘ (Wien: Motiv)')
    await a.reise('wien-graz', '[data-et-stage-zeile]', '?ansicht=plan')
    await a.pause(1200)
    await a.zeigen(a.seite.locator('[data-et-stage-zeile]').first())
    await a.pause(1000)
    await nachweisZeigen(a, a.seite.locator('[data-et-stage-zeile] .bildnachweis-knopf').first())
    await a.band('6/6 Lissabon und Zermatt: kein passendes Foto, neutrales Motiv (kein Ort behauptet)')
    await a.reise('lissabon', undefined, '?ansicht=organisieren')
    await a.pause(1500)
    await a.reise('zermatt', undefined, '?ansicht=organisieren')
    await a.pause(1800)
  },
})

rmSync(ROH, { recursive: true, force: true })
