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

type PrueferProps = NonNullable<Parameters<typeof EinreiseLaenderpruefer>[0]>

const chrome = readFileSync('components/workspace/PublicChrome.tsx', 'utf8')
const flaechen = readFileSync('components/workspace/workspace-surfaces.css', 'utf8')
const weissMint = readFileSync('styles/white-mint.css', 'utf8')
const STILE = ['styles/globals.css', 'styles/white-mint.css', 'components/workspace/workspace-surfaces.css']
  .map((datei) => readFileSync(datei, 'utf8')).join('\n')
  .replace(/<\/(style|script)/gi, '<\\/$1')

function kanaele(block: string, name: string): string {
  const treffer = block.match(new RegExp(`${name}:\\s*([^;]+);`))
  assert.ok(treffer, `${name} fehlt`)
  return treffer[1].trim()
}

function blockAb(quelle: string, kopf: string): string {
  const start = quelle.indexOf(kopf)
  assert.ok(start >= 0, kopf)
  return quelle.slice(start, quelle.indexOf('}', start))
}

test('nur die öffentliche /einreise trägt die bestehende Darstellung, andere öffentliche Seiten bleiben Weiss-Mint', () => {
  assert.match(chrome, /data-white-mint="home"/)
  assert.match(chrome, /pathname === '\/einreise'/)
  assert.match(chrome, /data-public-theme=\{einreise \? 'einreise' : undefined\}/)
  assert.doesNotMatch(chrome, /data-white-mint=\{/)
  assert.match(weissMint, /\[data-white-mint="home"\] :is\(input, select, textarea\)/)
  assert.match(flaechen, /html\[data-workspace-theme="dark"\] \[data-public-theme="einreise"\] #public-content/)
  assert.doesNotMatch(flaechen, /html\[data-workspace-theme="dark"\] \[data-white-mint="home"\]/)
  const shell = blockAb(flaechen, 'html[data-workspace-theme="dark"] .workspace-shell,')
  const einreise = blockAb(flaechen, 'html[data-workspace-theme="dark"] [data-public-theme="einreise"] #public-content {')
  for (const token of ['--workspace-bg', '--workspace-panel', '--workspace-soft', '--workspace-ink', '--workspace-muted', '--workspace-control', '--background', '--foreground', '--card', '--primary', '--primary-foreground', '--muted', '--muted-foreground', '--input', '--steuerkante']) {
    assert.equal(kanaele(einreise, token), kanaele(shell, token), token)
  }
  const vercel = readFileSync('vercel.json')
  // Einzige Konfigurationsänderung: keine Deployments für den Lizenzlink-Fix-Branch.
  assert.equal(createHash('sha1').update(`blob ${vercel.length}\0`).update(vercel).digest('hex'), 'b57169adcb234949aa35ecad0442702bb4ce0f4c')
})

function kontrast(farbe: string, grund: string): number {
  const l = (wert: string) => {
    const kanal = wert.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    assert.ok(kanal, wert)
    const anteile = [kanal[1], kanal[2], kanal[3]].map((teil) => {
      const v = Number(teil) / 255
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * anteile[0] + 0.7152 * anteile[1] + 0.0722 * anteile[2]
  }
  const hell = Math.max(l(farbe), l(grund))
  const dunkel = Math.min(l(farbe), l(grund))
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

function rahmen(inhalt: string, thema: 'einreise' | 'andere'): string {
  const marke = thema === 'einreise' ? ' data-public-theme="einreise"' : ''
  const id = thema === 'einreise' ? 'public-content' : 'andere-inhalt'
  return `<div data-white-mint="home"${marke}><header><span>Kopf</span></header><div id="${id}">${inhalt}</div><button type="button" data-back-to-top>Nach oben</button></div>`
}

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

test('öffentliche /einreise folgt Hell und Dunkel, andere öffentliche Seiten und der Kopf bleiben hell', async () => {
  const browser = await browserStarten()
  try {
    const inhalt = `${formular}<div data-einreise-eingebettet>${eingebettet}</div><div data-throughput-separated="closed">${themen}</div>`
    const dunkel = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await dunkel.addInitScript('globalThis.__name = (fn) => fn')
    await zeigen(dunkel, seite(rahmen(inhalt, 'einreise') + rahmen('<div class="bg-white text-brand-800" id="andere-karte">Start</div><input class="bg-white text-brand-800 border-line-200" id="andere-feld">', 'andere'), `localStorage.setItem(${JSON.stringify(WORKSPACE_THEME_KEY)}, 'dark');${WORKSPACE_THEME_BOOT}`), '/einreise')
    const probe = await dunkel.evaluate(() => {
      const stil = (selector: string) => getComputedStyle(document.querySelector(selector)!)
      const feld = stil('#public-content input')
      const karte = stil('#public-content .bg-white')
      const kopf = stil('[data-public-theme="einreise"] > header')
      const andere = stil('#andere-karte')
      const anderesFeld = stil('#andere-feld')
      const chip = stil('[data-einreise-reiseziele] [aria-pressed="true"]')
      const ruhend = stil('[data-einreise-reiseziele] [aria-pressed="false"]')
      const auskunft = stil('[data-throughput-productive]')
      const hinweis = document.querySelector('[data-throughput-optional]') as HTMLDetailsElement
      return {
        html: document.documentElement.getAttribute('data-workspace-theme'),
        inhalt: stil('#public-content').backgroundColor,
        feld: { farbe: feld.color, grund: feld.backgroundColor, kante: feld.borderTopColor, schema: feld.colorScheme },
        karte: karte.backgroundColor,
        kopf: kopf.backgroundColor,
        kopfSchrift: kopf.color,
        andere: andere.backgroundColor,
        andereSchrift: andere.color,
        anderesFeld: anderesFeld.backgroundColor,
        chip: { farbe: chip.color, grund: chip.backgroundColor },
        ruhend: { farbe: ruhend.color, kante: ruhend.borderTopColor },
        auskunft: auskunft.backgroundColor,
        hinweisOffen: hinweis.open,
        ueberlauf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })
    assert.equal(probe.html, 'dark')
    assert.equal(probe.inhalt, 'rgb(18, 25, 33)')
    assert.equal(probe.feld.grund, 'rgb(32, 44, 55)')
    assert.equal(probe.feld.farbe, 'rgb(244, 247, 249)')
    assert.equal(probe.feld.kante, 'rgb(127, 149, 164)')
    assert.equal(probe.feld.schema, 'dark')
    assert.ok(kontrast(probe.feld.farbe, probe.feld.grund) >= 4.5)
    assert.ok(kontrast(probe.feld.kante, probe.feld.grund) >= 3)
    assert.equal(probe.karte, 'rgb(32, 44, 55)')
    assert.equal(probe.kopf, 'rgb(233, 241, 236)')
    assert.equal(probe.kopfSchrift, 'rgb(27, 42, 38)')
    assert.equal(probe.andere, 'rgb(253, 254, 253)')
    assert.equal(probe.andereSchrift, 'rgb(27, 42, 38)')
    assert.equal(probe.anderesFeld, 'rgb(253, 254, 253)')
    assert.equal(probe.auskunft, 'rgb(32, 44, 55)')
    assert.equal(probe.hinweisOffen, false)
    assert.ok(kontrast(probe.chip.farbe, probe.chip.grund) >= 4.5)
    assert.ok(kontrast(probe.chip.grund, probe.karte) >= 3)
    assert.ok(kontrast(probe.ruhend.farbe, probe.karte) >= 4.5)
    assert.ok(kontrast(probe.ruhend.kante, probe.karte) >= 3)
    assert.ok(probe.ueberlauf <= 0)

    await dunkel.locator('[data-throughput-optional] summary').click()
    const offen = await dunkel.evaluate(() => {
      const details = document.querySelector('[data-throughput-optional]') as HTMLDetailsElement
      const zeile = details.querySelector('[data-throughput-slot]')!
      const stil = getComputedStyle(zeile)
      return { offen: details.open, farbe: stil.color, grund: getComputedStyle(details).backgroundColor || stil.backgroundColor, breit: document.documentElement.scrollWidth - document.documentElement.clientWidth }
    })
    assert.equal(offen.offen, true)
    const zeilenGrund = offen.grund === 'rgba(0, 0, 0, 0)' ? 'rgb(18, 25, 33)' : offen.grund
    assert.ok(kontrast(offen.farbe, zeilenGrund) >= 4.5)
    assert.ok(offen.breit <= 0)

    await dunkel.locator('#public-content input').first().focus()
    const fokus = await dunkel.evaluate(() => {
      const stil = getComputedStyle(document.querySelector('#public-content input')!)
      return { umriss: stil.outlineColor, breite: stil.outlineWidth }
    })
    assert.equal(fokus.umriss, 'rgb(244, 247, 249)')
    assert.equal(fokus.breite, '3px')
    assert.ok(kontrast(fokus.umriss, 'rgb(32, 44, 55)') >= 3)

    await dunkel.evaluate(() => document.documentElement.removeAttribute('data-workspace-theme'))
    const hell = await dunkel.evaluate(() => {
      const feld = getComputedStyle(document.querySelector('#public-content input')!)
      const kopf = getComputedStyle(document.querySelector('[data-public-theme="einreise"] > header')!)
      return { feld: feld.backgroundColor, schrift: feld.color, kopf: kopf.backgroundColor }
    })
    assert.equal(hell.feld, 'rgb(253, 254, 253)')
    assert.equal(hell.schrift, 'rgb(27, 42, 38)')
    assert.equal(hell.kopf, 'rgb(233, 241, 236)')
    await dunkel.evaluate(() => document.documentElement.setAttribute('data-workspace-theme', 'dark'))
    assert.equal(await dunkel.evaluate(() => getComputedStyle(document.querySelector('#public-content input')!).backgroundColor), 'rgb(32, 44, 55)')
    await dunkel.setViewportSize({ width: 375, height: 800 })
    assert.ok(await dunkel.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0)
    await dunkel.close()

    const migriert = await browser.newPage()
    await migriert.addInitScript('globalThis.__name = (fn) => fn')
    await zeigen(migriert, seite(rahmen(formular, 'einreise'), `localStorage.setItem(${JSON.stringify(WORKSPACE_THEME_KEY)}, 'green');${WORKSPACE_THEME_BOOT}`), '/einreise-gruen')
    assert.deepEqual(await migriert.evaluate((key) => ({
      thema: document.documentElement.getAttribute('data-workspace-theme'),
      speicher: localStorage.getItem(key),
      feld: getComputedStyle(document.querySelector('#public-content input')!).backgroundColor,
    }), WORKSPACE_THEME_KEY), { thema: 'dark', speicher: 'dark', feld: 'rgb(32, 44, 55)' })
    await migriert.close()

    const blockiert = await browser.newPage()
    await blockiert.addInitScript('globalThis.__name = (fn) => fn')
    await zeigen(blockiert, seite(rahmen(formular, 'einreise'), `Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('blocked') } });${WORKSPACE_THEME_BOOT}`), '/einreise-block')
    assert.equal(await blockiert.evaluate(() => document.documentElement.getAttribute('data-workspace-theme')), null)
    assert.equal(await blockiert.evaluate(() => getComputedStyle(document.querySelector('#public-content input')!).backgroundColor), 'rgb(253, 254, 253)')
    await blockiert.close()
  } finally {
    await browser.close()
  }
})
