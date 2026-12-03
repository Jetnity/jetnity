import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { chromium, type Page } from 'playwright'

const flaechen = readFileSync('components/workspace/workspace-surfaces.css', 'utf8')
const weissMint = readFileSync('styles/white-mint.css', 'utf8')
const datum = readFileSync('components/trips/organisieren/auswahl/suchauswahl.css', 'utf8')
const organisieren = readFileSync('components/trips/organisieren/organisieren.css', 'utf8')

// Dieselben Ein-Klassen-Regeln, die Tailwind für die drei Stellen erzeugt.
// Sie stehen bewusst hinter den Produktdateien: die Dunkel-Korrektur muss sie
// durch Spezifität schlagen, nicht durch die Dateireihenfolge.
const utilities = `
.bg-white { background-color: rgb(var(--jet-surface-0)); }
.bg-surface-100 { background-color: rgb(var(--jet-surface-100)); }
.text-brand-800 { color: rgb(var(--jet-brand-800)); }
.text-ink-700 { color: rgb(var(--jet-ink-700)); }
.hover\\:bg-surface-25:hover { background-color: rgb(var(--jet-surface-25)); }
.hover\\:text-brand-900:hover { color: rgb(var(--jet-brand-900)); }
`

const STILE = [
  'styles/globals.css',
  'styles/white-mint.css',
  'components/workspace/workspace-niveau.css',
  'components/workspace/workspace-surfaces.css',
  'components/trips/organisieren/organisieren.css',
  'components/trips/organisieren/auswahl/suchauswahl.css',
].map((datei) => readFileSync(datei, 'utf8')).join('\n') + utilities

test('die Dunkel-Korrektur auf /planen bleibt an den drei Stellen und ändert Hell nicht', () => {
  assert.match(flaechen, /#planen-gruppe-route ~ \* \[role="listbox"\] > \[role="option"\]:is\(:hover, \[aria-selected="true"\]\)/)
  assert.match(flaechen, /#planen-gruppe-route ~ \* button\.w-fit\.rounded-full:hover/)
  assert.match(flaechen, /#planen-gruppe-zeitraum ~ \* \.reise-datum-trigger/)
  const korrektur = flaechen.slice(flaechen.indexOf('/* /planen, «Schritt für Schritt»'))
  assert.equal(korrektur.includes('data-workspace-modus'), false)
  assert.equal(korrektur.includes('[data-public-theme="einreise"]'), false)
  assert.equal(weissMint.includes('planen-gruppe'), false)
  assert.match(datum, /\.reise-datum-trigger strong \{\s*display: flex;/)
  assert.match(datum, /color: var\(--org-ink, #1b2a26\);/)
  assert.match(organisieren, /\.org-field > span/)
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
  return (Math.max(l(farbe), l(grund)) + 0.05) / (Math.min(l(farbe), l(grund)) + 0.05)
}

const markup = `
<div class="workspace-shell" data-workspace-theme="light">
  <div class="workspace-content">
    <form class="bg-white">
      <section>
        <h3 id="planen-gruppe-route">Route & Ziele</h3>
        <div>
          <ul role="listbox" class="bg-white">
            <li id="ziel-hover" role="option" aria-selected="false" class="hover:bg-surface-25">
              <span class="text-brand-800">Rom</span>
              <span class="text-ink-700">Italien</span>
            </li>
            <li id="ziel-markiert" role="option" aria-selected="true" class="bg-surface-100">
              <span class="text-brand-800">Wien</span>
              <span class="text-ink-700">Österreich</span>
            </li>
          </ul>
          <button id="weiteres-ziel" type="button" class="w-fit rounded-full bg-white text-brand-800 hover:text-brand-900">Weiteres Ziel hinzufügen</button>
        </div>
      </section>
      <section>
        <h3 id="planen-gruppe-zeitraum">Zeitraum</h3>
        <div>
          <button type="button" class="org-field reise-datum-trigger" id="abreise"><span>Abreise</span><strong>Datum wählen</strong></button>
          <button type="button" class="org-field reise-datum-trigger" id="rueckreise"><span>Rückreise</span><strong>Datum wählen</strong></button>
        </div>
      </section>
      <div data-workspace-modus="einreise">
        <ul role="listbox" class="bg-white">
          <li id="fremd-option" role="option" aria-selected="false" class="hover:bg-surface-25"><span class="text-brand-800">Unberührt</span></li>
        </ul>
        <button type="button" class="org-field reise-datum-trigger" id="fremd-datum"><span>Abreise</span><strong>Datum wählen</strong></button>
      </div>
    </form>
  </div>
</div>`

function seite(dunkel: boolean): string {
  const start = dunkel ? 'document.documentElement.setAttribute("data-workspace-theme","dark")' : ''
  return `<!doctype html><html lang="de"><head><script>globalThis.__name=function(fn){return fn}</script><script>${start}</script><style>${STILE.replace(/<\/style/gi, '<\\/style')}</style></head><body>${markup}</body></html>`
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

async function zeigen(page: Page, html: string, pfad: string) {
  await page.route('**/*', (route) => route.fulfill({
    status: 200,
    contentType: 'text/html; charset=utf-8',
    body: html,
  }))
  await page.goto(`http://127.0.0.1${pfad}`, { waitUntil: 'domcontentloaded', timeout: 8_000 })
}

async function proben(page: Page) {
  await page.locator('#ziel-hover').hover()
  const hover = await page.evaluate(() => {
    const grundHinter = (element: Element) => {
      let knoten: Element | null = element
      while (knoten) {
        const farbe = getComputedStyle(knoten).backgroundColor
        if (!farbe.endsWith(', 0)')) return farbe
        knoten = knoten.parentElement
      }
      return 'rgb(255, 255, 255)'
    }
    const zeile = document.querySelector('#ziel-hover')!
    const name = zeile.querySelector('.text-brand-800')!
    const unterzeile = zeile.querySelector('.text-ink-700')!
    const markiert = document.querySelector('#ziel-markiert')!
    const knopf = document.querySelector('#weiteres-ziel')!
    const abreise = document.querySelector('#abreise')!
    const label = abreise.querySelector('span')!
    const platzhalter = abreise.querySelector('strong')!
    const rueckreise = document.querySelector('#rueckreise strong')!
    const fremdDatum = document.querySelector('#fremd-datum strong')!
    return {
      hoverGrund: getComputedStyle(zeile).backgroundColor,
      name: getComputedStyle(name).color,
      unterzeile: getComputedStyle(unterzeile).color,
      markiertGrund: getComputedStyle(markiert).backgroundColor,
      markiertName: getComputedStyle(markiert.querySelector('.text-brand-800')!).color,
      markiertUnterzeile: getComputedStyle(markiert.querySelector('.text-ink-700')!).color,
      knopf: getComputedStyle(knopf).color,
      knopfGrund: grundHinter(knopf),
      label: getComputedStyle(label).color,
      labelGrund: grundHinter(label),
      platzhalter: getComputedStyle(platzhalter).color,
      platzhalterGrund: grundHinter(platzhalter),
      rueckreise: getComputedStyle(rueckreise).color,
      fremdDatum: getComputedStyle(fremdDatum).color,
    }
  })
  await page.locator('#fremd-option').hover()
  const fremdGrund = await page.evaluate(() => getComputedStyle(document.querySelector('#fremd-option')!).backgroundColor)
  await page.locator('#weiteres-ziel').hover()
  const knopfHover = await page.evaluate(() => {
    const knopf = document.querySelector('#weiteres-ziel')!
    const grundHinter = (element: Element) => {
      let knoten: Element | null = element
      while (knoten) {
        const farbe = getComputedStyle(knoten).backgroundColor
        if (!farbe.endsWith(', 0)')) return farbe
        knoten = knoten.parentElement
      }
      return 'rgb(255, 255, 255)'
    }
    return { farbe: getComputedStyle(knopf).color, grund: grundHinter(knopf) }
  })
  return { ...hover, fremdGrund, knopfHover }
}

test('Ortsvorschläge, Ziel-Knopf und Zeitraum bleiben im Dunkelmodus lesbar und im Hellmodus unverändert', async () => {
  const browser = await browserStarten()
  try {
    const dunkel = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await dunkel.addInitScript('globalThis.__name = (fn) => fn')
    await zeigen(dunkel, seite(true), '/planen-dunkel')
    const probe = await proben(dunkel)
    assert.equal(probe.hoverGrund, 'rgb(42, 57, 69)')
    assert.equal(probe.name, 'rgb(244, 247, 249)')
    assert.equal(probe.unterzeile, 'rgb(202, 214, 222)')
    assert.ok(kontrast(probe.name, probe.hoverGrund) >= 4.5)
    assert.ok(kontrast(probe.unterzeile, probe.hoverGrund) >= 4.5)
    assert.equal(probe.markiertGrund, 'rgb(42, 57, 69)')
    assert.equal(probe.markiertName, 'rgb(244, 247, 249)')
    assert.equal(probe.markiertUnterzeile, 'rgb(202, 214, 222)')
    assert.ok(kontrast(probe.markiertName, probe.markiertGrund) >= 4.5)
    assert.ok(kontrast(probe.markiertUnterzeile, probe.markiertGrund) >= 4.5)
    assert.equal(probe.knopfHover.farbe, 'rgb(244, 247, 249)')
    assert.ok(kontrast(probe.knopfHover.farbe, probe.knopfHover.grund) >= 4.5)
    assert.equal(probe.label, 'rgb(202, 214, 222)')
    assert.equal(probe.platzhalter, 'rgb(244, 247, 249)')
    assert.equal(probe.rueckreise, 'rgb(244, 247, 249)')
    assert.ok(kontrast(probe.label, probe.labelGrund) >= 4.5)
    assert.ok(kontrast(probe.platzhalter, probe.platzhalterGrund) >= 4.5)
    assert.equal(probe.fremdGrund, 'rgb(244, 247, 243)')
    assert.equal(probe.fremdDatum, 'rgb(27, 42, 38)')
    await dunkel.close()

    const hell = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await hell.addInitScript('globalThis.__name = (fn) => fn')
    await zeigen(hell, seite(false), '/planen-hell')
    const licht = await proben(hell)
    assert.equal(licht.hoverGrund, 'rgb(244, 247, 243)')
    assert.equal(licht.name, 'rgb(27, 42, 38)')
    assert.equal(licht.unterzeile, 'rgb(74, 95, 87)')
    assert.equal(licht.markiertGrund, 'rgb(220, 235, 226)')
    assert.equal(licht.knopfHover.farbe, 'rgb(27, 42, 38)')
    assert.equal(licht.platzhalter, 'rgb(27, 42, 38)')
    assert.equal(licht.label, 'rgb(27, 42, 38)')
    assert.equal(await hell.evaluate(() => document.documentElement.getAttribute('data-workspace-theme')), null)
    await hell.close()
  } finally {
    await browser.close()
  }
})
