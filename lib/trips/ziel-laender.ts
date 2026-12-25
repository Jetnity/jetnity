// lib/trips/ziel-laender.ts
//
// Länder einer Reise für «Einreise & Reiseziele»: jedes Land einmal, in der
// Reihenfolge der Reise, mit den Orten nur dann, wenn sie mehr sagen als das Land.
// Keine Bewertung: Einreise, Sicherheit und Reisezeit kommen unverändert aus
// `destinationEssentialsAbleiten` und `einreiseUebersicht`.

import { landFlagge, landName } from '@/lib/country/darstellung'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import type { DestinationEssentialBereich, DestinationEssentialZiel } from '@/lib/trips/destination-essentials'
import { orteAufzaehlen } from '@/lib/trips/reisetitel'

export type ZielHinweis = {
  id: string
  titel: 'Einreise' | 'Sicherheit' | 'Reisezeit'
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

function hinweiseAus(ziel: DestinationEssentialZiel): ZielHinweis[] {
  const bereiche: Omit<ZielHinweis, 'id'>[] = [
    { titel: 'Einreise', bereich: ziel.einreise },
    { titel: 'Sicherheit', bereich: ziel.sicherheit },
    { titel: 'Reisezeit', bereich: ziel.saison },
  ]
  return bereiche.filter(({ bereich }) => !OHNE_AUSSAGE.has(bereich.lage)).map((eintrag) => ({ id: `${ziel.stageId}:${eintrag.titel}`, ...eintrag }))
}

export function zielLaender(ziele: readonly DestinationEssentialZiel[], zeilen: readonly EinreiseUebersichtZeile[]): ZielLand[] {
  const nachLand = new Map<string, DestinationEssentialZiel[]>()
  for (const ziel of ziele) {
    if (!ziel.countryCode) continue
    nachLand.set(ziel.countryCode, [...(nachLand.get(ziel.countryCode) ?? []), ziel])
  }
  return [...nachLand].map(([code, zieleImLand]) => {
    const name = landName(code, 'de')
    const orte = [...new Set(zieleImLand.map((ziel) => ziel.name ? gespeicherteEtappeAnzeigen({ name: ziel.name, countryCode: code }) : ''))]
      .filter((ort) => ort && ort !== name)
    return {
      code,
      name,
      flagge: landFlagge(code),
      orte: orte.length > 0 ? orteAufzaehlen(orte, 3) : null,
      ampel: zeilen.find((zeile) => zeile.countryCode === code)?.ampel ?? 'neutral',
      hinweise: zieleImLand.flatMap(hinweiseAus),
    }
  })
}
