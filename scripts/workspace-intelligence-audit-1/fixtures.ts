import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import { fixture as direktFixture } from '@/scripts/direct-trip-editing-1/fixture'
import type { CreateTripInput, Trip, TripItem } from '@/types/trips'

export const AUDIT_SEED = 'a11d0000-0000-4000-8000-00000000a11d'
export const UNDO_SEED = '817a7ff5-1359-48d8-952c-893932c2b741'
export const HEUTE = '2026-12-08'

export function nachtfaehre(): Trip {
  return { ...aufenthaltFixture(), party: [] }
}

/** Dieselbe Ein-Ziel-Reise wie TW9 A02: lodging-Lücken sind dort auswertbar. */
export function splitAufenthalt(): Trip {
  const r = nachtfaehre()
  r.stages = [r.stages[1]!]
  r.startDate = r.stages[0]!.arrivalDate
  r.endDate = r.stages[0]!.departureDate
  r.origin = 'Split'
  r.originPlaceId = null
  r.days = r.days.slice(1, 5).map((d, i) => ({ ...d, dayIndex: i + 1, items: d.items.filter((p) => p.kind === 'stay') }))
  return r
}

/** Ancona mit eigener Übernachtung, analog F4: danach sind Etappenintervalle vollständig. */
export function nachtfaehreMitAnconaNacht(): Trip {
  const r = nachtfaehre()
  r.startDate = '2026-12-08'
  r.stages[0] = { ...r.stages[0]!, arrivalDate: '2026-12-08' }
  r.days = [
    { id: 'day-0', dayIndex: 1, stageId: 'stage-a', dayDate: '2026-12-08', title: null, items: [] },
    ...r.days.map((tag) => ({ ...tag, dayIndex: tag.dayIndex + 1 })),
  ]
  return r
}

export function rundflug(): Trip {
  return { ...aufenthaltFlugFixture(), party: [] }
}

export function direkteReise(): Trip {
  return direktFixture()
}

export function kostenreise(punkte: TripItem[], teil: Partial<Trip> = {}): Trip {
  const basis = n12Reise()
  const [erster, ...rest] = basis.days
  return {
    ...basis,
    currency: 'CHF',
    budgetAmount: null,
    ohneTag: [],
    days: [{ ...erster!, items: punkte }, ...rest.map((tag) => ({ ...tag, items: [] }))],
    ...teil,
  }
}

export function gastEingabe(teil: Partial<CreateTripInput> = {}): CreateTripInput {
  return {
    clientRef: 'trip-wia-i1-gast',
    title: 'WORK TEST Intelligence I1',
    destination: 'Split',
    destinationPlaceId: 'geonames:3190261',
    origin: 'Zürich',
    originPlaceId: 'geonames:2657896',
    startDate: '2026-12-09',
    endDate: '2026-12-14',
    travellers: 2,
    currency: 'CHF',
    budgetAmount: 4200,
    pace: 'balanced',
    interests: ['culture'],
    travelWish: null,
    ...teil,
  }
}

/** Überlappende Aktivitäten ohne Uhrkontext: ausdrücklich nicht auswertbar. */
export function zeitkonfliktReise(): Trip {
  const reise = nachtfaehre()
  const tag = reise.days[1]!
  tag.items = [
    ...tag.items,
    n12Punkt({
      id: 'act-overlap-a',
      kind: 'activity',
      title: 'WORK TEST Führung A',
      dayId: tag.id,
      stageId: tag.stageId,
      startsOn: '2026-12-10',
      startsAt: '10:00',
      endsOn: '2026-12-10',
      endsAt: '12:00',
    }),
    n12Punkt({
      id: 'act-overlap-b',
      kind: 'activity',
      title: 'WORK TEST Führung B',
      dayId: tag.id,
      stageId: tag.stageId,
      startsOn: '2026-12-10',
      startsAt: '11:00',
      endsOn: '2026-12-10',
      endsAt: '13:00',
    }),
  ]
  return reise
}

/** Gleicher kanonischer Flughafen liefert den Uhrkontext für eine auswertbare Überschneidung. */
export function zeitkonfliktAuswertbar(): Trip {
  const reise = direkteReise()
  const tag = reise.days[0]!
  const transfer = (id: string, title: string, startsAt: string, endsAt: string) => n12Punkt({
    id,
    kind: 'transfer',
    title,
    dayId: tag.id,
    stageId: tag.stageId,
    startsOn: tag.dayDate,
    startsAt,
    endsOn: tag.dayDate,
    endsAt,
    mobilityMode: 'transfer',
    mobilityEvidence: 'user',
    originPlaceId: 'airport:ZRH',
    destinationPlaceId: 'airport:ZRH',
    originName: 'Zürich',
    destinationName: 'Zürich',
  })
  reise.days = reise.days.map((eintrag) => eintrag.id === tag.id
    ? { ...eintrag, items: [transfer('xfer-a', 'WORK TEST Transfer A', '10:00', '11:00'), transfer('xfer-b', 'WORK TEST Transfer B', '10:30', '11:30')] }
    : { ...eintrag, items: [] })
  return reise
}

export { n12Punkt }
