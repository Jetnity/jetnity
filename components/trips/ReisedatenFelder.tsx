'use client'

import type { ManuelleReisedaten } from '@/lib/trips/manuelle-reisedaten'
import { MOBILITY_MODE_BEZEICHNUNG } from '@/lib/mobility/domain'
import { manuelleMobilitaetsmodi, type Autofahrtvertrag } from '@/lib/trips/eigene-autofahrt'
import { VEHICLE_CLASSES, TRANSMISSIONS, type TripItemKind } from '@/types/trips'

const feld = 'min-h-11 w-full min-w-0 max-w-full rounded-xl border border-line-200 bg-white px-3 py-2 text-base focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10'
const klasse = { mini: 'Kleinwagen', economy: 'Economy', compact: 'Kompakt', intermediate: 'Mittelklasse', standard: 'Standard', fullsize: 'Grosswagen', premium: 'Premium', luxury: 'Luxus', suv: 'SUV', van: 'Van', other: 'Andere Klasse' }

/** Same stored fields for create/edit, guest/account; never starts a provider request. */
export default function ReisedatenFelder({ kind, value, onChange, disabled, autofahrtvertrag }: {
  kind: TripItemKind; value: ManuelleReisedaten; onChange: (value: ManuelleReisedaten) => void; disabled: boolean
  autofahrtvertrag?: Autofahrtvertrag
}) {
  const setzen = <K extends keyof ManuelleReisedaten>(key: K, next: ManuelleReisedaten[K]) => onChange({ ...value, [key]: next })
  const miete = kind === 'rental_car'
  const verbindung = kind === 'transfer'
  const ort = value.mobilityMode === 'rail' ? 'Bahnhof' : value.mobilityMode === 'ferry' ? 'Hafen' : 'Ort'
  return <fieldset disabled={disabled} className="grid min-w-0 gap-4" data-manuelle-reisedaten>
    <legend className="mb-2 font-semibold">Deine Angaben</legend>
    {verbindung && <label className="grid min-w-0 gap-1 text-sm">Verkehrsmittel<select className={feld} value={value.mobilityMode ?? ''} onChange={event => setzen('mobilityMode', event.target.value ? event.target.value as ManuelleReisedaten['mobilityMode'] : null)}>
      <option value="">Noch offen</option>{manuelleMobilitaetsmodi(autofahrtvertrag).map(mode => <option key={mode} value={mode}>{MOBILITY_MODE_BEZEICHNUNG[mode]}</option>)}
    </select></label>}
    {(verbindung || miete) && <>
      {miete && <p className="text-sm">Abholung und Rückgabe betreffen den Mietwagen. Sie belegen keine Fahrt zwischen diesen Orten.</p>}
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm">{miete ? 'Abholort' : `${ort} bei Abfahrt`}, optional<input className={feld} value={value.originName ?? ''} maxLength={120} onChange={event => onChange({ ...value, originName: event.target.value || null, originPlaceId: null })} /></label>
        <label className="grid min-w-0 gap-1 text-sm">{miete ? 'Rückgabeort' : `${ort} bei Ankunft`}, optional<input className={feld} value={value.destinationName ?? ''} maxLength={120} onChange={event => onChange({ ...value, destinationName: event.target.value || null, destinationPlaceId: null })} /></label>
      </div>
    </>}
    {verbindung && <label className="grid min-w-0 gap-1 text-sm">{value.mobilityMode === 'rail' ? 'Zugnummer' : value.mobilityMode === 'ferry' ? 'Schiffs- oder Fährverbindung' : 'Verbindungsnummer'}, optional<input className={feld} value={value.connectionRef ?? ''} maxLength={40} onChange={event => setzen('connectionRef', event.target.value || null)} /></label>}
    {miete && <>
      <label className="grid min-w-0 gap-1 text-sm">Vermieter, optional<input className={feld} value={value.rentalSupplier ?? ''} maxLength={120} onChange={event => setzen('rentalSupplier', event.target.value || null)} /></label>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm">Fahrzeugklasse<select className={feld} value={value.vehicleClass ?? ''} onChange={event => setzen('vehicleClass', event.target.value ? event.target.value as ManuelleReisedaten['vehicleClass'] : null)}><option value="">Noch offen</option>{VEHICLE_CLASSES.map(v => <option key={v} value={v}>{klasse[v as keyof typeof klasse] ?? v}</option>)}</select></label>
        <label className="grid min-w-0 gap-1 text-sm">Getriebe<select className={feld} value={value.transmission ?? ''} onChange={event => setzen('transmission', event.target.value ? event.target.value as ManuelleReisedaten['transmission'] : null)}><option value="">Noch offen</option>{TRANSMISSIONS.map(v => <option key={v} value={v}>{v === 'manual' ? 'Manuell' : 'Automatik'}</option>)}</select></label>
      </div>
    </>}
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label className="grid min-w-0 gap-1 text-sm">Betrag, optional<input className={feld} type="number" inputMode="decimal" step="0.01" min="0" max="9999999999.99" value={value.priceAmount ?? ''} onChange={event => setzen('priceAmount', event.target.value === '' ? null : Number(event.target.value))} /></label>
      <label className="grid min-w-0 gap-1 text-sm">Originalwährung<input className={feld} placeholder="z. B. CHF oder EUR" maxLength={3} value={value.priceCurrency ?? ''} onChange={event => setzen('priceCurrency', event.target.value.toUpperCase() || null)} /></label>
    </div>
    <p className="text-sm">Ohne Betrag bleibt der Preis offen. 0 bedeutet kostenlos. Preisstand unbekannt; dein Eintrag ist keine Anbieterbestätigung.</p>
  </fieldset>
}
