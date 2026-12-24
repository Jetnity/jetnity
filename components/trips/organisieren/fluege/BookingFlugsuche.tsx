'use client'

import { useId, useState, type ReactNode } from 'react'
import FlughafenSuche from '@/components/airports/FlughafenSuche'
import { ArrowUpRight } from 'lucide-react'
import type { FlughafenAuswahl } from '@/lib/airports/auswahl'
import type { FlugKabine } from '@/lib/flights/domain'
import {
  bookingFlugSuche,
  BOOKING_FLUG_PARTNERLINK,
  type Flugart,
} from '@/lib/trips/organisieren/booking-flug'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { vorgeschlagenerFlughafen } from '@/lib/trips/organisieren/katalog'
import { useFlughafenVorschlag } from './useFlughafenVorschlag'
import FlughafenHinweise from './FlughafenHinweise'
import type { Trip } from '@/types/trips'
import Fluggaeste from './Fluggaeste'
import Suchleiste from '../suchleiste/Suchleiste'
import Suchkalender from '../auswahl/Suchkalender'
import Suchauswahl from '../auswahl/Suchauswahl'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import { datumVerschieben } from '@/lib/trips/suchkalender'

function FlughafenFeld({
  label,
  wert,
  setzen,
  hinweisId,
}: {
  label: string
  wert: FlughafenAuswahl | null
  setzen: (v: FlughafenAuswahl | null) => void
  hinweisId?: string
}) {
  const id = useId()
  return (
    <div className="org-field">
      <label htmlFor={id}>{label}</label>
      <FlughafenSuche
        inputId={id}
        value={wert}
        onChange={setzen}
        placeholder="Stadt oder Flughafen"
        inputClassName="org-air-input"
        describedBy={hinweisId}
      />
    </div>
  )
}

export default function BookingFlugsuche({ reise, etappen }: { reise: Trip; etappen: ReactNode }) {
  const erste = reise.stages[0],
    letzte = reise.stages.at(-1)
  const [von, setVon, vonHinweis] = useFlughafenVorschlag(
    vorgeschlagenerFlughafen(reise.originPlaceId, reise.origin),
    { placeId: reise.originPlaceId, name: reise.origin },
  )
  const [nach, setNach, nachHinweis] = useFlughafenVorschlag(
    vorgeschlagenerFlughafen(erste?.placeId ?? null, erste?.name ?? null, erste),
    { placeId: erste?.placeId, name: erste ? gespeicherteEtappeAnzeigen(erste) : null },
  )
  const [zurueck, setZurueck, zurueckHinweis] = useFlughafenVorschlag(
    vorgeschlagenerFlughafen(letzte?.placeId ?? null, letzte?.name ?? null, letzte),
    { placeId: letzte?.placeId, name: letzte ? gespeicherteEtappeAnzeigen(letzte) : null },
  )
  const hinweisBasis = useId()
  const [art, setArt] = useState<Flugart>(
    !reise.endDate
      ? 'einfach'
      : erste && letzte && (erste.placeId ?? erste.name) !== (letzte.placeId ?? letzte.name)
        ? 'gabel'
        : 'retour',
  )
  const [hin, setHin] = useState(reise.startDate ?? ''),
    [rueck, setRueck] = useState(reise.endDate ?? '')
  const [gaeste, setGaeste] = useState(Math.max(1, Math.min(9, reise.travellers)))
  const [kabine, setKabine] = useState<FlugKabine>('economy'),
    [direkt, setDirekt] = useState(false)
  const [fehler, setFehler] = useState('')
  const suche = bookingFlugSuche({
    art,
    von: von?.iata,
    nach: nach?.iata,
    rueckflugAb: zurueck?.iata,
    hin,
    rueck,
    gaeste,
    kabine,
    direkt,
    waehrung: reise.currency,
  })

  return (
    <>
      <form
        className="org-form"
        action={BOOKING_FLUG_PARTNERLINK}
        method="get"
        target="_blank"
        rel="sponsored noopener noreferrer"
        onChange={() => setFehler('')}
        onSubmit={(event) => {
          if ('fehler' in suche) {
            event.preventDefault()
            setFehler(suche.fehler)
          }
        }}
      >
        <input type="hidden" name="sid" value="jetnity-flug" />
        {'ziel' in suche && <input type="hidden" name="url" value={suche.ziel} />}
        <div className="org-formtop">
          <h2>Flug suchen</h2>
          <Suchauswahl label="Reiseart" wert={art} setzen={v => { setArt(v); setFehler('') }} optionen={[
            { wert: 'gabel', text: 'Gabelflug' }, { wert: 'retour', text: 'Hin- und Rückflug' }, { wert: 'einfach', text: 'Nur Hinflug' },
          ]} />
        </div>
        <Suchleiste
          zweizeilig
          anzahlOrte={art === 'gabel' ? 3 : 2}
          tausch={{ label: 'Abflug und Ziel tauschen', onClick: () => { setVon(nach); setNach(von); setFehler('') } }}
          orte={<>
            <FlughafenFeld label="Von" wert={von} hinweisId={vonHinweis ? `${hinweisBasis}-von` : undefined}
              setzen={v => { setFehler(''); setVon(v) }} />
            <FlughafenFeld label="Nach" wert={nach} hinweisId={nachHinweis ? `${hinweisBasis}-nach` : undefined}
              setzen={v => { setFehler(''); setNach(v) }} />
            {art === 'gabel' ? (
              <FlughafenFeld label="Rückflug ab" wert={zurueck} hinweisId={zurueckHinweis ? `${hinweisBasis}-zurueck` : undefined}
                setzen={v => { setFehler(''); setZurueck(v) }} />
            ) : null}
          </>}
        >
          <Suchkalender start={hin} ende={rueck} startLabel="Hinflug" endeLabel="Rückflug"
            min={heutigesDatum()} max={datumVerschieben(heutigesDatum(), 330)} minTage={0} einzeln={art === 'einfach'}
            setzen={(start, ende) => { setHin(start); setRueck(ende); setFehler('') }} />
          <Fluggaeste nurErwachsene wert={{ erwachsene: gaeste, kinder: 0, babys: 0 }}
            setzen={v => { setGaeste(v.erwachsene); setFehler('') }}
            kabine={kabine} setKabine={v => { setKabine(v); setFehler('') }} kabinen={[
              { wert: 'economy', text: 'Economy' }, { wert: 'premium_economy', text: 'Premium Economy' },
              { wert: 'business', text: 'Business' }, { wert: 'first', text: 'First Class' },
            ]} />
          <button className="org-go" type="submit">
            Auf Booking.com suchen <ArrowUpRight aria-hidden="true" />
          </button>
        </Suchleiste>
        <div className="org-sub">
          <label>
            <input type="checkbox" checked={direkt} onChange={(e) => setDirekt(e.target.checked)} /> Nur
            Direktflüge
          </label>
        </div>
        {art === 'gabel' ? (
          <p className="org-note sl-notiz">
            Gabelflug: Hinflug an einen Ort, Rückflug von einem anderen – passend für Reisen mit mehreren Zielen.
          </p>
        ) : null}
        <FlughafenHinweise hinweise={[
          { id: `${hinweisBasis}-von`, feld: 'Von', text: vonHinweis },
          { id: `${hinweisBasis}-nach`, feld: 'Nach', text: nachHinweis },
          { id: `${hinweisBasis}-zurueck`, feld: 'Rückflug ab', text: art === 'gabel' ? zurueckHinweis : null },
        ]} />
        <p className="org-note sl-notiz">
          Flüge und Preise öffnen sich bei Booking.com in einem neuen Tab. Bei einer Buchung kann Jetnity eine
          Provision erhalten.
        </p>
        {fehler && <p role="alert">{fehler}</p>}
      </form>
      {etappen}
    </>
  )
}
