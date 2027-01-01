'use client'

import { createContext, useContext, useMemo, useState } from 'react'

import PlanKartenplatz, { PlanKartenKontext } from '@/components/trips/reisekarte/PlanKartenplatz'
import type { KartenPosition, KartenVerbindung } from '@/lib/maps/etappen-kartenauswahl'
import { tripMapStops } from '@/lib/maps/trip-map'
import { tagKurz } from '@/lib/trips/datum-anzeige'
import { planStrecken } from '@/lib/trips/reiseplan'
import { tagesfarbeKarte } from '@/lib/trips/tagesfarbe'
import { routeModell } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import type { Trip, TripItem } from '@/types/trips'
import Etappenkarte from './Etappenkarte'
import type { OrtFlaecheForm } from './OrtHinzufuegen'

/** Was der Reiseplan auf der gemeinsamen Karte zeigt und was ein Tipp darauf auslöst. */
export type KartenMeldung = {
  etappeId: string | null
  tagId?: string
  verbindung?: KartenVerbindung
  /** Eine Position für ein neues Ziel wird auf der Karte gewählt. */
  setzen: boolean
  onAuswahl: (etappeId: string) => void
  onEdge: (kanteId: string, tagId: string) => void
  onSuche: (kategorie: 'unterkunft' | 'aktivitaeten', etappeId: string) => void
  onPosition: (position: KartenPosition) => void
  onAbbrechen: () => void
}

/**
 * Der gemeinsame Rahmen von Übersicht und Reiseplan: eine Karte, eine Tagesnavigation.
 * Ohne Rahmen (`null`) bringt der Plan beides selbst mit.
 */
export const ReiseRahmenKontext = createContext<{
  tagId: string | null
  /** Tageswahl des Plans, solange er einen Aufenthalt zeigt. */
  tagWahl: (waehlen: ((id: string) => void) | null) => void
  melden: (meldung: KartenMeldung | null) => void
  /** Wo «Ort hinzufügen» Platz findet: über der Karte, über den Bildschirm oder unter dem Tag. */
  ortForm: OrtFlaecheForm
  /** Die Fläche über der Karte. Die Karte darunter bleibt geladen. */
  flaeche: HTMLElement | null
  belegen: (belegt: boolean) => void
} | null>(null)

export function hatKartenorte(reise: Trip): boolean {
  return tripMapStops(reise).some((stop) => stop.position)
}

/** Ohne eine einzige Position und ohne Anbieterkarte gibt es nichts zu zeigen. */
export function useKarteMoeglich(reise: Trip): boolean {
  const anbieterKarte = useContext(PlanKartenKontext) !== null
  const orte = useMemo(() => hatKartenorte(reise), [reise])
  return orte || anbieterKarte
}

/** Die Karte der Reise. Sie bleibt beim Wechsel zwischen Übersicht und Reiseplan stehen. */
export default function ReiseKarte({ reise, ohneTag, meldung, onZiel }: {
  reise: Trip
  ohneTag: readonly TripItem[]
  /** `null` in der Übersicht: die ganze Reise ohne Auswahl. */
  meldung: KartenMeldung | null
  /** Tipp auf ein Ziel in der Übersicht: öffnet den Reiseplan an seinem ersten Tag. */
  onZiel: (etappeId: string, tagId?: string) => void
}) {
  const route = useMemo(() => routeModell(reise).zeilen, [reise])
  const strecken = useMemo(() => planStrecken(reise, ohneTag), [reise, ohneTag])
  const auswaehlen = (id: string) => {
    if (meldung) return meldung.onAuswahl(id)
    const lauf = route.find((zeile) => zeile.art === 'lauf' && zeile.stageId === id)
    onZiel(id, lauf?.art === 'lauf' ? lauf.tagIds[0] : undefined)
  }
  const nichts = () => {}
  const [ganzeReise, setGanzeReise] = useState(false)
  const etappeId = meldung?.etappeId ?? null
  const setzen = meldung?.setzen ?? false
  const tag = meldung?.tagId ? reise.days.find((eintrag) => eintrag.id === meldung.tagId) : undefined
  const name = tag ? tagKurz(tag.dayDate) ?? `Tag ${tag.dayIndex}` : null
  return (
    <PlanKartenplatz reise={reise} route={route} etappe={etappeId ?? undefined} tag={meldung?.tagId} verbindung={meldung?.verbindung} setzen={setzen}
      hinreise={strecken.some((strecke) => strecke.art === 'outbound')} rueckreise={strecken.some((strecke) => strecke.art === 'return')}
      onAuswahl={auswaehlen} onSuche={meldung?.onSuche} onEdge={meldung?.onEdge} onPosition={meldung?.onPosition ?? nichts}>
      <Etappenkarte reise={reise} auswahl={etappeId} tagesfarbe={tag ? tagesfarbeKarte(tag.dayIndex) : undefined} verbindung={meldung?.verbindung}
        umfang={name && etappeId ? { name, ganzeReise, setzen: setGanzeReise } : undefined}
        onAuswahl={auswaehlen} setzen={setzen} onAbbrechen={meldung?.onAbbrechen ?? nichts} onPosition={meldung?.onPosition ?? nichts} />
    </PlanKartenplatz>
  )
}
