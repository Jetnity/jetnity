'use client'

// components/trips/MietwagenBereich.tsx
//
// Mietwagen innerhalb von Mobilität. Suche zuerst, gespeicherte Mietwagen
// und aufklappbare manuelle Erfassung mit leeren Startwerten danach.
// Kein eigener Top-Level-Tab. Keine Fake-Angebote.

import * as React from 'react'
import Suchkalender from '@/components/trips/organisieren/auswahl/Suchkalender'
import { ChevronRight } from 'lucide-react'

import { mietwagenBestand, mietwagenDetails } from '@/lib/rental-cars/bestand'
import {
  TRANSMISSION_BEZEICHNUNG,
  VEHICLE_CLASS_BEZEICHNUNG,
} from '@/lib/rental-cars/domain'
import { rentalManuellHinweise, rentalManuellStartwerte } from '@/lib/rental-cars/manuell-start'
import type { RentalCarManuellEingabe } from '@/lib/rental-cars/schema'
import { rentalOneWay } from '@/lib/rental-cars/zeitraum'
import BuchungsSiegel from '@/components/trips/BuchungsSiegel'
import { GespeicherterPreisstand } from '@/components/trips/LeistungsStatus'
import DiscoverCarsMietwagen from '@/components/trips/rental/DiscoverCarsMietwagen'
import OrganisierenFeldgruppe from '@/components/trips/OrganisierenFeldgruppe'
import { kannBuchungMarkieren } from '@/lib/trips/buchung'
import {
  BUCHUNG_AKTION_KLASSE,
  BUCHUNG_BEDEUTUNG,
  BUCHUNG_WIRD_GESPEICHERT,
  bookingItemDisappeared,
  bookingTripChanged,
  beginRentalSave,
  createBookingMemory,
  createRentalMemory,
  endRentalSave,
  rememberRentalSubmit,
  rentalFocusCurrent,
  rentalStillOwned,
  rentalTripChanged,
  restoreOwnedFocus,
  bookingZeiger,
  bookingZeigerMerken,
  startBookingAction,
} from '@/components/trips/useBookingActionLifecycle'
import { ARBEITSFELD_SPALTEN_KLASSE } from '@/lib/trips/cross-device-interaction-1'
import {
  ORGANISIEREN_EINGABE_KLASSE,
  ORGANISIEREN_FLAECHE_KLASSE,
  ORGANISIEREN_PRIMAR_KLASSE,
  ORGANISIEREN_TEXTAREA_KLASSE,
} from '@/lib/trips/organize-premium-experience-6'
import {
  TRANSMISSIONS,
  VEHICLE_CLASSES,
  type Transmission,
  type Trip,
  type TripItem,
  type VehicleClass,
} from '@/types/trips'

export default function MietwagenBereich({
  reise,
  ohneTag = [],
  onBuchungsstatus,
  onManuellAnlegen,
  sichtbar = true,
}: {
  reise: Trip
  ohneTag?: readonly TripItem[]
  onBuchungsstatus?: (itemId: string, gebucht: boolean) => Promise<string | null>
  onManuellAnlegen?: (eingabe: RentalCarManuellEingabe) => Promise<string | null>
  sichtbar?: boolean
}) {
  const bestand = mietwagenBestand(reise, ohneTag)
  const aktionIds = bestand.items.map((punkt) => punkt.id)
  const [memory] = React.useState(createBookingMemory())
  const [pendingId, setPendingId] = React.useState<string | null>(null)
  const [meldung, setMeldung] = React.useState('')
  const [seenTripId, setSeenTripId] = React.useState(reise.id)
  if (bookingTripChanged(memory, seenTripId, reise.id)) {
    setSeenTripId(reise.id)
    setPendingId(null)
    setMeldung('')
  }
  if (bookingItemDisappeared(memory, aktionIds)) setPendingId(null)

  const setzen = (itemId: string, gebucht: boolean, button: HTMLButtonElement | null, zeiger = bookingZeiger(null)) => {
    if (!onBuchungsstatus) return
    startBookingAction(memory, onBuchungsstatus, itemId, gebucht, button, (nextPending, nextMessage) => {
      setPendingId(nextPending)
      setMeldung(nextMessage)
    }, zeiger)
  }

  return (
    <div className="grid gap-6">
      {sichtbar ? <DiscoverCarsMietwagen key={`${reise.id}:${reise.revision}`} reise={reise} /> : null}

      <section
        aria-label="Dein Mietwagen"
        aria-busy={pendingId !== null}
        data-organisieren-flaeche="bestand"
        className={bestand.items.length ? ORGANISIEREN_FLAECHE_KLASSE : 'min-w-0'}
      >
        <h2 className={bestand.items.length ? 'text-title text-foreground' : 'text-body text-muted-foreground'}>
          {bestand.items.length ? 'Deine Mietwagen' : 'Noch kein Mietwagen in deiner Reise.'}
        </h2>

        {bestand.items.length > 0 ? (
          <ul className="mt-4 divide-y divide-border">
            {bestand.items.map((punkt) => (
              <li
                key={punkt.id}
                className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="break-words text-subtitle text-foreground">{punkt.title}</p>
                  <p className="mt-0.5 break-words text-body text-muted-foreground">
                    {mietwagenDetails(punkt)}
                    {rentalOneWay(punkt) === 'one_way' ? ' · Rückgabe an einem anderen Ort' : ''}
                    {punkt.vehicleClass ? ` · ${VEHICLE_CLASS_BEZEICHNUNG[punkt.vehicleClass]}` : ''}
                    {punkt.transmission ? ` · ${TRANSMISSION_BEZEICHNUNG[punkt.transmission]}` : ''}
                  </p>
                </div>
                <div className="flex min-h-11 flex-wrap items-center gap-2">
                  <BuchungsSiegel status={punkt.bookingStatus === 'booked' ? 'booked' : 'selected'} punkt={punkt} />
                  <GespeicherterPreisstand punkt={punkt} />
                  {kannBuchungMarkieren(punkt) && onBuchungsstatus ? (
                    <button
                      type="button"
                      disabled={pendingId !== null && pendingId !== punkt.id}
                      aria-disabled={pendingId !== null}
                      onPointerDown={bookingZeigerMerken}
                      onClick={(event) => setzen(punkt.id, punkt.bookingStatus !== 'booked', event?.currentTarget ?? null, bookingZeiger(event))}
                      className={`${BUCHUNG_AKTION_KLASSE}${pendingId !== null ? ' opacity-50' : ''}`}
                    >
                      {pendingId === punkt.id ? 'Wird gespeichert …' : punkt.bookingStatus === 'booked' ? 'Buchung korrigieren' : 'Als gebucht markieren'}
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {onBuchungsstatus && bestand.items.some(kannBuchungMarkieren) ? (
          <p className="mt-3 text-meta text-muted-foreground">{BUCHUNG_BEDEUTUNG}</p>
        ) : null}
        {pendingId ? <p role="status" className="mt-4 text-body text-foreground">{BUCHUNG_WIRD_GESPEICHERT}</p> : null}
        {meldung ? (
          <p role="alert" className="mt-4 text-body text-destructive">
            {meldung}
          </p>
        ) : null}
      </section>

      {onManuellAnlegen ? <ManuellerMietwagen reise={reise} onAnlegen={onManuellAnlegen} /> : null}
    </div>
  )
}

function ManuellerMietwagen({
  reise,
  onAnlegen,
}: {
  reise: Trip
  onAnlegen: (eingabe: RentalCarManuellEingabe) => Promise<string | null>
}) {
  const startwerte = rentalManuellStartwerte()
  const hinweise = rentalManuellHinweise(reise)
  const [pickupName, setPickupName] = React.useState(startwerte.pickupName)
  const [dropoffName, setDropoffName] = React.useState(startwerte.dropoffName)
  const [pickupOn, setPickupOn] = React.useState(startwerte.pickupOn)
  const [pickupAt, setPickupAt] = React.useState(startwerte.pickupAt)
  const [dropoffOn, setDropoffOn] = React.useState(startwerte.dropoffOn)
  const [dropoffAt, setDropoffAt] = React.useState(startwerte.dropoffAt)
  const [rentalSupplier, setRentalSupplier] = React.useState('')
  const [vehicleClass, setVehicleClass] = React.useState<VehicleClass | ''>('')
  const [transmission, setTransmission] = React.useState<Transmission | ''>('')
  const [note, setNote] = React.useState('')
  const [laeuft, setLaeuft] = React.useState(false)
  const [meldung, setMeldung] = React.useState('')
  const [hinweis, setHinweis] = React.useState('')
  const [memory] = React.useState(createRentalMemory())
  const [seenTripId, setSeenTripId] = React.useState(reise.id)
  if (rentalTripChanged(memory, seenTripId, reise.id)) {
    setSeenTripId(reise.id)
    setLaeuft(false)
    setMeldung('')
    setHinweis('')
  }

  const speichern = async (ereignis: React.FormEvent) => {
    ereignis.preventDefault()
    const claimed = beginRentalSave(memory)
    if (!claimed) return
    const { token, serial } = claimed
    setMeldung('')
    setHinweis('')
    setLaeuft(true)
    let fehler: string | null = null
    let abgelehnt = false
    try {
      fehler = await onAnlegen({
        title: null,
        pickupName,
        dropoffName,
        pickupPlaceId: null,
        dropoffPlaceId: null,
        pickupOn: pickupOn || null,
        pickupAt: pickupAt || null,
        dropoffOn: dropoffOn || null,
        dropoffAt: dropoffAt || null,
        rentalSupplier: rentalSupplier || null,
        vehicleClass: vehicleClass || null,
        transmission: transmission || null,
        priceAmount: null,
        priceCurrency: null,
        note: note || null,
        dayId: null,
        stageId: null,
      })
    } catch {
      abgelehnt = true
    }
    if (!rentalStillOwned(memory, token)) return
    endRentalSave(memory)
    setLaeuft(false)
    if (abgelehnt) {
      setMeldung('Der Mietwagen konnte nicht gespeichert werden. Deine Eingabe bleibt erhalten.')
    } else if (fehler) {
      setMeldung(fehler)
    } else {
      setHinweis('Dein Mietwagen steht jetzt in deinem Reiseplan.')
      const leer = rentalManuellStartwerte()
      setPickupName(leer.pickupName)
      setDropoffName(leer.dropoffName)
      setPickupOn(leer.pickupOn)
      setPickupAt(leer.pickupAt)
      setDropoffOn(leer.dropoffOn)
      setDropoffAt(leer.dropoffAt)
      setRentalSupplier('')
      setVehicleClass('')
      setTransmission('')
      setNote('')
    }
    const submit = memory.submit
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        if (!rentalFocusCurrent(memory, serial)) return
        restoreOwnedFocus(submit)
      }, 0)
    }
  }

  return (
    <details
      aria-label="Manueller Mietwagen"
      data-organisieren-flaeche="manuell"
      className={`${ORGANISIEREN_FLAECHE_KLASSE} group`}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-subtitle text-foreground [&::-webkit-details-marker]:hidden">
        Mietwagen selbst eintragen
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <p className="mt-1 max-w-prose text-body text-muted-foreground">Für einen Mietwagen, den du schon gewählt oder gebucht hast.</p>

      <form className="mt-5 grid gap-4 lg:grid-cols-2" aria-busy={laeuft} onSubmit={(ereignis) => void speichern(ereignis)}>
        <OrganisierenFeldgruppe titel="Orte">
          <div className={ARBEITSFELD_SPALTEN_KLASSE}>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">
              Abholung
              <input
                value={pickupName}
                disabled={laeuft}
                onChange={(ereignis) => setPickupName(ereignis.target.value)}
                placeholder={hinweise.pickupName}
                required
                maxLength={120}
                className={ORGANISIEREN_EINGABE_KLASSE}
              />
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">
              Rückgabe
              <input
                value={dropoffName}
                disabled={laeuft}
                onChange={(ereignis) => setDropoffName(ereignis.target.value)}
                placeholder={hinweise.dropoffName}
                required
                maxLength={120}
                className={ORGANISIEREN_EINGABE_KLASSE}
              />
            </label>
          </div>
        </OrganisierenFeldgruppe>

        <OrganisierenFeldgruppe titel="Abholung">
          <div className={ARBEITSFELD_SPALTEN_KLASSE}>
            <Suchkalender start={pickupOn} ende="" startLabel="Abholdatum" endeLabel="" einzeln optional
              min="1900-01-01" max="9999-12-31" minTage={0} disabled={laeuft} kontext="Deine eigenen Angaben"
              setzen={wert => setPickupOn(wert)} />
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">
              Uhrzeit
              <input
                type="time"
                value={pickupAt}
                disabled={laeuft}
                onChange={(ereignis) => setPickupAt(ereignis.target.value)}
                className={ORGANISIEREN_EINGABE_KLASSE}
              />
            </label>
          </div>
        </OrganisierenFeldgruppe>

        <OrganisierenFeldgruppe titel="Rückgabe">
          <div className={ARBEITSFELD_SPALTEN_KLASSE}>
            <Suchkalender start={dropoffOn} ende="" startLabel="Rückgabedatum" endeLabel="" einzeln optional
              min="1900-01-01" max="9999-12-31" minTage={0} disabled={laeuft} kontext="Deine eigenen Angaben"
              setzen={wert => setDropoffOn(wert)} />
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">
              Uhrzeit
              <input
                type="time"
                value={dropoffAt}
                disabled={laeuft}
                onChange={(ereignis) => setDropoffAt(ereignis.target.value)}
                className={ORGANISIEREN_EINGABE_KLASSE}
              />
            </label>
          </div>
        </OrganisierenFeldgruppe>

        <OrganisierenFeldgruppe titel="Fahrzeug">
          <div className={ARBEITSFELD_SPALTEN_KLASSE}>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">
              Fahrzeugklasse, falls bekannt
              <select
                value={vehicleClass}
                disabled={laeuft}
                onChange={(ereignis) => setVehicleClass(ereignis.target.value as VehicleClass | '')}
                className={ORGANISIEREN_EINGABE_KLASSE}
              >
                <option value="">Unbekannt</option>
                {VEHICLE_CLASSES.map((wert) => (
                  <option key={wert} value={wert}>
                    {VEHICLE_CLASS_BEZEICHNUNG[wert]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">
              Getriebe, falls bekannt
              <select
                value={transmission}
                disabled={laeuft}
                onChange={(ereignis) => setTransmission(ereignis.target.value as Transmission | '')}
                className={ORGANISIEREN_EINGABE_KLASSE}
              >
                <option value="">Unbekannt</option>
                {TRANSMISSIONS.map((wert) => (
                  <option key={wert} value={wert}>
                    {TRANSMISSION_BEZEICHNUNG[wert]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </OrganisierenFeldgruppe>

        <OrganisierenFeldgruppe titel="Angaben">
          <div className="grid min-w-0 gap-3">
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">
              Vermieter, falls bekannt
              <input
                value={rentalSupplier}
                disabled={laeuft}
                onChange={(ereignis) => setRentalSupplier(ereignis.target.value)}
                maxLength={120}
                className={ORGANISIEREN_EINGABE_KLASSE}
              />
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-foreground">
              Notiz
              <textarea
                value={note}
                disabled={laeuft}
                onChange={(ereignis) => setNote(ereignis.target.value)}
                maxLength={500}
                rows={2}
                className={ORGANISIEREN_TEXTAREA_KLASSE}
              />
            </label>
          </div>
        </OrganisierenFeldgruppe>

        <button
          ref={(node) => { rememberRentalSubmit(memory, node) }}
          type="submit"
          disabled={laeuft}
          className={`${ORGANISIEREN_PRIMAR_KLASSE} justify-self-start lg:col-span-2`}
        >
          {laeuft ? 'Wird gespeichert …' : 'Mietwagen speichern'}
        </button>
      </form>

      {laeuft ? <p role="status" className="mt-4 text-body text-foreground">Der Mietwagen wird gespeichert.</p> : null}
      {meldung ? (
        <p role="alert" className="mt-4 text-body text-destructive">
          {meldung}
        </p>
      ) : null}
      {hinweis ? (
        <p role="status" className="mt-4 rounded-control bg-muted px-4 py-3 text-body text-foreground">
          {hinweis}
        </p>
      ) : null}
    </details>
  )
}
