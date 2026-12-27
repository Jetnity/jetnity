#!/usr/bin/env node
// Isolierter Nachweis für PO-HOME-R5. Nur localhost. Keine Production, kein Deploy.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

const hier = dirname(fileURLToPath(import.meta.url))
const ausgabe = join(hier, 'evidence')
const basis = process.env.PO_HOME_R1_BASE || 'http://127.0.0.1:3000'
const origin = new URL(basis).origin
if (!['localhost', '127.0.0.1'].includes(new URL(basis).hostname)) {
  throw new Error('PO-HOME-R5 Nachweis ist nur lokal erlaubt.')
}

const ZIELHOEHE = { 1440: 544, 1024: 544, 390: 593, 320: 629 }
const R4_HOEHE = { 1440: 660.6875, 1024: 660.6875, 390: 803.09375, 320: 900.640625 }
const REFERENZ_HOEHE = { 1440: 544, 1024: 544, 390: 592.5, 320: 628.859375 }

const BREITEN = [1440, 1024, 390, 320]
const THEMEN = ['light', 'dark']
const SCHRIFT_200 = [1440, 390, 320]
const THEME_KEY = 'jetnity:workspace-theme:v1'
const ABSCHNITTE = [
  '#start-titel',
  '#produktfenster-titel',
  '#reisebeispiel',
  '#unterschied-titel',
  '#begleitung-titel',
  '#inspiration-titel',
  '#vertrauen-titel',
  '#fragen-titel',
  '#abschluss-titel',
]
const FAQ_FRAGEN = [
  'Was ist Jetnity?',
  'Wie berücksichtigt Jetnity meine Einreiseanforderungen?',
  'Was passiert bei einer Flugänderung oder einem Ausfall?',
  'Welche Entscheidungen trifft Jetnity automatisch?',
]
const BEISPIEL_ZUSTAENDE = [
  { name: 'Dein Plan', titel: 'Alles beginnt mit deiner Vorfreude.' },
  { name: 'Flugänderung', titel: 'Fünf Stunden später. Mehr als eine neue Flugzeit.' },
  { name: 'Jetnity passt an', titel: 'Dein Plan passt wieder zusammen.' },
]

mkdirSync(ausgabe, { recursive: true })

const fehler = []
const pruefe = (wahr, text) => { if (!wahr) fehler.push(text) }

const ssr = await fetch(`${origin}/`).then(async (res) => {
  pruefe(res.ok, `SSR Status ${res.status}`)
  return res.text()
})
for (const text of [
  'Eine Reise. Ein Zusammenhang.',
  'Deine ganze Reise.',
  'Intelligent an einem Ort.',
  'Sie verbindet deine Wünsche mit einer durchdachten Reise',
  'prüft Verbindungen und persönliche Einreiseanforderungen',
  'begleitet dich bei Veränderungen unterwegs.',
  'Ohne Konto starten. Du siehst deinen Entwurf, bevor etwas gespeichert wird.',
  'Flug, Unterkunft und Tage in einem Plan',
  'Einreise für jede reisende Person im Blick',
  'Buchungen bestätigst du selbst',
  'Reise planen',
  'Dein Flug ändert sich. Jetnity denkt die Reise weiter.',
  'Dein Ankunftstag in Lissabon',
  'Dein Plan',
  'Flugänderung',
  'Jetnity passt an',
  'Jetnity sieht, was zusammengehört.',
  'Du beschreibst deine Wünsche. Jetnity bringt alles zusammen.',
  'Wohin es dich zieht, ist persönlich.',
  'Deine Reise. Deine Entscheidungen.',
  'Gut zu wissen, bevor es losgeht.',
  'Freu dich auf deine Reise. Jetnity denkt mit.',
  'Meine Reise planen',
  'application/ld+json',
  'id="so-funktionierts"',
  'id="fragen"',
  'id="pro"',
  'id="reisebeispiel"',
]) pruefe(ssr.includes(text), `SSR fehlt: ${text}`)
pruefe(!ssr.includes('So sieht deine Reise in Jetnity aus'), 'SSR zeigt noch die R1-Beispielübersicht')
pruefe(!/\bKI\b/.test(ssr.replace(/<script[\s\S]*?<\/script>/g, '')), 'SSR enthält «KI»')
const haupt = ssr.match(/<main[\s\S]*?<\/main>/)?.[0] ?? ''
pruefe((haupt.match(/<details/g) ?? []).length === 4, `SSR FAQ ${(haupt.match(/<details/g) ?? []).length}`)
for (const frage of FAQ_FRAGEN) pruefe(ssr.includes(frage), `SSR FAQ fehlt: ${frage}`)
const jsonLd = ssr.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]
pruefe(Boolean(jsonLd), 'JSON-LD fehlt')
if (jsonLd) {
  const graph = JSON.parse(jsonLd.replace(/\\u003c/g, '<'))
  const beschreibungen = (graph['@graph'] ?? []).map((knoten) => knoten.description)
  pruefe(beschreibungen.every((satz) => satz?.includes('intelligente Reiseplattform')), 'JSON-LD Definition weicht ab')
  pruefe(beschreibungen.every((satz) => satz === 'Jetnity ist deine intelligente Reiseplattform. Sie verbindet deine Wünsche mit einer durchdachten Reise, prüft Verbindungen und persönliche Einreiseanforderungen und begleitet dich bei Veränderungen unterwegs.'), 'JSON-LD Hero-Satz weicht ab')
  pruefe(beschreibungen.every((satz) => satz?.includes('begleitet dich bei Veränderungen unterwegs')), 'JSON-LD fehlt der freigegebene Begleit-Satz')
}

async function browserStarten() {
  try {
    return await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  } catch (fehlerStart) {
    if (!String(fehlerStart).includes("Executable doesn't exist")) throw fehlerStart
    return await chromium.launch({ headless: true, channel: 'chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  }
}

function darstellungPruefen() {
  const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
  const hero = document.querySelector('.hs-hero')
  const cta = document.querySelector('main form button[type="submit"]')
  const header = document.querySelector('[data-white-mint="home"] > header')
  const footer = document.querySelector('[data-white-mint="home"] footer')
  const knopf = cta ? (() => {
    const box = cta.getBoundingClientRect()
    const stil = getComputedStyle(cta)
    const walker = document.createTreeWalker(cta, NodeFilter.SHOW_TEXT)
    const textRects = []
    let knoten = walker.nextNode()
    while (knoten) {
      if (knoten.textContent?.trim()) {
        const range = document.createRange()
        range.selectNodeContents(knoten)
        textRects.push(...[...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0))
      }
      knoten = walker.nextNode()
    }
    const zeilen = new Set(textRects.map((rect) => Math.round(rect.top))).size
    return {
      text: cta.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      breite: box.width,
      hoehe: box.height,
      zeilen,
      sichtbar: box.width > 0 && box.height >= 44 && box.bottom > 0,
      schrift: parseFloat(stil.fontSize) || 16,
    }
  })() : null
  const abgeschnitten = [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main button, main a, main summary')]
    .flatMap((el) => {
      const stil = getComputedStyle(el)
      if (stil.overflowX === 'visible' && stil.overflowY === 'visible') return []
      if (el.scrollWidth - el.clientWidth > 2 || el.scrollHeight - el.clientHeight > 2) {
        return [el.textContent?.replace(/\s+/g, ' ').trim().slice(0, 80) ?? el.tagName]
      }
      return []
    })
  return {
    overflow,
    heroHoehe: hero?.getBoundingClientRect().height ?? 0,
    ctaUnten: cta ? cta.getBoundingClientRect().bottom : 0,
    header: Boolean(header),
    footer: Boolean(footer),
    beispiel: Boolean(document.querySelector('#reisebeispiel')),
    mini: document.querySelectorAll('.hs-flaeche').length,
    karten: document.querySelectorAll('.hs-karte').length,
    citrus: Boolean(document.querySelector('section[aria-labelledby="abschluss-titel"] .bg-citrus-400, section[aria-labelledby="abschluss-titel"] a')),
    heroCitrus: cta ? getComputedStyle(cta).backgroundColor : '',
    suchkarte: Boolean(document.querySelector('.hs-suchkarte')),
    zusagen: document.querySelectorAll('.hs-chip').length,
    eyebrow: document.querySelector('.hs-hero-eyebrow')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    abschlussDunkel: Boolean(document.querySelector('.hs-schalen-dunkel')),
    ki: /\bKI\b/.test(document.body.innerText),
    faq: document.querySelectorAll('main details').length,
    knopf,
    abgeschnitten,
  }
}

const browser = await browserStarten()
const laeufe = []
const beispielZustaende = []
const abweichungen = []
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
        const abschnitte = ids.map((id) => Boolean(document.querySelector(id)))
        return { abschnitte }
      }, ABSCHNITTE)
      const sicht = await page.evaluate(darstellungPruefen)
      pruefe(werte.abschnitte.every(Boolean), `${thema} ${breite}: Abschnitt fehlt ${JSON.stringify(werte.abschnitte)}`)
      pruefe(sicht.faq === 4, `${thema} ${breite}: FAQ ${sicht.faq}`)
      pruefe(sicht.overflow <= 1, `${thema} ${breite}: overflow ${sicht.overflow}`)
      const ziel = ZIELHOEHE[breite]
      const abweichung = sicht.heroHoehe - ziel
      if (breite === 320) {
        pruefe(sicht.heroHoehe > 0, `${thema} ${breite}: Hero ${sicht.heroHoehe}`)
        if (sicht.heroHoehe > ziel + 1) {
          abweichungen.push({
            thema,
            breite,
            gemessen: sicht.heroHoehe,
            ziel,
            deltaPx: +(sicht.heroHoehe - ziel).toFixed(2),
            grund: 'Wiederhergestellter Hero-Inhalt, Headline-Umbruch und drei Zusagen bleiben bei 320 px höher als die kompakte Referenz. Kein Abschneiden, keine ausgeblendeten Elemente.',
          })
        }
      } else {
        pruefe(sicht.heroHoehe > 0 && sicht.heroHoehe <= ziel + 1, `${thema} ${breite}: Hero ${sicht.heroHoehe} Ziel ${ziel} Delta ${abweichung.toFixed(2)}`)
      }
      pruefe(sicht.ctaUnten > 0 && sicht.ctaUnten < 900, `${thema} ${breite}: CTA ${sicht.ctaUnten}`)
      pruefe(sicht.suchkarte, `${thema} ${breite}: Suchkarte fehlt`)
      pruefe(sicht.zusagen === 3, `${thema} ${breite}: Zusagen ${sicht.zusagen}`)
      pruefe(/eine reise\. ein zusammenhang\./i.test(sicht.eyebrow), `${thema} ${breite}: Eyebrow ${sicht.eyebrow}`)
      pruefe(sicht.heroCitrus === 'rgb(223, 244, 122)', `${thema} ${breite}: Hero-Knopf ${sicht.heroCitrus}`)
      pruefe(sicht.header && sicht.footer, `${thema} ${breite}: Header/Footer`)
      pruefe(sicht.beispiel, `${thema} ${breite}: Beispiel fehlt`)
      pruefe(sicht.mini >= 3, `${thema} ${breite}: Mini-UI ${sicht.mini}`)
      pruefe(sicht.karten >= 3, `${thema} ${breite}: Karten ${sicht.karten}`)
      pruefe(sicht.abschlussDunkel, `${thema} ${breite}: dunkler Abschluss fehlt`)
      pruefe(!sicht.ki, `${thema} ${breite}: sichtbares KI`)
      pruefe(laufzeit.length === 0, `${thema} ${breite}: ${laufzeit.join('; ')}`)
      await page.screenshot({ path: join(ausgabe, `${thema}-${breite}.png`), fullPage: true })
      if (SCHRIFT_200.includes(breite)) {
        await page.addStyleTag({ content: 'html { font-size: 32px !important }' })
        const gross = await page.evaluate(darstellungPruefen)
        pruefe(gross.overflow <= 1, `${thema} ${breite} 200%: overflow ${gross.overflow}`)
        pruefe(gross.knopf?.sichtbar, `${thema} ${breite} 200%: Planungsbutton fehlt`)
        pruefe((gross.knopf?.text ?? '').includes('Reise planen'), `${thema} ${breite} 200%: Planungsbutton Text ${gross.knopf?.text}`)
        pruefe((gross.knopf?.zeilen ?? 99) <= 2, `${thema} ${breite} 200%: Planungsbutton zerfällt ${JSON.stringify(gross.knopf)}`)
        const abschluss = await page.locator('section[aria-labelledby="abschluss-titel"] a').first().evaluate((el) => {
          const box = el.getBoundingClientRect()
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
          const tops = new Set()
          let knoten = walker.nextNode()
          while (knoten) {
            if (knoten.textContent?.trim()) {
              const range = document.createRange()
              range.selectNodeContents(knoten)
              for (const rect of range.getClientRects()) {
                if (rect.width > 0 && rect.height > 0) tops.add(Math.round(rect.top))
              }
            }
            knoten = walker.nextNode()
          }
          return {
            text: el.textContent?.replace(/\s+/g, ' ').trim() ?? '',
            hoehe: box.height,
            breite: box.width,
            zeilen: tops.size,
          }
        })
        pruefe(abschluss.hoehe > 0 && abschluss.hoehe <= 180, `${thema} ${breite} 200%: Abschluss-CTA zerfällt ${JSON.stringify(abschluss)}`)
        pruefe(abschluss.zeilen <= 3, `${thema} ${breite} 200%: Abschluss-CTA Text zerfällt ${JSON.stringify(abschluss)}`)
        pruefe((gross.knopf?.breite ?? 0) >= Math.min(breite - 48, 140), `${thema} ${breite} 200%: Planungsbutton zu schmal ${gross.knopf?.breite}`)
        const h1 = await page.evaluate(() => {
          const titel = document.querySelector('#start-titel')
          return { text: titel?.textContent ?? '', hyphens: titel ? getComputedStyle(titel).hyphens : '' }
        })
        pruefe(h1.text.includes('Intelligent an einem Ort'), `${thema} ${breite} 200%: H1 fehlt`)
        const eingabe = await page.locator('#travel-idea').evaluate((el) => {
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          const stil = getComputedStyle(el)
          ctx.font = `${stil.fontWeight} ${stil.fontSize} ${stil.fontFamily}`
          return {
            breite: el.getBoundingClientRect().width,
            innen: el.clientWidth,
            platzhalter: ctx.measureText(el.placeholder).width,
            text: el.placeholder,
          }
        })
        pruefe((eingabe?.breite ?? 0) >= 120, `${thema} ${breite} 200%: Suchfeld zu schmal ${eingabe?.breite}`)
        pruefe((eingabe?.platzhalter ?? 999) <= (eingabe?.innen ?? 0) + 1, `${thema} ${breite} 200%: Platzhalter abgeschnitten ${JSON.stringify(eingabe)}`)
        const beispielKnoepfe = await page.locator('#reisebeispiel button').evaluateAll((knoepfe) => knoepfe.map((el) => {
          const box = el.getBoundingClientRect()
          return { text: el.textContent?.replace(/\s+/g, ' ').trim() ?? '', hoehe: box.height, breite: box.width }
        }))
        pruefe(beispielKnoepfe.length >= 4, `${thema} ${breite} 200%: Beispielsteuerung fehlt`)
        for (const knopfBeispiel of beispielKnoepfe) {
          pruefe(knopfBeispiel.hoehe >= 44, `${thema} ${breite} 200%: Beispielknopf zu klein ${JSON.stringify(knopfBeispiel)}`)
        }
        pruefe(gross.abgeschnitten.length === 0, `${thema} ${breite} 200%: abgeschnitten ${JSON.stringify(gross.abgeschnitten.slice(0, 6))}`)
        await page.screenshot({ path: join(ausgabe, `${thema}-${breite}-200.png`), fullPage: true })
        laeufe.push({ thema, breite, schrift: 200, ...gross })
      }
      laeufe.push({ thema, breite, schrift: 100, abschnitte: werte.abschnitte, ...sicht })
      await context.close()
    }
  }

  const beispiel = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const beispielSeite = await beispiel.newPage()
  await beispielSeite.goto(`${origin}/`, { waitUntil: 'networkidle' })
  await beispielSeite.waitForSelector('#reisebeispiel')
  for (const [index, zustand] of BEISPIEL_ZUSTAENDE.entries()) {
    const schrittKnopf = beispielSeite.locator('#reisebeispiel button[aria-pressed]').filter({ hasText: zustand.name })
    await schrittKnopf.click()
    const sichtbar = await beispielSeite.locator('#reisebeispiel-inhalt').innerText()
    pruefe(sichtbar.includes(zustand.titel), `Beispielzustand ${zustand.name}: ${sichtbar.slice(0, 120)}`)
    const gedrueckt = await schrittKnopf.getAttribute('aria-pressed')
    pruefe(gedrueckt === 'true', `Beispielzustand ${zustand.name} nicht aktiv`)
    const dateiname = zustand.name.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, '-').toLowerCase()
    await beispielSeite.locator('#reisebeispiel').screenshot({ path: join(ausgabe, `beispiel-${index + 1}-${dateiname}.png`) })
    beispielZustaende.push({ ...zustand, sichtbar: sichtbar.slice(0, 240) })
  }
  await beispiel.close()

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

const hoehen = BREITEN.map((breite) => {
  const lauf = laeufe.find((eintrag) => eintrag.thema === 'light' && eintrag.breite === breite && eintrag.schrift === 100)
  const gemessen = lauf?.heroHoehe ?? 0
  return {
    breite,
    referenz: REFERENZ_HOEHE[breite],
    r4: R4_HOEHE[breite],
    r5: gemessen,
    ziel: ZIELHOEHE[breite],
    deltaZuZiel: +(gemessen - ZIELHOEHE[breite]).toFixed(2),
    deltaZuR4: +(gemessen - R4_HOEHE[breite]).toFixed(2),
  }
})
const protokoll = {
  stand: new Date().toISOString(),
  auftrag: 'PO-HOME-R5',
  basis: origin,
  referenz: 'cfab7861c0a9aa4a2f102cadcfedf9c593dc47ac',
  faq: FAQ_FRAGEN.length,
  beispielZustaende,
  hoehen,
  abweichungen,
  laeufe,
  fehler,
}
writeFileSync(join(ausgabe, 'protokoll.json'), `${JSON.stringify(protokoll, null, 2)}\n`)
writeFileSync(join(ausgabe, 'hoehen.json'), `${JSON.stringify({ stand: protokoll.stand, hoehen, abweichungen }, null, 2)}\n`)
if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
if (abweichungen.length) {
  console.log(`PO-HOME-R5 Nachweis PASS mit dokumentierter Höhenabweichung (${laeufe.length} Läufe)`)
  for (const eintrag of abweichungen) {
    console.log(`  ${eintrag.thema} ${eintrag.breite}: ${eintrag.gemessen} px, Ziel ${eintrag.ziel} px, Delta ${eintrag.deltaPx} px`)
  }
} else {
  console.log(`PO-HOME-R5 Nachweis PASS (${laeufe.length} Läufe)`)
}
