// RP-WEG-D0 – Diagnosetypen.
// Kein Produktmodell, keine Persistenz, keine UI.

import type { Trip, TripItem } from '@/types/trips'

export const RP_WEG_D0_ZUSTAND = 'DIAGNOSE_ONLY' as const

export type OrtQuelle =
  | 'item.originPlaceId'
  | 'item.destinationPlaceId'
  | 'stage.placeId'
  | 'trip.originPlaceId'
  | 'name'
  | 'fehlt'

export type OrtLesart = {
  name: string | null
  placeId: string | null
  quelle: OrtQuelle
  /** TripItem trägt keine eigenen Koordinaten. Diagnose setzt hier nie Werte. */
  latitude: null
  longitude: null
}

export type KandidatStand =
  | 'eindeutig'
  | 'ort_fehlt'
  | 'mehrdeutig'
  | 'offen'
  | 'unklar'
  | 'eingetragen'

export type WegKandidat = {
  id: string
  art: 'tagesstopp' | 'aufenthalt'
  tagId: string | null
  /** Kanonische Eintrags- oder Etappenkennung. Keine Place-ID. */
  vonStoppId: string
  nachStoppId: string
  vonEtappeId: string | null
  nachEtappeId: string | null
  /** Bestehende Kantenkennung, sonst `null`. */
  kanteId: string | null
  von: OrtLesart
  nach: OrtLesart
  stand: KandidatStand
  /** Ohne belegte Grundlage bleibt die Dauer leer. */
  dauerMinuten: null
  originalEintragId: string | null
  hinweis: string
}

export type TagesDiagnose = {
  tagId: string
  dayIndex: number
  leer: boolean
  agendaAnzahl: number
  vorschauIds: string[]
  agendaLabels: string[]
  datumUngueltig: boolean
  reihenfolgeQuelle: 'etappenAgenda.vorschau'
  reihenfolgeVollstaendig: boolean
  architekturgrenze: string | null
  stoppIds: string[]
  kandidaten: WegKandidat[]
}

export type ReiseDiagnose = {
  zustand: typeof RP_WEG_D0_ZUSTAND
  reiseId: string
  chronologieGueltig: boolean
  tagesdiagnosen: TagesDiagnose[]
  aufenthaltskandidaten: WegKandidat[]
  originalEintragIds: string[]
  kartenHotelBesuchOhnePosition: string[]
}

export type FixtureReise = {
  id: string
  titel: string
  reise: Trip
}

export type GegenprobeErgebnis = {
  nummer: number
  gruppe: 'D0' | 'R1'
  name: string
  bestanden: boolean
  beobachtung: string
}

export function allePunkte(reise: Trip): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}
