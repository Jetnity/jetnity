// lib/trips/ziel-laender.ts
//
// Länder einer Reise für «Einreise & Reiseziele»: jedes Land einmal, in der
// Reihenfolge der Reise, mit den Orten nur dann, wenn sie mehr sagen als das Land.
// Keine Bewertung: Einreise, Sicherheit und Reisezeit kommen unverändert aus
// `destinationEssentialsAbleiten` und `einreiseUebersicht`.

import { landFlagge, landName } from '@/lib/country/darstellung'
import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import type { DestinationEssentialBereich, DestinationEssentialZiel } from '@/lib/trips/destination-essentials'
import { orteAufzaehlen } from '@/lib/trips/reisetitel'

export type ZielHinweis = {
  id: string
  titel: 'Einreise' | 'Sicherheit' | 'Reisezeit'
  /** Betroffene Aufenthalte. `null`, wenn der Hinweis für jeden Ort in diesem Land gilt. */
  ort: string | null
  bereich: DestinationEssentialBereich<string>
}

export type ZielLand = {
  code: string
  name: string
  flagge: string | null
  /** Orte in diesem Land, ausser der Ort heisst wie das Land. */
  orte: string | null
  ampel: EinreiseUebersichtZeile['ampel']
  hinweise: ZielHinweis[]
}

/** Lagen ohne Aussage. Sie deckt der eine Satz über der Länderliste ab. */
const OHNE_AUSSAGE = new Set(['keine_evidence', 'unavailable', 'unknown', 'insufficient_context'])

function hatAussage({ lage, details, links }: DestinationEssentialBereich<string>): boolean {
  // Trägt ein leerer Bereich doch Angaben, werden sie gezeigt statt verschluckt.
  return !OHNE_AUSSAGE.has(lage) || (lage === 'keine_evidence' && details.length + links.length > 0)
}

/** Derselbe Hinweis an mehreren Orten steht einmal da und nennt die Orte, sobald er nicht für alle gilt. */
function hinweiseImLand(ziele: readonly DestinationEssentialZiel[]): ZielHinweis[] {
  const gruppen = new Map<string, { titel: ZielHinweis['titel']; bereich: ZielHinweis['bereich']; betroffen: DestinationEssentialZiel[] }>()
  for (const ziel of ziele) {
    for (const [titel, bereich] of [['Einreise', ziel.einreise], ['Sicherheit', ziel.sicherheit], ['Reisezeit', ziel.saison]] as const) {
      if (!hatAussage(bereich)) continue
      const schluessel = JSON.stringify([titel, bereich])
      const gruppe = gruppen.get(schluessel) ?? { titel, bereich, betroffen: [] }
      gruppe.betroffen.push(ziel)
      gruppen.set(schluessel, gruppe)
    }
  }
  return [...gruppen.values()].map(({ titel, bereich, betroffen }) => {
    // Beim zweiten Besuch desselben Orts unterscheidet erst der Zeitraum die Aufenthalte.
    const name = (ziel: DestinationEssentialZiel) => {
      const mehrdeutig = ziele.some((anderes) => anderes.name === ziel.name && !betroffen.includes(anderes))
      return mehrdeutig && ziel.zeitraumText ? `${ziel.name} (${ziel.zeitraumText})` : ziel.name ?? ''
    }
    return {
      id: `${betroffen[0]!.stageId}:${titel}`, titel, bereich,
      ort: betroffen.length === ziele.length ? null : orteAufzaehlen([...new Set(betroffen.map(name))], 3) || null,
    }
  })
}

export function zielLaender(ziele: readonly DestinationEssentialZiel[], zeilen: readonly EinreiseUebersichtZeile[]): ZielLand[] {
  const nachLand = new Map<string, DestinationEssentialZiel[]>()
  for (const ziel of ziele) {
    if (!ziel.countryCode) continue
    nachLand.set(ziel.countryCode, [...(nachLand.get(ziel.countryCode) ?? []), ziel])
  }
  return [...nachLand].map(([code, zieleImLand]) => {
    const name = landName(code, 'de')
    const orte = [...new Set(zieleImLand.map((ziel) => ziel.name ?? ''))].filter((ort) => ort && ort !== name)
    return {
      code,
      name,
      flagge: landFlagge(code),
      orte: orte.length > 0 ? orteAufzaehlen(orte, 3) : null,
      ampel: zeilen.find((zeile) => zeile.countryCode === code)?.ampel ?? 'neutral',
      hinweise: hinweiseImLand(zieleImLand),
    }
  })
}

/** Ziele, denen das Land fehlt. Aus einem Ortsnamen wird keines geraten; ohne Land gibt es keine Einreiseangabe. */
export function zieleOhneLand(ziele: readonly DestinationEssentialZiel[]): string | null {
  return orteAufzaehlen([...new Set(ziele.filter((ziel) => !ziel.countryCode).map((ziel) => ziel.name ?? ''))], 3) || null
}
