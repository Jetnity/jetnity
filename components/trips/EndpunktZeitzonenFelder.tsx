'use client'

import { dauerFuerPunkt, zeitzonenAuswahl, type PlanpunktMitEndpunktzeitzonen } from '@/lib/trips/endpunkt-zeitzonen'
import type { TripItem } from '@/types/trips'

const feld = 'min-h-11 w-full min-w-0 max-w-full rounded-xl border border-line-200 bg-white px-3 py-2 text-base focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10'

export default function EndpunktZeitzonenFelder({
  departureTimeZone,
  arrivalTimeZone,
  onChange,
  disabled,
  punkt,
}: {
  departureTimeZone: string | null
  arrivalTimeZone: string | null
  onChange: (next: { departureTimeZone: string | null; arrivalTimeZone: string | null }) => void
  disabled: boolean
  punkt?: Pick<TripItem, 'kind' | 'startsOn' | 'startsAt' | 'endsOn' | 'endsAt' | 'routeItinerary'> & Partial<PlanpunktMitEndpunktzeitzonen>
}) {
  const auswahl = zeitzonenAuswahl()
  const dauer = punkt ? dauerFuerPunkt({ ...punkt, departureTimeZone, arrivalTimeZone } as TripItem) : null
  return <fieldset disabled={disabled} className="grid min-w-0 gap-3" data-endpunkt-zeitzonen>
    <legend className="mb-1 font-semibold">Zeitzonen der Ortszeiten</legend>
    <p className="text-sm">Die Uhrzeiten bleiben Ortszeiten. Eine gewählte Zeitzone verschiebt sie nicht. Die Angaben sind optional.</p>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label className="grid min-w-0 gap-1 text-sm">Zeitzone bei Abfahrt, optional
        <select className={feld} value={departureTimeZone ?? ''} onChange={(event) => onChange({ departureTimeZone: event.target.value || null, arrivalTimeZone })}>
          <option value="">Noch offen</option>
          {auswahl.map((zone) => <option key={zone.id} value={zone.id}>{zone.label}</option>)}
        </select>
      </label>
      <label className="grid min-w-0 gap-1 text-sm">Zeitzone bei Ankunft, optional
        <select className={feld} value={arrivalTimeZone ?? ''} onChange={(event) => onChange({ departureTimeZone, arrivalTimeZone: event.target.value || null })}>
          <option value="">Noch offen</option>
          {auswahl.map((zone) => <option key={`an-${zone.id}`} value={zone.id}>{zone.label}</option>)}
        </select>
      </label>
    </div>
    {dauer && <p className="text-sm" data-rechnerische-dauer={dauer.art}>{dauer.art === 'bestimmt' ? dauer.text : `Reisedauer offen · ${dauer.grund}`}</p>}
  </fieldset>
}
