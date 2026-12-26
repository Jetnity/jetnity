#!/usr/bin/env node
// Isolierter Nachweis für PO-HOME-R1. Nur localhost. Keine Production, kein Deploy.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

const hier = dirname(fileURLToPath(import.meta.url))
const ausgabe = join(hier, 'evidence')
const basis = process.env.PO_HOME_R1_BASE || 'http://127.0.0.1:3000'
const origin = new URL(basis).origin
if (!['localhost', '127.0.0.1'].includes(new URL(basis).hostname)) {
  throw new Error('PO-HOME-R1 Nachweis ist nur lokal erlaubt.')
}

const BREITEN = [1440, 1024, 390, 320]
const THEMEN = ['light', 'dark']
const THEME_KEY = 'jetnity:workspace-theme:v1'
const ABSCHNITTE = [
  '#start-titel',
  '#produktfenster-titel',
  '#unterschied-titel',
  '#begleitung-titel',
  '#inspiration-titel',
  '#vertrauen-titel',
  '#fragen-titel',
  '#abschluss-titel',
]
const FAQ_FRAGEN = [
  'Was ist Jetnity?',
  'Wie plane ich eine Reise mit Jetnity?',
  'Was muss ich bei der Einreise beachten?',
  'Welche Rolle spielen Reisepass und Zwischenstopps?',
  'Woher stammen die Einreiseinformationen?',
  'Was kostet Jetnity?',
  'Brauche ich ein Konto?',
  'Bucht Jetnity für mich?',
  'Was passiert bei Änderungen meiner Reise?',
  'Was passiert, wenn sich mein Flug ändert?',
  'Sind die Angaben zur Einreise verbindlich?',
]

mkdirSync(ausgabe, { recursive: true })

const fehler = []
const pruefe = (wahr, text) => { if (!wahr) fehler.push(text) }

const ssr = await fetch(`${origin}/`).then(async (res) => {
  pruefe(res.ok, `SSR Status ${res.status}`)
  return res.text()
})
for (const text of [
  'Deine ganze Reise.',
  'Intelligent an einem Ort.',
  'So sieht deine Reise in Jetnity aus',
  'Was in deiner Reise zusammengehört.',
  'Du nennst dein Ziel. Jetnity hält den Plan zusammen.',
  'Deine Reise. Deine Entscheidungen.',
  'Häufige Fragen',
  'Jetnity überwacht keine Flüge',
  'application/ld+json',
  'id="so-funktionierts"',
  'id="fragen"',
  'id="pro"',
]) pruefe(ssr.includes(text), `SSR fehlt: ${text}`)
pruefe(!/\bKI\b/.test(ssr.replace(/<script[\s\S]*?<\/script>/g, '')), 'SSR enthält «KI»')
const haupt = ssr.match(/<main[\s\S]*?<\/main>/)?.[0] ?? ''
pruefe((haupt.match(/<details/g) ?? []).length === 11, `SSR FAQ ${(haupt.match(/<details/g) ?? []).length}`)
for (const frage of FAQ_FRAGEN) pruefe(ssr.includes(frage), `SSR FAQ fehlt: ${frage}`)
const jsonLd = ssr.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]
pruefe(Boolean(jsonLd), 'JSON-LD fehlt')
if (jsonLd) {
  const graph = JSON.parse(jsonLd.replace(/\\u003c/g, '<'))
  const beschreibungen = (graph['@graph'] ?? []).map((knoten) => knoten.description)
  pruefe(beschreibungen.every((satz) => satz?.includes('intelligente Reiseplattform')), 'JSON-LD Definition weicht ab')
}

async function browserStarten() {
  try {
    return await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  } catch (fehler) {
    if (!String(fehler).includes("Executable doesn't exist")) throw fehler
    return await chromium.launch({ headless: true, channel: 'chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  }
}

const browser = await browserStarten()
const laeufe = []
try {
  for (const thema of THEMEN) {
    for (const breite of BREITEN) {
      const context = await browser.newContext({
        viewport: { width: breite, height: 900 },
        reducedMotion: 'reduce',
      })
      await context.addInitScript(`try{localStorage.setItem(${JSON.stringify(THEME_KEY)}, ${JSON.stringify(thema)})}catch(e){}`)
      const page = await context.newPage()
      const laufzeit = []
      page.on('pageerror', (error) => laufzeit.push(error.message))
      await page.goto(`${origin}/`, { waitUntil: 'networkidle' })
      await page.waitForSelector('#start-titel')
      const werte = await page.evaluate((ids) => {
        const hero = document.querySelector('.hs-hero')
        const cta = document.querySelector('main form button[type="submit"]')
        const header = document.querySelector('[data-white-mint="home"] > header')
        const footer = document.querySelector('[data-white-mint="home"] footer')
        return {
          abschnitte: ids.map((id) => Boolean(document.querySelector(id))),
          faq: document.querySelectorAll('main details').length,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          heroHoehe: hero?.getBoundingClientRect().height ?? 0,
          ctaUnten: cta ? cta.getBoundingClientRect().bottom : 0,
          header: Boolean(header),
          footer: Boolean(footer),
          beispiel: document.body.innerText.includes('So sieht deine Reise in Jetnity aus'),
          mini: document.querySelectorAll('.hs-flaeche').length,
          ki: /\bKI\b/.test(document.body.innerText),
        }
      }, ABSCHNITTE)
      pruefe(werte.abschnitte.every(Boolean), `${thema} ${breite}: Abschnitt fehlt ${JSON.stringify(werte.abschnitte)}`)
      pruefe(werte.faq === 11, `${thema} ${breite}: FAQ ${werte.faq}`)
      pruefe(werte.overflow <= 1, `${thema} ${breite}: overflow ${werte.overflow}`)
      pruefe(werte.heroHoehe > 0 && werte.heroHoehe < 780, `${thema} ${breite}: Hero ${werte.heroHoehe}`)
      pruefe(werte.ctaUnten > 0 && werte.ctaUnten < 900, `${thema} ${breite}: CTA ${werte.ctaUnten}`)
      pruefe(werte.header && werte.footer, `${thema} ${breite}: Header/Footer`)
      pruefe(werte.beispiel, `${thema} ${breite}: Beispiel fehlt`)
      pruefe(werte.mini >= 3, `${thema} ${breite}: Mini-UI ${werte.mini}`)
      pruefe(!werte.ki, `${thema} ${breite}: sichtbares KI`)
      pruefe(laufzeit.length === 0, `${thema} ${breite}: ${laufzeit.join('; ')}`)
      await page.screenshot({ path: join(ausgabe, `${thema}-${breite}.png`), fullPage: true })
      if (breite === 320 || breite === 1440) {
        await page.addStyleTag({ content: 'html { font-size: 32px !important }' })
        const gross = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        pruefe(gross <= 1, `${thema} ${breite} 200%: overflow ${gross}`)
        await page.screenshot({ path: join(ausgabe, `${thema}-${breite}-200.png`), fullPage: true })
      }
      laeufe.push({ thema, breite, ...werte })
      await context.close()
    }
  }

  const gast = await browser.newContext({ viewport: { width: 390, height: 900 } })
  const gastSeite = await gast.newPage()
  await gastSeite.goto(`${origin}/planen`, { waitUntil: 'networkidle' })
  await gastSeite.goto(`${origin}/`, { waitUntil: 'networkidle' })
  const fortsetzen = await gastSeite.getByRole('link', { name: /Reise fortsetzen|In eigenen Worten beschreiben|Meine Reise planen/ }).count()
  pruefe(fortsetzen > 0, 'Planungseinstieg fehlt')
  await gastSeite.screenshot({ path: join(ausgabe, 'planen-einstieg-390.png'), fullPage: false })
  await gast.close()
} finally {
  await browser.close()
}

const protokoll = {
  stand: new Date().toISOString(),
  basis: origin,
  faq: FAQ_FRAGEN.length,
  laeufe,
  fehler,
}
writeFileSync(join(ausgabe, 'protokoll.json'), `${JSON.stringify(protokoll, null, 2)}\n`)
if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log(`PO-HOME-R1 Nachweis PASS (${laeufe.length} Läufe)`)
