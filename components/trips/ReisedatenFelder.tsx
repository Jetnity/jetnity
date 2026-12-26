'use client'

import { AUSWAHL, EINGABE, FELD, FELDPAAR } from '@/components/trips/reiseplan/knoepfe'
import type { ManuelleReisedaten } from '@/lib/trips/manuelle-reisedaten'
import { MOBILITY_MODE_BEZEICHNUNG } from '@/lib/mobility/domain'
import { TRANSMISSION_BEZEICHNUNG, VEHICLE_CLASS_BEZEICHNUNG } from '@/lib/rental-cars/domain'
import { manuelleMobilitaetsmodi, type Autofahrtvertrag } from '@/lib/trips/eigene-autofahrt'
import { VEHICLE_CLASSES, TRANSMISSIONS, type TripItemKind } from '@/types/trips'


/**
 * Angaben zu einer Verbindung oder einem Mietwagen. `haupt` zeigt, was fast immer
 * gebraucht wird, `weitere` den Rest. Gleiche gespeicherte Felder für Gast und Konto.
 */
export default function ReisedatenFelder({ teil, kind, value, onChange, disabled, waehrung = null, autofahrtvertrag }: {
  teil: 'haupt' | 'weitere'
  /** Vorschlag zum ersten Betrag, meist die Reisewährung. Er steht sichtbar im Feld. */
  waehrung?: string | null
  kind: TripItemKind; value: ManuelleReisedaten; onChange: (value: ManuelleReisedaten) => void; disabled: boolean
  autofahrtvertrag?: Autofahrtvertrag
}) {
  const setzen = <K extends keyof ManuelleReisedaten>(key: K, next: ManuelleReisedaten[K]) => onChange({ ...value, [key]: next })
  const miete = kind === 'rental_car'
  if (teil === 'haupt') return <fieldset disabled={disabled} className="grid min-w-0 gap-5" data-manuelle-reisedaten>
    <legend className="sr-only">{miete ? 'Abholung und Rückgabe' : 'Strecke'}</legend>
    {miete ? null : <label className={FELD}>Verkehrsmittel<select data-erstes-feld="" className={AUSWAHL} value={value.mobilityMode ?? ''} onChange={event => setzen('mobilityMode', event.target.value ? event.target.value as ManuelleReisedaten['mobilityMode'] : null)}>
      <option value="">Noch offen</option>{manuelleMobilitaetsmodi(autofahrtvertrag).map(mode => <option key={mode} value={mode}>{MOBILITY_MODE_BEZEICHNUNG[mode]}</option>)}
    </select></label>}
    <div className={FELDPAAR}>
      <label className={FELD}>{miete ? 'Abholort' : 'Von'}<input data-erstes-feld={miete ? '' : undefined} className={EINGABE} value={value.originName ?? ''} maxLength={120} onChange={event => onChange({ ...value, originName: event.target.value || null, originPlaceId: null })} /></label>
      <label className={FELD}>{miete ? 'Rückgabeort' : 'Nach'}<input className={EINGABE} value={value.destinationName ?? ''} maxLength={120} onChange={event => onChange({ ...value, destinationName: event.target.value || null, destinationPlaceId: null })} /></label>
    </div>
  </fieldset>
  return <fieldset disabled={disabled} className="grid min-w-0 gap-5" data-weitere-reisedaten>
    <legend className="sr-only">Weitere Angaben</legend>
    {miete ? <>
      <label className={FELD}>Vermieter<input className={EINGABE} value={value.rentalSupplier ?? ''} maxLength={120} onChange={event => setzen('rentalSupplier', event.target.value || null)} /></label>
      <div className={FELDPAAR}>
        <label className={FELD}>Fahrzeugklasse<select className={AUSWAHL} value={value.vehicleClass ?? ''} onChange={event => setzen('vehicleClass', event.target.value ? event.target.value as ManuelleReisedaten['vehicleClass'] : null)}><option value="">Noch offen</option>{VEHICLE_CLASSES.map(v => <option key={v} value={v}>{VEHICLE_CLASS_BEZEICHNUNG[v]}</option>)}</select></label>
        <label className={FELD}>Getriebe<select className={AUSWAHL} value={value.transmission ?? ''} onChange={event => setzen('transmission', event.target.value ? event.target.value as ManuelleReisedaten['transmission'] : null)}><option value="">Noch offen</option>{TRANSMISSIONS.map(v => <option key={v} value={v}>{TRANSMISSION_BEZEICHNUNG[v]}</option>)}</select></label>
      </div>
    </> : <label className={FELD}>{value.mobilityMode === 'rail' ? 'Zugnummer' : value.mobilityMode === 'ferry' ? 'Schiff oder Fährverbindung' : 'Verbindungsnummer'}<input className={EINGABE} value={value.connectionRef ?? ''} maxLength={40} onChange={event => setzen('connectionRef', event.target.value || null)} /></label>}
    <div className={FELDPAAR}>
      <label className={FELD}>Preis<input className={EINGABE} type="number" inputMode="decimal" step="0.01" min="0" max="9999999999.99" value={value.priceAmount ?? ''} onChange={event => onChange(event.target.value === '' ? { ...value, priceAmount: null, priceCurrency: null } : { ...value, priceAmount: Number(event.target.value), priceCurrency: value.priceCurrency ?? waehrung })} /></label>
      <label className={FELD}>Währung<input className={EINGABE} placeholder="z. B. CHF" maxLength={3} value={value.priceCurrency ?? ''} onChange={event => setzen('priceCurrency', event.target.value.toUpperCase() || null)} /></label>
    </div>
  </fieldset>
}
