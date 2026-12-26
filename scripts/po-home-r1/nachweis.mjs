#!/usr/bin/env node
// Isolierter Nachweis für PO-HOME-R1/R2. Nur localhost. Keine Production, kein Deploy.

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
const SCHRIFT_200 = [1440, 390, 320]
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

function darstellungPruefen() {
  const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
  const hero = document.querySelector('.hs-hero')
  const cta = document.querySelector('main form button[type="submit"]')
  const header = document.querySelector('[data-white-mint="home"] > header')
  const footer = document.querySelector('[data-white-mint="home"] footer')
  const preise = [...document.querySelectorAll('#reisebeispiel [data-preis]')].map((el) => {
    const stil = getComputedStyle(el)
    const rects = [...el.getClientRects()]
    return {
      text: el.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      nowrap: stil.whiteSpace === 'nowrap',
      zeilen: rects.length,
      hoehe: el.getBoundingClientRect().height,
      schrift: parseFloat(stil.fontSize) || 16,
    }
  })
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
  const schritte = [...document.querySelectorAll('.hs-beispiel-schritt strong')].map((text) => {
    const box = text.getBoundingClientRect()
    return {
      titel: text.textContent?.trim() ?? '',
      breite: box.width,
      hoehe: box.height,
    }
  })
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
    beispiel: document.body.innerText.includes('So sieht deine Reise in Jetnity aus'),
    mini: document.querySelectorAll('.hs-flaeche').length,
    ki: /\bKI\b/.test(document.body.innerText),
    faq: document.querySelectorAll('main details').length,
    preise,
    knopf,
    schritte,
    abgeschnitten,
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
        const abschnitte = ids.map((id) => Boolean(document.querySelector(id)))
        return { abschnitte }
      }, ABSCHNITTE)
      const sicht = await page.evaluate(darstellungPruefen)
      pruefe(werte.abschnitte.every(Boolean), `${thema} ${breite}: Abschnitt fehlt ${JSON.stringify(werte.abschnitte)}`)
      pruefe(sicht.faq === 11, `${thema} ${breite}: FAQ ${sicht.faq}`)
      pruefe(sicht.overflow <= 1, `${thema} ${breite}: overflow ${sicht.overflow}`)
      pruefe(sicht.heroHoehe > 0 && sicht.heroHoehe < 780, `${thema} ${breite}: Hero ${sicht.heroHoehe}`)
      pruefe(sicht.ctaUnten > 0 && sicht.ctaUnten < 900, `${thema} ${breite}: CTA ${sicht.ctaUnten}`)
      pruefe(sicht.header && sicht.footer, `${thema} ${breite}: Header/Footer`)
      pruefe(sicht.beispiel, `${thema} ${breite}: Beispiel fehlt`)
      pruefe(sicht.mini >= 3, `${thema} ${breite}: Mini-UI ${sicht.mini}`)
      pruefe(!sicht.ki, `${thema} ${breite}: sichtbares KI`)
      pruefe(laufzeit.length === 0, `${thema} ${breite}: ${laufzeit.join('; ')}`)
      pruefe(sicht.preise.length > 0, `${thema} ${breite}: keine Beispielpreise`)
      for (const preis of sicht.preise) {
        pruefe(preis.nowrap && preis.zeilen === 1, `${thema} ${breite}: Preis umgebrochen ${JSON.stringify(preis)}`)
        pruefe(/CHF\s*[\d’']+\.\d{2}/.test(preis.text), `${thema} ${breite}: Preistext ${preis.text}`)
      }
      pruefe(sicht.preise.some((preis) => preis.text.includes('1’250.00') || preis.text.includes("1'250.00")), `${thema} ${breite}: Gesamtbetrag fehlt`)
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
        pruefe(abschluss.hoehe > 0 && abschluss.hoehe <= 160, `${thema} ${breite} 200%: Abschluss-CTA zerfällt ${JSON.stringify(abschluss)}`)
        pruefe(abschluss.zeilen <= 3, `${thema} ${breite} 200%: Abschluss-CTA Text zerfällt ${JSON.stringify(abschluss)}`)
        if (breite <= 390) {
          pruefe(abschluss.breite >= breite - 96, `${thema} ${breite} 200%: Abschluss-CTA zu schmal ${JSON.stringify(abschluss)}`)
        }
        pruefe((gross.knopf?.breite ?? 0) >= Math.min(breite - 48, 140), `${thema} ${breite} 200%: Planungsbutton zu schmal ${gross.knopf?.breite}`)
        const h1 = await page.evaluate(() => {
          const titel = document.querySelector('#start-titel')
          const walker = document.createTreeWalker(titel, NodeFilter.SHOW_TEXT)
          const zeilen = []
          let knoten = walker.nextNode()
          while (knoten) {
            if (knoten.textContent?.trim()) {
              const range = document.createRange()
              range.selectNodeContents(knoten)
              for (const rect of range.getClientRects()) {
                if (rect.width > 0) zeilen.push(knoten.textContent.slice(0, 40))
              }
            }
            knoten = walker.nextNode()
          }
          return { text: titel?.textContent ?? '', breite: titel?.getBoundingClientRect().width ?? 0, hyphens: getComputedStyle(titel).hyphens }
        })
        pruefe(h1.text.includes('Intelligent an einem Ort'), `${thema} ${breite} 200%: H1 fehlt`)
        pruefe(h1.hyphens === 'manual' || breite >= 1024, `${thema} ${breite} 200%: H1 Silbentrennung ${h1.hyphens}`)
        const engeWoerter = await page.evaluate(() => {
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          return [...document.querySelectorAll('main h1, main h2, main h3')].flatMap((el) => {
            const stil = getComputedStyle(el)
            ctx.font = `${stil.fontWeight} ${stil.fontSize} ${stil.fontFamily}`
            const box = el.getBoundingClientRect().width
            return (el.textContent || '').split(/\s+/).filter(Boolean).flatMap((wort) => {
              const breiteWort = ctx.measureText(wort).width
              return breiteWort > box + 1 ? [`${wort} ${Math.round(breiteWort)}>${Math.round(box)}`] : []
            })
          }).slice(0, 8)
        })
        pruefe(engeWoerter.length === 0, `${thema} ${breite} 200%: Überschriftwort breiter als die Spalte ${JSON.stringify(engeWoerter)}`)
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
        for (const preis of gross.preise) {
          pruefe(preis.nowrap && preis.zeilen === 1, `${thema} ${breite} 200%: Preis umgebrochen ${JSON.stringify(preis)}`)
        }
        const preisUeberlauf = await page.evaluate(() => [...document.querySelectorAll('#reisebeispiel [data-preis]')].flatMap((el) => {
          const box = el.getBoundingClientRect()
          const karte = el.closest('article')?.getBoundingClientRect()
          return karte && box.right > karte.right - 4 ? [el.textContent] : []
        }))
        pruefe(preisUeberlauf.length === 0, `${thema} ${breite} 200%: Preis ragt aus der Karte ${JSON.stringify(preisUeberlauf)}`)
        for (const schritt of gross.schritte) {
          pruefe(schritt.breite >= 96, `${thema} ${breite} 200%: Schrittspalte zu schmal ${JSON.stringify(schritt)}`)
        }
        pruefe(gross.abgeschnitten.length === 0, `${thema} ${breite} 200%: abgeschnitten ${JSON.stringify(gross.abgeschnitten.slice(0, 6))}`)
        const zerstueckelt = await page.evaluate(() => {
          const funde = []
          const wurzel = document.querySelector('main')
          if (!wurzel) return ['main fehlt']
          const walker = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT)
          let knoten = walker.nextNode()
          while (knoten) {
            const text = knoten.textContent?.replace(/\s+/g, ' ').trim() ?? ''
            if (text.length >= 4) {
              const range = document.createRange()
              range.selectNodeContents(knoten)
              const zeilen = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0)
              const schrift = parseFloat(getComputedStyle(knoten.parentElement).fontSize) || 16
              if (zeilen.some((rect) => rect.width < schrift * 1.15) && zeilen.length >= 3) {
                funde.push(text.slice(0, 48))
              }
            }
            knoten = walker.nextNode()
          }
          return funde.slice(0, 8)
        })
        pruefe(zerstueckelt.length === 0, `${thema} ${breite} 200%: Wort zerfällt ${JSON.stringify(zerstueckelt)}`)
        await page.screenshot({ path: join(ausgabe, `${thema}-${breite}-200.png`), fullPage: true })
        laeufe.push({ thema, breite, schrift: 200, ...gross })
      }
      laeufe.push({ thema, breite, schrift: 100, abschnitte: werte.abschnitte, ...sicht })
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
console.log(`PO-HOME-R2 Nachweis PASS (${laeufe.length} Läufe)`)
