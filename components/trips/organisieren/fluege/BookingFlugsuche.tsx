'use client'

import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { FlugKabine } from '@/lib/flights/domain'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import { bookingFlugSuche, BOOKING_FLUG_PARTNERLINK } from '@/lib/trips/organisieren/booking-flug'
import type { Flugstrecke } from '@/lib/trips/organisieren/offen'
import { datumVerschieben } from '@/lib/trips/suchkalender'
import type { Trip } from '@/types/trips'
import Suchkalender from '../auswahl/Suchkalender'
import Suchleiste from '../suchleiste/Suchleiste'
import Fluggaeste from './Fluggaeste'
import { AndererRueckort, Flughafenhinweise, Flugorte } from './Flugfelder'
import { useFlugfelder, type Flughafenwahl } from './useFlugfelder'

export type BookingAngaben = { erwachsene: number; kabine: FlugKabine; direkt: boolean }

/** Flugsuche ohne eigenen Anbieterrahmen: Die Angaben gehen an Booking.com und öffnen sich dort. */
export default function BookingFlugsuche({ reise, strecke, wahl, angaben, setAngaben }: {
  reise: Trip
  strecke: Flugstrecke
  wahl: Flughafenwahl
  angaben: BookingAngaben
  setAngaben: (angaben: BookingAngaben) => void
}) {
  const [fehler, setFehler] = useState('')
  const zuruecksetzen = () => setFehler('')
  const felder = useFlugfelder(strecke, wahl, zuruecksetzen)
  const suche = bookingFlugSuche({
    art: felder.art,
    von: felder.von?.iata,
    nach: felder.nach?.iata,
    rueckflugAb: felder.rueckflugAb?.iata,
    hin: felder.hin,
    rueck: felder.rueck,
    gaeste: angaben.erwachsene,
    kabine: angaben.kabine,
    direkt: angaben.direkt,
    waehrung: reise.currency,
  })
  return (
    <form
      className="org-form"
      action={BOOKING_FLUG_PARTNERLINK}
      method="get"
      target="_blank"
      rel="sponsored noopener noreferrer"
      onChange={zuruecksetzen}
      onSubmit={(event) => {
        if ('fehler' in suche) {
          event.preventDefault()
          setFehler(suche.fehler)
        }
      }}
    >
      <input type="hidden" name="sid" value="jetnity-flug" />
      {'ziel' in suche && <input type="hidden" name="url" value={suche.ziel} />}
      <Suchleiste
        zweizeilig
        anzahlOrte={felder.art === 'gabel' ? 3 : 2}
        tausch={{ label: 'Abflug und Ziel tauschen', onClick: felder.tauschen }}
        orte={<Flugorte felder={felder} />}
      >
        <Suchkalender start={felder.hin} ende={felder.rueck} startLabel={felder.art === 'einfach' ? 'Flugdatum' : 'Hinflug'} endeLabel="Rückflug"
          min={heutigesDatum()} max={datumVerschieben(heutigesDatum(), 330)} minTage={0} einzeln={felder.art === 'einfach'}
          setzen={felder.termineSetzen} />
        <Fluggaeste nurErwachsene wert={{ erwachsene: angaben.erwachsene, kinder: 0, babys: 0 }}
          setzen={(v) => { setAngaben({ ...angaben, erwachsene: v.erwachsene }); zuruecksetzen() }}
          kabine={angaben.kabine} setKabine={(kabine) => { setAngaben({ ...angaben, kabine }); zuruecksetzen() }} kabinen={[
            { wert: 'economy', text: 'Economy' }, { wert: 'premium_economy', text: 'Premium Economy' },
            { wert: 'business', text: 'Business' }, { wert: 'first', text: 'First Class' },
          ]} />
        <button className="org-go" type="submit" aria-label="Auf Booking.com suchen, neuer Tab">
          Auf Booking.com suchen <ArrowUpRight aria-hidden="true" />
        </button>
      </Suchleiste>
      <div className="org-sub">
        <AndererRueckort felder={felder} />
        <label className="org-check">
          <input type="checkbox" checked={angaben.direkt} onChange={(e) => setAngaben({ ...angaben, direkt: e.target.checked })} /> Nur Direktflüge
        </label>
      </div>
      <Flughafenhinweise felder={felder} />
      {fehler && <p role="alert">{fehler}</p>}
    </form>
  )
}
