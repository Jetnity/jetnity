// lib/trips/reise-orte.ts
//
// Gemeinsame Presentation-Derivation der Zielidentität (TW7-A / ADR-0176).
// Dieselbe Regel wie die Workspace-Übersicht: Etappennamen in position-
// Reihenfolge, getrennt mit ` · `, Herkunft als `ab {origin}`.
//
// Keine persistierte Wahrheit, keine Transit-/Flight-Ziele, keine stille
// Reorder jenseits von `position`. World-Map-Felder bleiben Durchreichung.

import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { ortKurz } from '@/lib/trips/reisetitel'
import type { Trip, TripSummary, TripSummaryStage } from '@/types/trips'

export type ReiseOrtQuelle = {
  origin: string | null
  stages: readonly (Pick<TripSummaryStage, 'name' | 'position'> & {
    countryCode?: string | null
  })[]
}

function zielnamen(reise: ReiseOrtQuelle): string[] {
  return [...reise.stages]
    .sort((links, rechts) => links.position - rechts.position)
    .map((etappe) => {
      const name = etappe.name.trim()
      return name ? gespeicherteEtappeAnzeigen({ name, countryCode: etappe.countryCode }) : ''
    })
    .filter((name) => name.length > 0)
}

export function reiseOrte(reise: ReiseOrtQuelle): string {
  const namen = zielnamen(reise)
  const orte = namen.length > 0 ? namen.join(' · ') : 'Ziel noch offen'
  // Abreise hat in der Liste kein Land. Ohne dieses Kontextpaar bleibt der gespeicherte Text.
  return reise.origin ? `${orte} · ab ${reise.origin}` : orte
}

/**
 * Der Weg einer Reise unter ihrem Titel: «Zürich → Lissabon → Sintra». Nennt der Titel schon jedes Ziel, bleibt nur,
 * was er nicht sagt: «ab Zürich». `null`, wenn nichts zu ergänzen ist.
 */
export function reiseWeg(reise: ReiseOrtQuelle, titel: string): string | null {
  const ziele = zielnamen(reise)
  const origin = reise.origin?.trim() ?? ''
  // Die Liste führt keine Ortskennung. Der Zusatz im Namen belegt selbst, dass es ein Flughafen ist.
  const ab = origin ? ortKurz(origin, /(?:Airport|Flughafen)$/i.test(origin) ? 'airport:' : null) : ''
  if (ziele.length === 0) return ab ? `Ziel noch offen · ab ${ab}` : 'Ziel noch offen'
  if (ziele.every((name) => titel.includes(name))) return ab ? `ab ${ab}` : null
  return [...(ab ? [ab] : []), ...ziele].join(' → ')
}

export function tripItemCount(reise: Pick<Trip, 'days' | 'ohneTag'>): number {
  return reise.days.reduce((summe, tag) => summe + tag.items.length, 0) + reise.ohneTag.length
}

export function tripAlsUebersicht(reise: Trip): TripSummary {
  const stages = reise.stages.map((etappe) => ({
    name: etappe.name,
    position: etappe.position,
    countryCode: etappe.countryCode,
    placeId: etappe.placeId,
    latitude: etappe.latitude,
    longitude: etappe.longitude,
  }))
  return {
    id: reise.id,
    title: reise.title,
    origin: reise.origin,
    startDate: reise.startDate,
    endDate: reise.endDate,
    travellers: reise.travellers,
    currency: reise.currency,
    budgetAmount: reise.budgetAmount,
    status: reise.status,
    updatedAt: reise.updatedAt,
    stages,
    stageCount: stages.length,
    dayCount: reise.days.length,
    itemCount: tripItemCount(reise),
  }
}
