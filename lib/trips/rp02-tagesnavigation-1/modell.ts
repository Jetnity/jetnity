// Lesendes Tagesvorschau-Modell für RP-02-P1.
//
// Die Reihenfolge kommt aus der bestehenden Chronologie und `planTageFolgen()`.
// `planTageFolgen()` liefert nur Tages-ID und Tagesnummer. Die Einträge kommen
// deshalb über diese IDs von den kanonischen `TripDay`-Objekten. Es entsteht
// keine zweite, unabhängig verwaltete Tagesliste.
//
// Das Modell schreibt nichts, sortiert den Graphen nicht um und erfindet bei
// ungültiger Chronologie keine Reihenfolge.

import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import {
  chronologischeLaeufe,
  type QuerMitternachtHinweis,
} from '@/lib/trips/n12-chronology-1/laeufe'
import { planTageFolgen } from '@/lib/trips/trip-plan-premium-experience-4'
import type { Trip, TripDay, TripItem } from '@/types/trips'

import { RP02_TAGESNAVIGATION_ZUSTAND } from '@/lib/trips/rp02-tagesnavigation-1/zustand'

export type TagesvorschauEintrag = {
  /** Derselbe Planpunkt wie im kanonischen Tag, keine Kopie. */
  punkt: TripItem
  tag: string | null
  uhrzeit: string | null
  label: string
}

export type TagesvorschauTag = {
  id: string
  dayIndex: number
  dayDate: string | null
  datumUngueltig: boolean
  /** Dieselbe kanonische Tagesinstanz aus `reise.days`. */
  kanonisch: TripDay
  leer: boolean
  anzahl: number
  vorschau: TagesvorschauEintrag[]
  restAnzahl: number
  /**
   * Hinweise auf denselben tagübergreifenden Punkt.
   * Kein zweiter Eintrag und keine Kopie der Unterkunft oder Fahrt.
   */
  hinweise: QuerMitternachtHinweis[]
}

export type Tagesvorschau =
  | {
      zustand: typeof RP02_TAGESNAVIGATION_ZUSTAND
      chronologieGueltig: true
      tage: TagesvorschauTag[]
    }
  | {
      zustand: typeof RP02_TAGESNAVIGATION_ZUSTAND
      chronologieGueltig: false
      grund: 'tageskennung' | 'tagesindex'
      tage: []
    }

function ungueltig(grund: 'tageskennung' | 'tagesindex'): Tagesvorschau {
  return {
    zustand: RP02_TAGESNAVIGATION_ZUSTAND,
    chronologieGueltig: false,
    grund,
    tage: [],
  }
}

/**
 * Liest die Tagesvorschau aus dem bestehenden Reisegraphen.
 * Ungültige Chronologie bleibt sichtbar und liefert keine erfundene Folge.
 */
export function tagesvorschauLesen(reise: Trip): Tagesvorschau {
  const chronologie = chronologischeLaeufe(reise)
  if (!chronologie.gueltig) return ungueltig(chronologie.grund)

  const folge = planTageFolgen(chronologie.laeufe)
  const kanonischNachId = new Map<string, TripDay>()
  for (const tag of reise.days) {
    if (kanonischNachId.has(tag.id)) return ungueltig('tageskennung')
    kanonischNachId.set(tag.id, tag)
  }

  const geordnet: TripDay[] = []
  for (const ref of folge) {
    const tag = kanonischNachId.get(ref.id)
    if (!tag || tag.dayIndex !== ref.dayIndex) return ungueltig('tageskennung')
    geordnet.push(tag)
  }
  if (geordnet.length !== reise.days.length) return ungueltig('tageskennung')

  const agendaNachId = new Map(etappenAgenda(geordnet).map((eintrag) => [eintrag.id, eintrag]))
  const hinweiseNachTag = new Map<string, QuerMitternachtHinweis[]>()
  for (const hinweis of chronologie.hinweise) {
    const liste = hinweiseNachTag.get(hinweis.sichtbarAufTagId) ?? []
    liste.push(hinweis)
    hinweiseNachTag.set(hinweis.sichtbarAufTagId, liste)
  }

  const tage: TagesvorschauTag[] = []
  for (const ref of folge) {
    const kanonisch = kanonischNachId.get(ref.id)
    const agenda = agendaNachId.get(ref.id)
    if (!kanonisch || !agenda) return ungueltig('tageskennung')
    tage.push({
      id: kanonisch.id,
      dayIndex: kanonisch.dayIndex,
      dayDate: kanonisch.dayDate,
      datumUngueltig: agenda.datumUngueltig,
      kanonisch,
      leer: agenda.anzahl === 0,
      anzahl: agenda.anzahl,
      vorschau: agenda.vorschau.map((eintrag) => ({
        punkt: eintrag.punkt,
        tag: eintrag.tag,
        uhrzeit: eintrag.uhrzeit,
        label: eintrag.label,
      })),
      restAnzahl: Math.max(0, agenda.anzahl - agenda.vorschau.length),
      hinweise: hinweiseNachTag.get(kanonisch.id) ?? [],
    })
  }

  return {
    zustand: RP02_TAGESNAVIGATION_ZUSTAND,
    chronologieGueltig: true,
    tage,
  }
}
