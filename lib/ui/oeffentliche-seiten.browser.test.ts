// lib/ui/oeffentliche-seiten.browser.test.ts
//
// Alle öffentlichen Seiten mit Kopf und Fuss, wie sie der Server ausliefert, mit dem echten Projekt-CSS:
// in Hell und Dunkel, auf Desktop, Telefon und bei 200 % Schrift. Geprüft wird, was man sieht:
// Kontrast, waagrechtes Scrollen, genau eine h1, lückenlose Überschriften, Tippflächen und Linkziele.

import '@/lib/ui/test-helfer/css-leer'
import assert from 'node:assert/strict'
import { globSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { createElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as esbuild from 'esbuild'
import { AppRouterContext, type AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import { chromium, type Browser, type Page } from 'playwright'

import DatenquellenPage from '@/app/(public)/datenquellen/page'
import EinreisePage from '@/app/(public)/einreise/page'
import EntdeckenSeite from '@/app/(public)/entdecken/page'
import PublicError from '@/app/(public)/error'
import KontoGeloeschtSeite from '@/app/(public)/konto-geloescht/page'
import HomePage from '@/app/(public)/page'
import TermsPage from '@/app/(public)/terms/page'
import AccountError from '@/app/account/error'
import NotFoundView from '@/components/layout/NotFoundView'
import { PrivacyBeeAnsicht } from '@/components/legal/PrivacyBeeEinbettung'
import { Rechtsseite } from '@/components/legal/Rechtsseite'
import { BildnachweisKnopf } from '@/components/ui/bildnachweis'
import PublicChrome from '@/components/workspace/PublicChrome'
import { UNSPLASH_LIZENZ_URL, type UnsplashFoto } from '@/lib/travel-images/foto'
import { paarePruefen, type Paar } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { WORKSPACE_THEME_BOOT, WORKSPACE_THEME_KEY } from '@/lib/ui/workspace-theme-boot'

declare global {
  interface Window { __oeffentlich?: { paareSammeln: (wurzel: ParentNode | null) => Paar[] } }
}

const ROUTER = { push() {}, replace() {}, back() {}, forward() {}, refresh() {}, prefetch() {} } as unknown as AppRouterInstance
const fehler = Object.assign(new Error('synthetisch'), { digest: '2418273645' })

function seite(pfad: string, inhalt: ReactNode): string {
  return renderToStaticMarkup(
    createElement(AppRouterContext.Provider, { value: ROUTER },
      createElement(PathnameContext.Provider, { value: pfad }, createElement(PublicChrome, null, inhalt))),
  )
}

const SEITEN: Record<string, { pfad: string; inhalt: () => ReactNode | Promise<ReactNode>; erwartet: string[] }> = {
  start: { pfad: '/', inhalt: () => HomePage(), erwartet: ['Deine ganze Reise.', 'Dein Flug ändert sich. Jetnity denkt die Reise weiter.', 'Häufige Fragen', 'Meine Reise planen'] },
  entdecken: { pfad: '/entdecken', inhalt: () => EntdeckenSeite({}), erwartet: ['Wohin soll es gehen?', 'Mit dieser Idee planen', 'Alle Themen'] },
  einreise: { pfad: '/einreise', inhalt: () => createElement(EinreisePage), erwartet: ['Einreise und Visum prüfen', 'Zielland'] },
  impressum: { pfad: '/impressum', inhalt: () => rechtstext('impressum'), erwartet: ['Impressum'] },
  datenschutz: { pfad: '/privacy', inhalt: () => rechtstext('datenschutz'), erwartet: ['Datenschutzerklärung bei PrivacyBee'] },
  agb: { pfad: '/terms', inhalt: () => createElement(TermsPage), erwartet: ['Jetnity Nutzungsbedingungen / AGB', '1. Betreiber und Kontakt'] },
  datenquellen: { pfad: '/datenquellen', inhalt: () => createElement(DatenquellenPage), erwartet: ['Ortsdaten: GeoNames'] },
  '404': { pfad: '/gibt-es-nicht', inhalt: () => createElement(NotFoundView), erwartet: ['Diese Seite gibt es nicht', 'Zur Startseite'] },
  'konto-geloescht': { pfad: '/konto-geloescht', inhalt: () => createElement(KontoGeloeschtSeite), erwartet: ['Konto gelöscht'] },
  fehler: { pfad: '/entdecken', inhalt: () => createElement(PublicError, { error: fehler, reset() {} }), erwartet: ['Erneut versuchen', 'info@jetnity.ch'] },
  'fehler-konto': { pfad: '/entdecken', inhalt: () => createElement(AccountError, { error: fehler, reset() {} }), erwartet: ['Dieser Bereich lädt gerade nicht'] },
}

const FOTO: UnsplashFoto = {
  quelle: 'unsplash', src: '/foto.jpg', srcKlein: '/foto.jpg', alt: 'Synthetisches Bild', fotograf: 'Alex Beispiel',
  fotografUrl: 'https://unsplash.com/@beispiel', fotoUrl: 'https://unsplash.com/photos/beispiel', plattformUrl: 'https://unsplash.com/', lizenzUrl: UNSPLASH_LIZENZ_URL,
}

function rechtstext(flaeche: 'impressum' | 'datenschutz'): ReactElement {
  return createElement(Rechtsseite, null, createElement(PrivacyBeeAnsicht, { flaeche, einbetten: false, phase: 'aus', vendorHatUeberschrift: false }))
}

const markup: Record<string, string> = {}
let css = ''
let sammler = ''
let browser: Browser

before(async () => {
  for (const [name, { pfad, inhalt }] of Object.entries(SEITEN)) markup[name] = seite(pfad, await inhalt())
  const nachweis = renderToStaticMarkup(createElement(BildnachweisKnopf, { foto: FOTO }))
  markup.bildnennung = `<div data-white-mint="home">${nachweis}</div><div class="workspace-shell"><div class="workspace-content">${nachweis}</div></div>`
  css = await projektCss()
  const gebaut = await esbuild.build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: 'iife', globalName: '__oeffentlich', platform: 'browser',
    stdin: { resolveDir: process.cwd(), contents: "export { paareSammeln } from './lib/ui/white-mint-home-workspace-1/kontrast-audit'" },
    footer: { js: 'window.__oeffentlich = __oeffentlich;' },
  })
  sammler = gebaut.outputFiles[0]!.text
  const args = ['--no-sandbox', '--disable-dev-shm-usage']
  browser = await chromium.launch({ headless: true, args }).catch(() => chromium.launch({ headless: true, channel: 'chrome', args }))
}, { timeout: 120_000 })

after(async () => { await browser?.close() })

async function oeffnen(name: string, thema: 'light' | 'dark' = 'light'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  // esbuild umhüllt benannte Funktionen; im Browser fehlt dieser Helfer.
  const start = `globalThis.__name=(fn)=>fn;localStorage.setItem(${JSON.stringify(WORKSPACE_THEME_KEY)}, ${JSON.stringify(thema)});${WORKSPACE_THEME_BOOT}`
  await page.route('**/*', (route) => route.request().resourceType() === 'document'
    ? route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="de"><head><meta name="viewport" content="width=device-width, initial-scale=1"><script>${start}</script><style>${css}</style></head><body class="min-h-screen text-foreground antialiased">${markup[name]}<script>${sammler}</script></body></html>`,
    })
    : route.abort())
  await page.goto('http://127.0.0.1/', { waitUntil: 'domcontentloaded' })
  return page
}

describe('Öffentliche Seiten in Hell und Dunkel', () => {
  for (const name of Object.keys(SEITEN)) {
    test(`${name}: lesbar in beiden Darstellungen, ohne waagrechtes Scrollen, mit sauberer Gliederung`, async () => {
      const gruende: string[] = []
      const page = await oeffnen(name)
      for (const thema of ['light', 'dark'] as const) {
        await page.evaluate((wert) => { document.documentElement.setAttribute('data-workspace-theme', wert); document.documentElement.style.fontSize = '' }, thema)
        for (const breite of [1440, 390, 320]) {
          await page.setViewportSize({ width: breite, height: 900 })
          const lage = `${name} ${thema} ${breite}`
          const { paare, ueberlauf, ebenen, h1, klein, grund } = await page.evaluate(() => {
            for (const details of document.querySelectorAll('details')) details.open = !details.matches('.workspace-account')
            const ueberschriften = [...document.querySelectorAll('main :is(h1, h2, h3, h4)')]
            const klein = [...document.querySelectorAll('main :is(a, button, summary), footer :is(a, button)')].flatMap((el) => {
              const kasten = el.getBoundingClientRect()
              // Links im Fliesstext sind von der Mindesthöhe ausgenommen (WCAG 2.5.8, Inline).
              if (!kasten.height || getComputedStyle(el).display === 'inline') return []
              return kasten.height < 43.5 ? [`${el.textContent?.trim()} ${kasten.height}`] : []
            })
            return {
              paare: window.__oeffentlich!.paareSammeln(document.querySelector('[data-white-mint="home"]')),
              ueberlauf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              ebenen: ueberschriften.map((el) => Number(el.tagName[1])),
              h1: ueberschriften.filter((el) => el.tagName === 'H1').length,
              klein,
              grund: getComputedStyle(document.querySelector('[data-white-mint="home"]')!).backgroundColor,
            }
          })
          const urteil = paarePruefen(paare, SEITEN[name]!.erwartet)
          gruende.push(...urteil.fehler.map((eintrag) => `${lage}: ${eintrag}`), ...klein.map((eintrag) => `${lage}: Tippfläche ${eintrag}`))
          if (ueberlauf > 0) gruende.push(`${lage}: Überlauf ${ueberlauf}`)
          if (h1 !== 1) gruende.push(`${lage}: ${h1} × h1`)
          ebenen.forEach((ebene, index) => { if (index > 0 && ebene > ebenen[index - 1]! + 1) gruende.push(`${lage}: Überschrift springt auf h${ebene}`) })
          assert.equal(grund, thema === 'dark' ? 'rgb(17, 21, 20)' : 'rgb(242, 247, 244)', lage)
        }
        const ueberlauf = await page.evaluate(() => {
          document.documentElement.style.fontSize = '32px'
          return document.documentElement.scrollWidth - document.documentElement.clientWidth
        })
        if (ueberlauf > 1) gruende.push(`${name} ${thema} 320 bei 200 % Schrift: Überlauf ${ueberlauf}`)
      }
      await page.close()
      assert.deepEqual([...new Set(gruende)], [])
    })
  }

  test('Text im Hero hält auf einem weissen Foto 4,5 : 1, am hellsten Bildpunkt hinter jeder Zeile gemessen', async () => {
    const page = await oeffnen('start')
    await page.addStyleTag({ content: '.hs-hero-bild{background:#fff}.hs-hero-bild>*{display:none}' })
    const messlatte = await browser.newPage()
    await messlatte.setContent('<script>globalThis.__name=(fn)=>fn</script>')
    for (const [breite, schrift] of [[320, 16], [390, 16], [768, 16], [1024, 16], [1250, 16], [1440, 16], [1920, 16], [390, 32], [1440, 32]] as const) {
      await page.setViewportSize({ width: breite, height: 2400 })
      const zeilen = await page.evaluate((groesse) => {
        document.documentElement.style.fontSize = `${groesse}px`
        const kaesten: { text: string; x: number; y: number; b: number; h: number }[] = []
        for (const el of document.querySelectorAll<HTMLElement>('.hs-hero-inhalt > :is(h1, p)')) {
          const lauf = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
          while (lauf.nextNode()) {
            const bereich = document.createRange()
            bereich.selectNodeContents(lauf.currentNode)
            for (const k of bereich.getClientRects()) if (k.width > 2) kaesten.push({ text: lauf.currentNode.textContent!.trim().slice(0, 30), x: k.x, y: k.y, b: k.width, h: k.height })
          }
          el.style.visibility = 'hidden'
        }
        return kaesten
      }, schrift)
      assert.ok(zeilen.length >= 5, `${breite}: ${zeilen.length} Zeilen`)
      const bild = (await page.screenshot()).toString('base64')
      const werte = await messlatte.evaluate(async ({ bild, zeilen }) => {
        const png = new Image()
        png.src = `data:image/png;base64,${bild}`
        await png.decode()
        const flaeche = new OffscreenCanvas(png.width, png.height).getContext('2d')!
        flaeche.drawImage(png, 0, 0)
        const licht = (kanal: number) => (kanal / 255 <= 0.04045 ? kanal / 255 / 12.92 : ((kanal / 255 + 0.055) / 1.055) ** 2.4)
        return zeilen.map((zeile) => {
          const { data } = flaeche.getImageData(Math.floor(zeile.x), Math.floor(zeile.y), Math.ceil(zeile.b), Math.ceil(zeile.h))
          let hellste = 0
          for (let i = 0; i < data.length; i += 4) hellste = Math.max(hellste, 0.2126 * licht(data[i]!) + 0.7152 * licht(data[i + 1]!) + 0.0722 * licht(data[i + 2]!))
          return { text: zeile.text, kontrast: 1.05 / (hellste + 0.05) }
        })
      }, { bild, zeilen })
      for (const { text, kontrast } of werte) assert.ok(kontrast >= 4.5, `${breite} px, Schrift ${schrift}: «${text}» ${kontrast.toFixed(2)}`)
      await page.evaluate(() => { for (const el of document.querySelectorAll<HTMLElement>('.hs-hero-inhalt > *')) el.style.visibility = '' })
    }
    await messlatte.close()
    await page.close()
  })

  test('dunkel bleibt keine helle Fläche stehen und die Wortmarke wird weiss', async () => {
    for (const name of Object.keys(SEITEN)) {
      const page = await oeffnen(name, 'dark')
      const { hell, marken } = await page.evaluate(() => {
        // Gefüllte Knöpfe und Balken sind im Dunkeln bewusst hell (`bg-primary`).
        const helligkeit = (farbe: string) => {
          const teile = farbe.match(/[\d.]+/g)?.map(Number) ?? []
          return (teile[3] ?? 1) < 0.5 ? 0 : (0.2126 * teile[0]! + 0.7152 * teile[1]! + 0.0722 * teile[2]!) / 255
        }
        return {
          hell: [...document.querySelectorAll<HTMLElement>('[data-white-mint="home"] :is(main, section, article, div, header, footer, details, form, ul, li, input, select)')]
            .filter((el) => !el.matches('.bg-primary') && el.getBoundingClientRect().width > 120 && helligkeit(getComputedStyle(el).backgroundColor) > 0.5)
            .map((el) => `${el.tagName} ${el.className}`),
          marken: [...document.querySelectorAll('img[src="/brand/jetnity-logo.png"]')].map((el) => getComputedStyle(el).filter),
        }
      })
      assert.deepEqual(hell, [], name)
      assert.deepEqual(marken, ['brightness(0) invert(1)', 'brightness(0) invert(1)'], `${name}: Kopf und Fuss`)
      await page.close()
    }
  })

  test('die Bildnennung im ⓘ folgt der Darstellung, öffentlich und im Arbeitsbereich', async () => {
    const page = await oeffnen('bildnennung')
    for (const [thema, karte] of [['light', 'rgb(255, 255, 255)'], ['dark', 'rgb(26, 31, 29)']] as const) {
      const felder = await page.evaluate((wert) => {
        document.documentElement.setAttribute('data-workspace-theme', wert)
        return [...document.querySelectorAll<HTMLElement>('.bildnachweis-feld')].map((feld) => {
          feld.hidden = false
          return { grund: getComputedStyle(feld).backgroundColor, paare: window.__oeffentlich!.paareSammeln(feld) }
        })
      }, thema)
      assert.equal(felder.length, 2)
      for (const feld of felder) {
        assert.equal(feld.grund, karte, thema)
        assert.deepEqual(paarePruefen(feld.paare, ['Foto von Alex Beispiel', 'Unsplash-Lizenz']).fehler, [], thema)
      }
    }
    await page.close()
  })

  test('jeder Link führt zu einer bestehenden Seite oder Stelle; der Fuss nennt jedes Ziel genau einmal', () => {
    const routen = new Set(globSync('app/**/page.tsx').map((datei) => '/' + datei.split('/').slice(1, -1).filter((teil) => !/^\(.*\)$/.test(teil)).join('/')))
    const links = (html: string) => [...html.matchAll(/<a\b[^>]*?\bhref="([^"]*)"[^>]*>/g)].map(([tag, href]) => ({ tag, href: href!.replaceAll('&amp;', '&') }))
    const stellen = new Set([...markup.start!.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id))
    for (const name of Object.keys(SEITEN)) {
      const html = markup[name]!
      for (const { tag, href } of links(html)) {
        const lage = `${name}: ${href}`
        if (href === 'mailto:info@jetnity.ch') continue
        if (href.startsWith('https://')) {
          if (tag.includes('target="_blank"')) assert.match(tag, /rel="[^"]*noopener/, lage)
          continue
        }
        const [weg, anker] = href.split('#') as [string, string | undefined]
        if (weg) assert.ok(routen.has(weg.split('?')[0]!), `${lage} gibt es nicht`)
        if (anker !== undefined) assert.ok(weg === '/' ? stellen.has(anker) : html.includes(` id="${anker}"`), `${lage}: Stelle fehlt`)
      }
      const fuss = links(html.slice(html.indexOf('<footer'))).map(({ href }) => href)
      assert.deepEqual(fuss, [...new Set(fuss)], `${name}: doppelte Ziele im Fuss`)
    }
  })
})
