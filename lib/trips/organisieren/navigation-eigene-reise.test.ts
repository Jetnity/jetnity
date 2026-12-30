import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import Organisieren from '@/components/trips/organisieren/Organisieren'
import InDeinerReise from '@/components/trips/reiseplan/InDeinerReise'
import { organisierenBestand } from '@/lib/trips/organisieren/bestand'
import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import { modusAusQuery, modusFuerReise, modusUrl } from '@/lib/trips/workspace-mode'
import { itemAuswahl, sucheIstOffen } from '@/lib/trips/detail'
import type { Trip, TripItem } from '@/types/trips'

type Kategorie = 'fluege' | 'unterkunft' | 'aktivitaeten' | 'mietwagen' | 'verbindungen'

/** Die Suche steht sofort da: kein Schalter, nichts versteckt, kein Bestand davor. */
function sucheSofortSichtbar(html: string, kategorie: Kategorie) {
  const panel = html.match(new RegExp('<div[^>]*role="tabpanel"[^>]*data-suchbereich="' + kategorie + '"[^>]*>'))?.[0]
  assert.ok(panel, kategorie + ': Bereich fehlt')
  assert.doesNotMatch(panel, /hidden|inert/)
  assert.match(html, new RegExp('<div[^>]*data-organisieren-suche="' + kategorie + '"[^>]*>'))
  assert.equal(html.split('data-organisieren-suche="').length - 1, 1, 'genau eine Kategorie')
  assert.doesNotMatch(html, /data-organisieren-bestand|Das hast du schon|org-bestand-sprung/)
  if (kategorie !== 'verbindungen') assert.equal(html.split('data-organisieren-stand').length, 2)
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

test('five Organisieren categories show their search at once, without inventory, no legacy generic search', () => {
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
    sucheSofortSichtbar(html, kategorie)
    assert.match(html, new RegExp('data-suchbereich="' + kategorie + '"'))
    assert.doesNotMatch(html, /class="org-bestand-zeile /)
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
  const plan = readFileSync('components/trips/reiseplan/InDeinerReise.tsx', 'utf8')
  const page = readFileSync('components/trips/TripWorkspace.tsx', 'utf8')
  const planFlaeche = readFileSync('components/trips/TripWorkspacePlan.tsx', 'utf8')
  assert.match(inventar, /onClick=\{\(\) => onItem\(eintrag\.id\)\}/)
  assert.match(plan, /organisierenBestand/)
  assert.match(planFlaeche, /<InDeinerReise reise=\{reise\} ohneTag=\{ohneTag\} onItem=\{onPunktOeffnen\} \/>/)
  assert.match(page, /onPunktOeffnen=\{oeffneItem\}/)
  assert.match(page, /ansicht: 'plan' as const, bereich: null, itemId/)
})

test('the compact plan inventory groups saved items and stays closed until opened', () => {
  const reise = probe()
  const before = structuredClone(reise)
  const html = renderToStaticMarkup(createElement(InDeinerReise, {
    reise, ohneTag: reise.ohneTag, onItem: () => {},
  }))
  assert.match(html, /data-in-deiner-reise/)
  assert.match(html, /In deiner Reise/)
  assert.match(html, /aria-expanded="false"/)
  for (const [kategorie, , titel] of KATEGORIEN) {
    const eintraege = organisierenBestand(reise, reise.ohneTag, kategorie)
    assert.match(html, new RegExp('data-organisieren-bestand="' + kategorie + '"'))
    assert.ok(html.includes(eintraege[0]!.titel), kategorie + ': saved row title missing')
    assert.match(html, new RegExp(titel))
  }
  assert.equal(html.split('org-bestand-zeile ').length - 1, 7)
  assert.doesNotMatch(html, /Das hast du schon|KI/)
  assert.deepEqual(reise, before, 'reading the plan inventory cannot mutate trip contents')
  const leer = probe()
  for (const tag of leer.days) tag.items = []
  assert.equal(renderToStaticMarkup(createElement(InDeinerReise, { reise: leer, ohneTag: leer.ohneTag })), '')
})

test('a category without inventory says so in one sentence instead of an empty card', () => {
  const reise = probe()
  for (const tag of reise.days) tag.items = []
  for (const [kategorie] of KATEGORIEN) {
    const html = renderToStaticMarkup(createElement(Organisieren, {
      reise, tab: kategorie, kategorieWaehlen: () => {}, onItem: () => {},
    }))
    assert.doesNotMatch(html, /data-organisieren-bestand|data-in-deiner-reise/)
    sucheSofortSichtbar(html, kategorie)
    assert.doesNotMatch(html, /Der passende Flug für deine Reise|KAYAK-Testdaten/)
    // Die Verbindungssuche lädt erst im Browser und zeigt ihren Satz dort.
    if (kategorie === 'verbindungen') continue
    const stand = html.match(/data-organisieren-stand="">([^<]+)</)?.[1] ?? ''
    assert.match(stand, /Noch kein|noch offen/, kategorie)
  }
})

test('presentation gates use neutral #1264 tokens and do not branch on the device', () => {
  const code = readFileSync('components/trips/organisieren/Organisieren.tsx', 'utf8')
  const css = readFileSync('components/trips/organisieren/organisieren.css', 'utf8')
  assert.match(code, /kategorieSprung\.current = !tastatur/)
  assert.doesNotMatch(code, /ManualOffer|sucheOffen/)
  assert.doesNotMatch(code, /userAgent|navigator\.platform|window\.innerWidth/)
  assert.match(css, /@container org-reiter \(max-width: 40rem\)/, 'die Reiter folgen ihrer Breite in rem, nicht dem Gerät')

  // Hell und Dunkel kommen aus den semantischen Tokens in styles/white-mint.css. `.org-workspace` benennt sie nur um
  // und setzt keine eigene Farbe je Theme. Ein drittes Theme (zum Beispiel Grün) gibt es nicht.
  const themen = readFileSync('styles/white-mint.css', 'utf8')
  const grundfarben = [...themen.matchAll(/^ {2}(--thema-[a-z-]+): /gm)].map((treffer) => treffer[1]!)
  const jeThema = new Map<string, number>()
  for (const name of grundfarben) jeThema.set(name, (jeThema.get(name) ?? 0) + 1)
  assert.ok(jeThema.size >= 12, 'zu wenige neutrale Grundfarben')
  assert.deepEqual([...jeThema.values()].filter((anzahl) => anzahl !== 2), [], 'Hell und Dunkel definieren dieselben Grundfarben genau einmal')
  const orgBlock = css.match(/\.org-workspace\s*\{([^}]*)\}/)?.[1]
  assert.ok(orgBlock, 'organisieren.css: .org-workspace fehlt')
  const verwendet = [...orgBlock.matchAll(/rgb\(var\((--[a-z-]+)\)\)/g)].map((treffer) => treffer[1]!)
  assert.ok(verwendet.length >= 8, '.org-workspace nutzt die semantischen Tokens nicht')
  for (const name of verwendet) assert.match(themen, new RegExp(`${name}: var\\(--thema-`), `${name} folgt nicht dem Theme`)
  assert.doesNotMatch(css, /data-workspace-theme|#[0-9a-f]{3,8}\b/i, 'keine eigene Farbe und kein Theme-Zweig in organisieren.css')
  // Actual geometry, contrast and Safari taps at 320/390/1280 in light/dark
  // are browser acceptance gates, never claimed as proven by a source test.
})

test('an explicit stage preselects that search and loads its partner area; plain entry waits for «Suchen»', () => {
  const reise = probe()
  const etappe = reise.stages.at(-1)!.id
  const unterkunft = renderToStaticMarkup(createElement(Organisieren, {
    reise, tab: 'unterkunft', etappeId: etappe, kategorieWaehlen: () => {}, onItem: () => {},
  }))
  assert.match(unterkunft, new RegExp('<button value="' + etappe + '"[^>]*aria-pressed="true"'))
  const aktivitaeten = (etappeId?: string) => renderToStaticMarkup(createElement(Organisieren, {
    reise, tab: 'aktivitaeten', etappeId, kategorieWaehlen: () => {}, onItem: () => {},
    partnerAktivitaeten: createElement('div', { 'data-partner-probe': '' }),
  }))
  assert.match(aktivitaeten(etappe), /data-partner-probe/)
  assert.doesNotMatch(aktivitaeten(), /data-partner-probe/)
})

test('each category says once where prices and bookings come from, and never blames a missing heart', () => {
  const reise = probe()
  for (const [kategorie] of KATEGORIEN) {
    const html = renderToStaticMarkup(createElement(Organisieren, { reise, tab: kategorie, kategorieWaehlen: () => {}, onItem: () => {} }))
    const erwartet = kategorie === 'verbindungen' ? 0 : 1
    assert.equal(html.split('data-externe-angebote').length - 1, erwartet, kategorie)
    assert.equal(/Gebucht ist erst, was der Anbieter bestätigt\. Jetnity kann eine Provision erhalten\./.test(html), erwartet === 1, kategorie)
    assert.equal(/Preise und Verfügbarkeit beim Anbieter\./.test(html), erwartet === 1, kategorie)
    assert.doesNotMatch(html, /Bei einer Buchung kann Jetnity eine Provision erhalten/, kategorie)
    assert.doesNotMatch(html, /Herz/, kategorie)
  }
})

test('the way back names where the person came from; without an origin there is no button', () => {
  const reise = probe()
  const zeichnen = (rueckkehr: { label: 'Zur Übersicht' | 'Zum Reiseplan'; ausfuehren: () => void } | null) => renderToStaticMarkup(createElement(Organisieren, {
    reise, tab: 'fluege', kategorieWaehlen: () => {}, onItem: () => {}, rueckkehr,
  }))
  for (const label of ['Zur Übersicht', 'Zum Reiseplan'] as const) {
    assert.match(zeichnen({ label, ausfuehren: () => {} }), new RegExp('data-organisieren-rueckkehr=""[^>]*>.*?</svg>' + label + '</button>'))
  }
  assert.doesNotMatch(zeichnen(null), /data-organisieren-rueckkehr|Zurück zu meinem Reiseplan/)
})

test('own entry is offered in every category and opens the matching kind', () => {
  const reise = probe()
  for (const [kategorie] of KATEGORIEN) {
    if (kategorie === 'verbindungen') continue
    const zeichnen = (onEintragen?: () => void) => renderToStaticMarkup(createElement(Organisieren, {
      reise, tab: kategorie, kategorieWaehlen: () => {}, onItem: () => {}, onEintragen,
    }))
    assert.match(zeichnen(() => {}), new RegExp('data-selbst-eintragen="' + kategorie + '"'))
    assert.doesNotMatch(zeichnen(), /data-selbst-eintragen/, 'ohne Reiseplan kein toter Knopf')
  }
})
