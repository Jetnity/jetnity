import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import Organisieren from '@/components/trips/organisieren/Organisieren'
import { organisierenBestand } from '@/lib/trips/organisieren/bestand'
import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import { modusAusQuery, modusFuerReise, modusUrl } from '@/lib/trips/workspace-mode'
import { itemAuswahl, sucheIstOffen } from '@/lib/trips/detail'
import type { Trip, TripItem } from '@/types/trips'

const SUCHTITEL = {
  fluege: 'Flüge suchen',
  unterkunft: 'Unterkünfte suchen',
  aktivitaeten: 'Aktivitäten suchen',
  mietwagen: 'Mietwagen suchen',
  verbindungen: 'Verbindungen suchen',
} as const

/** Die Suche steht sofort da: kein Schalter, nichts versteckt, und vor dem gespeicherten Bestand. */
function sucheSofortSichtbar(html: string, kategorie: keyof typeof SUCHTITEL) {
  assert.match(html, new RegExp('<section aria-label="' + SUCHTITEL[kategorie] + '" data-organisieren-angebote="' + kategorie + '"'))
  const suche = html.match(new RegExp('<div[^>]*data-organisieren-suche="' + kategorie + '"[^>]*>'))?.[0]
  assert.ok(suche, kategorie + ': Suchfläche fehlt')
  assert.doesNotMatch(suche, /hidden|inert/)
  assert.doesNotMatch(html, /data-organisieren-suche-toggle|Angebotssuche schliessen/)
  assert.doesNotMatch(html, /Angebot selbst merken|org-manuell/, kategorie + ': untere Merkbox')
  assert.ok(html.indexOf('data-organisieren-suche="') < html.indexOf('data-organisieren-bestand="'), kategorie + ': Suche steht nicht zuerst')
}

const KATEGORIEN = [
  ['fluege', 'flight', 'Flug Phuket'],
  ['unterkunft', 'stay', 'Unterkunft Phuket'],
  ['aktivitaeten', 'activity', 'Aktivität Phuket'],
  ['mietwagen', 'rental_car', 'Mietwagen Phuket'],
  ['verbindungen', 'transfer', 'Verbindung Phuket'],
] as const

function probe(): Trip {
  const reise = n12Reise()
  reise.id = 'synthetische-phuket-reise'
  reise.title = 'Synthetische Phuket-Reise'
  reise.days.forEach(tag => { tag.items = [] })
  reise.ohneTag = []
  const tag = reise.days[0]!
  let position = 0
  const punkt = (id: string, kind: TripItem['kind'], title: string): TripItem =>
    n12Punkt({ id, kind, title, position: ++position, dayId: tag.id, startsOn: tag.dayDate,
      startsAt: '10:00', endsOn: tag.dayDate, endsAt: '11:00' })
  tag.items = [
    punkt('flug-hin', 'flight', 'Flug Phuket 1'),
    punkt('flug-weiter', 'flight', 'Flug Phuket 2'),
    punkt('flug-rueck', 'flight', 'Flug Phuket 3'),
    ...KATEGORIEN.slice(1).map(([k, kind, title]) => punkt('eintrag-' + k, kind, title)),
  ]
  return reise
}

test('five Organisieren categories show their search at once and this trip inventory, no legacy generic search', () => {
  const reise = probe()
  const before = structuredClone(reise)
  for (const [kategorie, , titel] of KATEGORIEN) {
    const eintraege = organisierenBestand(reise, reise.ohneTag, kategorie)
    assert.equal(eintraege.length, kategorie === 'fluege' ? 3 : 1)
    assert.ok(eintraege.every(item => item.titel.includes(titel)))
    const html = renderToStaticMarkup(createElement(Organisieren, {
      reise, tab: kategorie, kategorieWaehlen: () => {}, ohneTag: reise.ohneTag,
      onItem: () => {},
    }))
    assert.match(html, new RegExp('data-organisieren-bestand="' + kategorie + '"'))
    sucheSofortSichtbar(html, kategorie)
    assert.match(html, new RegExp('data-suchbereich="' + kategorie + '"'))
    assert.match(html, /class="org-bestand-zeile"/)
    assert.ok(html.includes(eintraege[0]!.titel), kategorie + ': saved row title missing')
    assert.match(html, new RegExp(titel))
    assert.doesNotMatch(html, /Der passende Flug für deine Reise|Flüge mit KAYAK entdecken|KAYAK-Testdaten/)
    assert.doesNotMatch(html, /href="(?:\/fluege|\/hotels|\/mietwagen|\/aktivitaeten|\/suche)/)
  }
  assert.deepEqual(reise, before, 'reading categories cannot mutate trip contents')
})

test('every saved row opens its original item inside the same trip, never a generic search route', () => {
  const reise = probe()
  for (const [kategorie, kind] of KATEGORIEN) {
    const mode = { ansicht: 'organisieren' as const, bereich: null,
      kategorie, urlAnpassen: false }
    const pathname = '/reisen/' + reise.id
    const url = modusUrl(pathname, mode)
    assert.equal(url, pathname + '?ansicht=organisieren&kategorie=' + kategorie)
    assert.equal(modusAusQuery(new URLSearchParams(url.split('?')[1])).kategorie, kategorie)
    for (const eintrag of organisierenBestand(reise, reise.ohneTag, kategorie)) {
      assert.equal(reise.days.flatMap(t => t.items).find(p => p.id === eintrag.id)?.kind, kind)
      const detailUrl = modusUrl(pathname, { ansicht: 'plan', bereich: null, itemId: eintrag.id })
      assert.equal(new URL(detailUrl, 'https://jetnity.com').pathname, pathname)
      assert.equal(modusFuerReise(modusAusQuery(new URLSearchParams(detailUrl.split('?')[1])), reise, reise.ohneTag).itemId, eintrag.id)
      assert.equal(sucheIstOffen(itemAuswahl(eintrag.id)), false)
      assert.equal(detailUrl.includes('kategorie='), false)
    }
  }
  const inventar = readFileSync('components/trips/organisieren/OrganisierenBestand.tsx', 'utf8')
  const page = readFileSync('components/trips/TripWorkspace.tsx', 'utf8')
  assert.match(inventar, /onClick=\{\(\) => onItem\(eintrag\.id\)\}/)
  assert.match(page, /onItem=\{oeffneItem\}/)
  assert.match(page, /ansicht: 'plan' as const, bereich: null, itemId/)
})

test('no-inventory category has a clear same-trip empty state below its visible search', () => {
  const reise = probe()
  for (const tag of reise.days) tag.items = []
  for (const [kategorie] of KATEGORIEN) {
    const html = renderToStaticMarkup(createElement(Organisieren, {
      reise, tab: kategorie, kategorieWaehlen: () => {}, onItem: () => {},
    }))
    assert.match(html, /Noch keine|Noch kein/)
    assert.match(html, new RegExp('data-organisieren-bestand="' + kategorie + '"'))
    sucheSofortSichtbar(html, kategorie)
    assert.doesNotMatch(html, /org-bestand-sprung/)
    assert.doesNotMatch(html, /Der passende Flug für deine Reise|KAYAK-Testdaten/)
  }
})

test('presentation gates use neutral #1264 tokens and do not branch on the device', () => {
  const code = readFileSync('components/trips/organisieren/Organisieren.tsx', 'utf8')
  const css = readFileSync('components/trips/organisieren/organisieren.css', 'utf8')
  assert.match(code, /kategorieSprung\.current = !tastatur/)
  assert.doesNotMatch(code, /ManualOffer|sucheOffen/)
  assert.doesNotMatch(code, /userAgent|navigator\.platform|window\.innerWidth/)
  assert.match(css, /@media \(max-width: 700px\)/)

  // Hell und Dunkel kommen seit #1313 zentral aus workspace-niveau.css: beide Themes definieren
  // dieselben `--wn-*`-Tokens genau einmal, `.org-workspace` erbt sie und setzt keine eigenen
  // Farben je Theme. Ein drittes Theme (zum Beispiel Grün) gibt es nicht.
  const niveau = readFileSync('components/workspace/workspace-niveau.css', 'utf8')
  const flaechen = readFileSync('components/workspace/workspace-surfaces.css', 'utf8')
  const namenIn = (block: string) => [...block.matchAll(/(--wn-[a-z-]+)\s*:/g)].map((treffer) => treffer[1]!)
  const themaTokens = (thema: 'light' | 'dark') => {
    const block = niveau.match(new RegExp(`\\.workspace-shell\\[data-workspace-theme="${thema}"\\]\\s*\\{([^}]*)\\}`))?.[1]
    assert.ok(block, `workspace-niveau.css definiert keine ${thema}-Tokens`)
    const namen = namenIn(block)
    assert.equal(new Set(namen).size, namen.length, `${thema}: ein --wn-Token ist doppelt definiert`)
    return namen.sort()
  }
  const hell = themaTokens('light')
  const dunkel = themaTokens('dark')
  assert.ok(hell.length >= 12, 'zu wenige neutrale Tokens im hellen Theme')
  assert.deepEqual(dunkel, hell, 'Hell und Dunkel müssen dieselben --wn-Tokens definieren')
  assert.deepEqual(
    [...new Set([...niveau.matchAll(/data-workspace-theme="([^"]+)"/g)].map((treffer) => treffer[1]))].sort(),
    ['dark', 'light'],
  )
  const basis = namenIn(niveau.match(/\.workspace-shell\s*\{([^}]*)\}/)?.[1] ?? '')
  const orgBlock = css.match(/\.org-workspace\s*\{([^}]*)\}/)?.[1]
  assert.ok(orgBlock, 'organisieren.css: .org-workspace fehlt')
  const verwendet = [...orgBlock.matchAll(/var\((--wn-[a-z-]+)/g)].map((treffer) => treffer[1]!)
  assert.ok(verwendet.length >= 8, '.org-workspace erbt die neutralen Tokens nicht')
  for (const name of verwendet) assert.ok([...hell, ...basis].includes(name), `${name} ist in Hell und Dunkel nicht definiert`)
  for (const name of ['--org-ink', '--org-muted', '--org-line', '--org-bg', '--org-white']) {
    assert.match(orgBlock, new RegExp(`${name}:\\s*var\\(--workspace-`), `${name} folgt nicht dem Workspace-Theme`)
  }
  for (const name of ['--workspace-bg', '--workspace-panel', '--workspace-soft', '--workspace-ink', '--workspace-muted', '--workspace-edge']) {
    assert.match(flaechen, new RegExp(`${name}:`), `${name} fehlt im dunklen Workspace`)
  }
  // Actual geometry, contrast and Safari taps at 320/390/1280 in light/dark
  // are browser acceptance gates, never claimed as proven by a source test.
})

test('an explicit stage preselects that search and loads its partner area; plain entry waits for «Suchen»', () => {
  const reise = probe()
  const etappe = reise.stages.at(-1)!.id
  const unterkunft = renderToStaticMarkup(createElement(Organisieren, {
    reise, tab: 'unterkunft', etappeId: etappe, kategorieWaehlen: () => {}, onItem: () => {},
  }))
  assert.match(unterkunft, new RegExp('<option value="' + etappe + '" selected="">'))
  const aktivitaeten = (etappeId?: string) => renderToStaticMarkup(createElement(Organisieren, {
    reise, tab: 'aktivitaeten', etappeId, kategorieWaehlen: () => {}, onItem: () => {},
    partnerAktivitaeten: createElement('div', { 'data-partner-probe': '' }),
  }))
  assert.match(aktivitaeten(etappe), /data-partner-probe/)
  assert.doesNotMatch(aktivitaeten(), /data-partner-probe/)
})

test('embedded provider results say honestly that single offers cannot get a heart here', () => {
  const reise = probe()
  for (const [kategorie] of KATEGORIEN) {
    const html = renderToStaticMarkup(createElement(Organisieren, { reise, tab: kategorie, kategorieWaehlen: () => {}, onItem: () => {} }))
    const eingebettet = ['fluege', 'unterkunft', 'aktivitaeten'].includes(kategorie)
    assert.equal(/lassen sich hier nicht mit einem Herz merken/.test(html), eingebettet, kategorie)
  }
})
