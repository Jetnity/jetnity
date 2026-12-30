// lib/ui/einreise-public-theme.test.ts
//
// Vertrag der Darstellung auf öffentlichen Seiten: Jede folgt der gewählten Darstellung, hell wie dunkel,
// mit Kopf, Inhalt und Fuss. Bis zur Gesamtüberarbeitung galt das nur für `/einreise`; alle anderen Seiten
// blieben hell. Lesbarkeit und Breiten aller öffentlichen Seiten misst
// `oeffentliche-seiten-darstellung.browser.test.ts`.

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium, type Page } from 'playwright'

import EinreiseLaenderpruefer from '@/components/readiness/EinreiseLaenderpruefer'
import { ThroughputErgebnis } from '@/components/readiness/OfficialTruthThroughputB'
import type { EinreisePrueferVorbelegung } from '@/lib/readiness/einreise-pruefer-vorbelegung'
import { closedVisitorView } from '@/lib/readiness/official-truth-throughput-b-ui/view'
import { WORKSPACE_THEME_BOOT, WORKSPACE_THEME_KEY } from '@/lib/ui/workspace-theme-boot'
import { projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

type PrueferProps = NonNullable<Parameters<typeof EinreiseLaenderpruefer>[0]>

const chrome = readFileSync('components/workspace/PublicChrome.tsx', 'utf8')
const flaechen = readFileSync('components/workspace/workspace-surfaces.css', 'utf8')
const weissMint = readFileSync('styles/white-mint.css', 'utf8')
let STILE = ''

function blockAb(quelle: string, kopf: string): string {
  const start = quelle.indexOf(kopf)
  assert.ok(start >= 0, kopf)
  return quelle.slice(start, quelle.indexOf('}', start))
}

function wert(block: string, name: string): string {
  const treffer = block.match(new RegExp(`${name}:\\s*([^;]+);`))
  assert.ok(treffer, `${name} fehlt`)
  return treffer[1].trim()
}

const HELL = blockAb(weissMint, ':root,')
const DUNKEL = blockAb(weissMint, 'html[data-workspace-theme="dark"],')

function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((stelle) => Number.parseInt(hex.slice(stelle, stelle + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}
const farbe = (block: string, name: string) => rgb(wert(block, `--white-mint-${name}`))

test('eine Darstellung für alle öffentlichen Seiten: keine Ausnahme mehr für eine einzelne Route', () => {
  assert.match(chrome, /data-white-mint="home"/)
  assert.doesNotMatch(chrome, /data-public-theme|pathname === '\/einreise'/)
  assert.doesNotMatch(chrome, /data-white-mint=\{/)
  assert.doesNotMatch(flaechen + weissMint, /data-public-theme/)
  assert.match(weissMint, /\[data-white-mint="home"\] :is\(input, select, textarea\)/)
  // Hell und Dunkel unterscheiden sich nur in Werten: Jeder Farbname des hellen Blocks hat einen dunklen.
  const namen = (block: string) => [...block.matchAll(/(--(?:white-mint|thema)-[a-z0-9-]+):/g)].map(([, name]) => name).sort()
  assert.deepEqual(namen(DUNKEL), namen(HELL))
  for (const name of ['canvas', 'card', 'ink', 'chrome']) assert.notEqual(wert(DUNKEL, `--white-mint-${name}`), wert(HELL, `--white-mint-${name}`), name)
  const vercel = readFileSync('vercel.json')
  // Einzige Konfigurationsänderung: keine Deployments für den Lizenzlink-Fix-Branch.
  assert.equal(createHash('sha1').update(`blob ${vercel.length}\0`).update(vercel).digest('hex'), 'b57169adcb234949aa35ecad0442702bb4ce0f4c')
})

function kontrast(vorne: string, grund: string): number {
  const l = (text: string) => {
    const kanal = text.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    assert.ok(kanal, text)
    const anteile = [kanal[1], kanal[2], kanal[3]].map((teil) => {
      const v = Number(teil) / 255
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * anteile[0] + 0.7152 * anteile[1] + 0.0722 * anteile[2]
  }
  const hell = Math.max(l(vorne), l(grund))
  const dunkel = Math.min(l(vorne), l(grund))
  return (hell + 0.05) / (dunkel + 0.05)
}

function seite(markup: string, start: string): string {
  return `<!doctype html><html lang="de"><head><script>globalThis.__name=function(fn){return fn}</script><script>${start}</script><style>${STILE}</style></head><body>${markup}</body></html>`
}

const vorbelegung: EinreisePrueferVorbelegung = {
  ziele: ['AT', 'TH'],
  paesse: ['CH', 'DE'],
  nichtUebernommen: [],
  personen: [
    { clientRef: 'synthetisch-1', label: 'Alex Beispiel', paesse: ['CH'], text: 'Schweiz' },
    { clientRef: 'synthetisch-2', label: 'Kim Beispiel', paesse: ['DE'], text: 'Deutschland' },
  ],
}
const formular = renderToStaticMarkup(createElement<PrueferProps>(EinreiseLaenderpruefer) as ReactElement)
const eingebettet = renderToStaticMarkup(createElement<PrueferProps>(EinreiseLaenderpruefer, {
  eingebettet: true,
  vorbelegung,
}) as ReactElement)
const themen = renderToStaticMarkup(createElement(ThroughputErgebnis, {
  surface: 'public',
  view: closedVisitorView(['CH']),
}) as ReactElement)

/** Zwei öffentliche Seiten im selben Dokument: der Einreise-Check und eine beliebige andere. */
const RAHMEN = `<div data-white-mint="home"><header><span>Kopf</span></header>
<div id="public-content">${formular}<div data-einreise-eingebettet>${eingebettet}</div><div data-throughput-separated="closed">${themen}</div></div>
<button type="button" data-back-to-top>Nach oben</button></div>
<div data-white-mint="home"><main id="andere"><div class="bg-white text-brand-800" id="andere-karte">Start</div><input class="bg-white text-brand-800 border-line-200" id="andere-feld"></main></div>`

async function zeigen(page: Page, html: string, pfad: string) {
  await page.route('**/*', (route) => route.fulfill({
    status: 200,
    contentType: 'text/html; charset=utf-8',
    body: html,
  }))
  await page.goto(`http://127.0.0.1${pfad}`, { waitUntil: 'domcontentloaded', timeout: 8_000 })
}

async function browserStarten() {
  const args = ['--no-sandbox', '--disable-dev-shm-usage']
  try {
    return await chromium.launch({ headless: true, timeout: 20_000, args })
  } catch (fehler) {
    const meldung = fehler instanceof Error ? fehler.message : String(fehler)
    if (!meldung.includes("Executable doesn't exist")) throw fehler
    return chromium.launch({ headless: true, channel: 'chrome', timeout: 20_000, args })
  }
}

test('/einreise und jede andere öffentliche Seite folgen Hell und Dunkel, samt Kopfzeile, vor der Hydration', { timeout: 120_000 }, async () => {
  STILE = await projektCss()
  const browser = await browserStarten()
  try {
    // Ohne Übergänge, damit nach dem Umschalten sofort die Endwerte stehen.
    const dunkel = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
    await dunkel.addInitScript('globalThis.__name = (fn) => fn')
    await zeigen(dunkel, seite(RAHMEN, `localStorage.setItem(${JSON.stringify(WORKSPACE_THEME_KEY)}, 'dark');${WORKSPACE_THEME_BOOT}`), '/einreise')
    const messen = () => dunkel.evaluate(() => {
      const stil = (selector: string) => getComputedStyle(document.querySelector(selector)!)
      const feld = stil('#public-content input')
      const chip = stil('[data-einreise-reiseziele] [aria-pressed="true"]')
      const ruhend = stil('[data-einreise-reiseziele] [aria-pressed="false"]')
      return {
        html: document.documentElement.getAttribute('data-workspace-theme'),
        schema: getComputedStyle(document.documentElement).colorScheme,
        grund: stil('[data-white-mint="home"]').backgroundColor,
        feld: { farbe: feld.color, grund: feld.backgroundColor, kante: feld.borderTopColor },
        karte: stil('#public-content .wde-form').backgroundColor,
        kopf: stil('[data-white-mint="home"] > header').backgroundColor,
        kopfSchrift: stil('[data-white-mint="home"] > header').color,
        andereKarte: stil('#andere-karte').backgroundColor,
        andereSchrift: stil('#andere-karte').color,
        anderesFeld: stil('#andere-feld').backgroundColor,
        chip: { farbe: chip.color, grund: chip.backgroundColor },
        ruhend: { farbe: ruhend.color, grund: ruhend.backgroundColor, haken: Boolean(document.querySelector('[data-einreise-reiseziele] [aria-pressed="false"] svg')) },
        auskunft: stil('[data-throughput-productive]').backgroundColor,
        hinweisOffen: (document.querySelector('[data-throughput-optional]') as HTMLDetailsElement).open,
        ueberlauf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })
    const pruefen = (probe: Awaited<ReturnType<typeof messen>>, block: string, thema: string) => {
      assert.equal(probe.grund, farbe(block, 'canvas'), thema)
      assert.equal(probe.feld.grund, farbe(block, 'card'), thema)
      assert.equal(probe.feld.farbe, farbe(block, 'ink'), thema)
      assert.equal(probe.feld.kante, farbe(block, 'control'), thema)
      assert.equal(probe.karte, farbe(block, 'card'), thema)
      assert.equal(probe.kopf, farbe(block, 'chrome'), thema)
      assert.equal(probe.kopfSchrift, farbe(block, 'ink'), thema)
      assert.equal(probe.andereKarte, farbe(block, 'card'), `${thema}: andere öffentliche Seiten folgen mit`)
      assert.equal(probe.andereSchrift, farbe(block, 'ink'), thema)
      assert.equal(probe.anderesFeld, farbe(block, 'card'), thema)
      assert.ok(kontrast(probe.feld.farbe, probe.feld.grund) >= 4.5, thema)
      assert.ok(kontrast(probe.feld.kante, probe.feld.grund) >= 3, thema)
      assert.ok(kontrast(probe.chip.farbe, probe.chip.grund) >= 4.5, thema)
      assert.ok(kontrast(probe.chip.grund, probe.karte) >= 3, thema)
      assert.ok(kontrast(probe.ruhend.farbe, probe.karte) >= 4.5, thema)
      assert.ok(kontrast(probe.ruhend.farbe, probe.ruhend.grund) >= 4.5, thema)
      assert.equal(probe.ruhend.haken, false, thema)
      assert.ok(probe.ueberlauf <= 0, thema)
    }
    const probe = await messen()
    assert.equal(probe.html, 'dark')
    assert.equal(probe.schema, 'dark')
    assert.equal(probe.auskunft, farbe(DUNKEL, 'card'))
    assert.equal(probe.hinweisOffen, false)
    pruefen(probe, DUNKEL, 'dunkel')

    await dunkel.locator('[data-throughput-optional] summary').click()
    const offen = await dunkel.evaluate(() => {
      const details = document.querySelector('[data-throughput-optional]') as HTMLDetailsElement
      const zeile = details.querySelector('[data-throughput-slot]')!
      return { offen: details.open, farbe: getComputedStyle(zeile).color, breit: document.documentElement.scrollWidth - document.documentElement.clientWidth }
    })
    assert.equal(offen.offen, true)
    assert.ok(kontrast(offen.farbe, farbe(DUNKEL, 'canvas')) >= 4.5)
    assert.ok(offen.breit <= 0)

    await dunkel.locator('#public-content input').first().focus()
    const fokus = await dunkel.evaluate(() => {
      const stil = getComputedStyle(document.querySelector('#public-content input')!)
      return { umriss: stil.outlineColor, breite: stil.outlineWidth, art: stil.outlineStyle }
    })
    assert.deepEqual(fokus, { umriss: farbe(DUNKEL, 'ink'), breite: '2px', art: 'solid' })

    await dunkel.evaluate(() => { (document.activeElement as HTMLElement).blur(); document.documentElement.removeAttribute('data-workspace-theme') })
    pruefen(await messen(), HELL, 'hell')
    await dunkel.evaluate(() => document.documentElement.setAttribute('data-workspace-theme', 'dark'))
    await dunkel.setViewportSize({ width: 375, height: 800 })
    pruefen(await messen(), DUNKEL, 'dunkel, schmal')
    await dunkel.close()

    const migriert = await browser.newPage()
    await migriert.addInitScript('globalThis.__name = (fn) => fn')
    await zeigen(migriert, seite(RAHMEN, `localStorage.setItem(${JSON.stringify(WORKSPACE_THEME_KEY)}, 'green');${WORKSPACE_THEME_BOOT}`), '/einreise-gruen')
    assert.deepEqual(await migriert.evaluate((key) => ({
      thema: document.documentElement.getAttribute('data-workspace-theme'),
      speicher: localStorage.getItem(key),
      feld: getComputedStyle(document.querySelector('#public-content input')!).backgroundColor,
    }), WORKSPACE_THEME_KEY), { thema: 'dark', speicher: 'dark', feld: farbe(DUNKEL, 'card') })
    await migriert.close()

    const blockiert = await browser.newPage()
    await blockiert.addInitScript('globalThis.__name = (fn) => fn')
    await zeigen(blockiert, seite(RAHMEN, `Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('blocked') } });${WORKSPACE_THEME_BOOT}`), '/einreise-block')
    assert.equal(await blockiert.evaluate(() => document.documentElement.getAttribute('data-workspace-theme')), null)
    assert.equal(await blockiert.evaluate(() => getComputedStyle(document.querySelector('#public-content input')!).backgroundColor), farbe(HELL, 'card'))
    await blockiert.close()
  } finally {
    await browser.close()
  }
})
