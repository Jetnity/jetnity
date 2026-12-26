// lib/home/beispielreise.ts
//
// Die Beispielreise der Startseite.
//
// Sie läuft durch dieselben Ableitungen wie eine echte Reise («Als Nächstes»,
// «Kosten»). Das Beispiel kann deshalb nie mehr versprechen, als Jetnity zeigt.
// Namen und Beträge sind frei gewählt: kein Angebot, kein Anbieter, keine Buchung.

import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { attentionAbleiten } from '@/lib/trips/attention'
import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { kostenbild, kostenNachArt } from '@/lib/trips/kostenbild'
import { naechteHalboffen } from '@/lib/trips/naechte-abdeckung'
import { reiseschritteAbleiten, type SchrittSymbol } from '@/lib/trips/reiseschritte'
import { ortKurz, reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'

const ANGELEGT = '2026-12-01T09:00:00.000Z'
const BEGINN = '2027-05-12'
const WECHSEL = '2027-05-16'
const ENDE = '2027-05-20'

/** Ort des Bildes. Er steht auch bei den Reiseideen, damit keine zusätzliche Fotosuche entsteht. */
export const BEISPIEL_ZIEL_ID = 'geonames:2267057'

const LEERER_EINTRAG: Omit<TripItem, 'id' | 'kind' | 'title'> = {
  dayId: null, stageId: null, note: null, position: 1,
  startsOn: null, startsAt: null, endsOn: null, endsAt: null,
  priceAmount: null, priceCurrency: null, provider: null, externalRef: null, bookingUrl: null,
  bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null,
  mobilityMode: null, originPlaceId: null, destinationPlaceId: null, originName: null, destinationName: null,
  connectionRef: null, mobilityChanges: null, mobilityEvidence: null,
  rentalSupplier: null, vehicleClass: null, transmission: null, rentalEvidence: null,
}

const ETAPPEN: TripStage[] = [
  { id: 'lissabon', position: 1, name: 'Lissabon', countryCode: 'PT', arrivalDate: BEGINN, departureDate: WECHSEL, latitude: 38.7223, longitude: -9.1393, placeId: BEISPIEL_ZIEL_ID },
  { id: 'amsterdam', position: 2, name: 'Amsterdam', countryCode: 'NL', arrivalDate: WECHSEL, departureDate: ENDE, latitude: 52.374, longitude: 4.8897, placeId: 'geonames:2759794' },
]

const chf = (betrag: number) => ({ priceAmount: betrag, priceCurrency: 'CHF' })

type Eintrag = Pick<TripItem, 'id' | 'kind' | 'title'> & Partial<TripItem>

/** Einträge je Reisetag (1 = Ankunftstag). */
const EINTRAEGE: Record<number, Eintrag[]> = {
  1: [
    { id: 'hinflug', kind: 'flight', title: 'Zürich → Lissabon', startsAt: '09:40', endsAt: '11:35', ...chf(380) },
    { id: 'unterkunft', kind: 'stay', title: 'Pension in der Alfama', position: 2, endsOn: WECHSEL, ...chf(520) },
  ],
  2: [{ id: 'altstadt', kind: 'activity', title: 'Spaziergang durch die Altstadt', startsAt: '10:00' }],
  3: [{ id: 'sintra', kind: 'activity', title: 'Tagesausflug nach Sintra', startsAt: '09:00', ...chf(90) }],
  9: [{ id: 'rueckflug', kind: 'flight', title: 'Amsterdam → Zürich', startsAt: '17:10', endsAt: '18:35', ...chf(260) }],
}

function reisetage(): TripDay[] {
  return [...naechteHalboffen(BEGINN, ENDE), ENDE].map((datum, index) => {
    const id = `tag-${index + 1}`
    const stageId = datum < WECHSEL ? 'lissabon' : 'amsterdam'
    return {
      id, stageId, dayIndex: index + 1, dayDate: datum, title: null,
      items: (EINTRAEGE[index + 1] ?? []).map((eintrag) => ({ ...LEERER_EINTRAG, startsOn: datum, dayId: id, stageId, ...eintrag })),
    }
  })
}

export const BEISPIELREISE: Trip = {
  id: 'beispielreise', clientRef: 'beispielreise', title: 'Lissabon',
  origin: 'Zürich', originPlaceId: 'geonames:2657896',
  startDate: BEGINN, endDate: ENDE, travellers: 2, currency: 'CHF', budgetAmount: 2600,
  status: 'draft', pace: 'balanced', interests: [], travelWish: null, dayStageAssignmentMode: 'explicit',
  revision: 1, lastMutationId: null, stages: ETAPPEN, days: reisetage(), ohneTag: [],
  createdAt: ANGELEGT, updatedAt: ANGELEGT,
}

export type Beispielansicht = {
  titel: string
  weg: string
  zeitraum: string
  reisende: string
  halte: { name: string; aufenthalt: string; unterkunft: string | null }[]
  schritte: { id: string; symbol: SchrittSymbol; titel: string; zeilen: string[] }[]
  geplant: string[]
  kosten: { gesamt: number; waehrung: string; budget: number; rest: number; anteil: number; arten: { name: string; betrag: number }[] }
}

/** Was die Übersicht zu dieser Reise zeigen würde. Ohne eigene Texte zum Zustand der Reise. */
export function beispielansicht(reise: Trip = BEISPIELREISE): Beispielansicht {
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const bild = kostenbild(reise)
  const summe = bild.summen[0]
  const vergleich = bild.budget?.vergleich
  if (!summe || !bild.budget || !vergleich) throw new Error('Die Beispielreise braucht Preise und ein Budget in derselben Währung.')
  const { schritte, fertig } = reiseschritteAbleiten({
    reise,
    bericht: tripAuditV1(reise, undefined, { kosten: bild, einreise: [], reisendeBearbeitbar: true }),
    attention: attentionAbleiten({ reise, orchestriereSafety: false, orchestriereSeasonal: false }),
    reisendeBearbeitbar: true,
  })
  const namen = etappen.map((etappe) => gespeicherteEtappeAnzeigen(etappe))
  return {
    titel: reiseTitelAnzeigen(reise),
    weg: [ortKurz(reise.origin ?? '', reise.originPlaceId), ...namen].filter(Boolean).join(' → '),
    zeitraum: etappenZeitraumAnzeigen(reise.startDate, reise.endDate) ?? '',
    reisende: `${reise.travellers} Personen`,
    halte: etappen.map((etappe, index) => {
      const naechte = naechteHalboffen(etappe.arrivalDate!, etappe.departureDate!).length
      const unterkunft = reise.days.flatMap((tag) => tag.items).find((eintrag) => eintrag.kind === 'stay' && eintrag.stageId === etappe.id)
      return {
        name: namen[index]!,
        aufenthalt: `${etappenZeitraumAnzeigen(etappe.arrivalDate, etappe.departureDate)} · ${naechte} Nächte`,
        unterkunft: unterkunft?.title ?? null,
      }
    }),
    schritte: schritte.map(({ id, symbol, titel, zeilen }) => ({ id, symbol, titel, zeilen })),
    geplant: fertig.map((bereich) => bereich.text),
    kosten: {
      gesamt: summe.gesamt,
      waehrung: summe.waehrung,
      budget: bild.budget.betrag,
      rest: vergleich.rest,
      anteil: Math.min(100, Math.round((vergleich.geplant / bild.budget.betrag) * 100)),
      arten: kostenNachArt(bild).map((zeile) => ({ name: ART_BEZEICHNUNG[zeile.art], betrag: zeile.gesamt })),
    },
  }
}
