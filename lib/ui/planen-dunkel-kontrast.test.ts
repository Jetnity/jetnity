// Datumsfelder und Ortsvorschläge im Planungsformular: in beiden Darstellungen lesbar. Die Datumsfelder
// kommen aus dem gemeinsamen Suchkalender, dessen Hülle nur in der Reise geladen ist; die Farben und den
// Rahmen auf /planen setzt `components/trips/planen/planen.css`. Gemessen wird mit den echten Stylesheets.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { chromium } from 'playwright'

// Dieselben Ein-Klassen-Regeln, die Tailwind für diese Stellen erzeugt. Sie stehen wie in der App bei
// `globals.css`, also vor der Darstellungsschicht.
const UTILITIES = `
.bg-card { background-color: rgb(var(--card)); }
.bg-white { background-color: rgb(var(--jet-surface-0)); }
.bg-surface-100 { background-color: rgb(var(--jet-surface-100)); }
.text-brand-800 { color: rgb(var(--jet-brand-800)); }
.text-ink-700 { color: rgb(var(--jet-ink-700)); }
.hover\\:bg-surface-25:hover { background-color: rgb(var(--jet-surface-25)); }
`

const lesen = (datei: string) => readFileSync(datei, 'utf8')
const STILE = [
  lesen('styles/globals.css'),
  UTILITIES,
  ...[
    'styles/white-mint.css',
    'components/workspace/workspace-niveau.css',
    'components/trips/organisieren/auswahl/suchauswahl.css',
    'components/trips/planen/planen.css',
  ].map(lesen),
].join('\n')

const datum = (id: string, label: string, wert: string, ungueltig = false) =>
  `<button type="button" id="${id}" class="org-field reise-datum-trigger" aria-label="${label}: ${wert}" data-invalid="${ungueltig}"><span>${label}</span><strong>${wert}<svg width="17" height="17"></svg></strong></button>`

const seite = (dunkel: boolean) => `<!doctype html><html lang="de"${dunkel ? ' data-workspace-theme="dark"' : ''}><head><script>globalThis.__name = (fn) => fn</script><style>${STILE}</style></head><body>
<div class="workspace-shell"><div class="workspace-content"><form class="planen-formular bg-card">
  <ul role="listbox" class="bg-white">
    <li id="vorschlag" role="option" aria-selected="false" class="hover:bg-surface-25"><span class="text-brand-800">Rom</span><span class="text-ink-700">Italien</span></li>
    <li id="markiert" role="option" aria-selected="true" class="bg-surface-100"><span class="text-brand-800">Wien</span><span class="text-ink-700">Österreich</span></li>
  </ul>
  ${datum('leer', 'Abreise', 'Datum wählen')}${datum('gewaehlt', 'Rückreise', '18.01.2027')}${datum('fehlt', 'Abreise', 'Datum wählen', true)}
</form></div></div></body></html>`

function kontrast(farbe: string, grund: string): number {
  const hell = (wert: string) => {
    const kanal = wert.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    assert.ok(kanal, wert)
    const [r, g, b] = [kanal[1], kanal[2], kanal[3]].map((teil) => {
      const v = Number(teil) / 255
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  return (Math.max(hell(farbe), hell(grund)) + 0.05) / (Math.min(hell(farbe), hell(grund)) + 0.05)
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

test('/planen braucht keine eigenen dunklen Regeln: Formular und Kalender folgen den Themenwerten', () => {
  const flaechen = lesen('components/workspace/workspace-surfaces.css')
  const weissMint = lesen('styles/white-mint.css')
  assert.equal((flaechen + weissMint).includes('planen-gruppe'), false)
  assert.equal((flaechen + weissMint).includes('data-public-theme'), false)
  const layout = lesen('app/layout.tsx')
  const [utilitiesZuerst, thema] = [layout.indexOf('styles/globals.css'), layout.indexOf('styles/white-mint.css')]
  assert.ok(utilitiesZuerst >= 0 && thema > utilitiesZuerst, 'Die Themenzuordnung muss nach den Utilities geladen werden')
})

test('Datumsfelder und Ortsvorschläge auf /planen erreichen 4,5 : 1 für Text und 3 : 1 für die Kontur, hell und dunkel', async () => {
  const browser = await browserStarten()
  try {
    for (const dunkel of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
      await page.setContent(seite(dunkel))
      await page.locator('#vorschlag').hover()
      const gemessen = await page.evaluate(() => {
        const farbe = (wahl: string) => getComputedStyle(document.querySelector(wahl)!).color
        const grund = (wahl: string) => {
          let knoten: Element | null = document.querySelector(wahl)
          while (knoten) {
            const wert = getComputedStyle(knoten).backgroundColor
            if (!wert.endsWith(', 0)')) return wert
            knoten = knoten.parentElement
          }
          return 'rgb(255, 255, 255)'
        }
        const kante = (wahl: string) => getComputedStyle(document.querySelector(wahl)!).borderTopColor
        const text = (wahl: string) => ({ wahl, farbe: farbe(wahl), grund: grund(wahl) })
        return {
          texte: [
            text('#leer > span'), text('#leer > strong'), text('#gewaehlt > strong'), text('#fehlt > strong'),
            text('#vorschlag > .text-brand-800'), text('#vorschlag > .text-ink-700'),
            text('#markiert > .text-brand-800'), text('#markiert > .text-ink-700'),
          ],
          kanten: ['#leer > strong', '#fehlt > strong'].map((wahl) => ({ wahl, farbe: kante(wahl), grund: grund('form') })),
          fehlerkante: kante('#fehlt > strong'),
          ruhekante: kante('#leer > strong'),
          platzhalter: farbe('#leer > strong'),
          wert: farbe('#gewaehlt > strong'),
          hoehe: document.querySelector('#leer > strong')!.getBoundingClientRect().height,
        }
      })
      const lauf = dunkel ? 'dunkel' : 'hell'
      for (const { wahl, farbe, grund } of gemessen.texte) assert.ok(kontrast(farbe, grund) >= 4.5, `${lauf} ${wahl}: ${farbe} auf ${grund}`)
      for (const { wahl, farbe, grund } of gemessen.kanten) assert.ok(kontrast(farbe, grund) >= 3, `${lauf} Kontur ${wahl}: ${farbe} auf ${grund}`)
      assert.notEqual(gemessen.fehlerkante, gemessen.ruhekante, `${lauf}: ein Fehler ist am Feld sichtbar`)
      assert.notEqual(gemessen.platzhalter, gemessen.wert, `${lauf}: ein leeres Datum sieht nicht wie ein gewähltes aus`)
      assert.ok(gemessen.hoehe >= 44, `${lauf}: ${gemessen.hoehe}px`)
      await page.close()
    }
  } finally {
    await browser.close()
  }
})
