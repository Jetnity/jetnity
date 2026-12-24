'use client'

import { useState, type ReactNode } from 'react'
import Suchkalender from './auswahl/Suchkalender'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import { mobilitySucheVomClient } from '@/lib/mobility/client-anfrage'
import type { MobilitySucheAntwort } from '@/lib/mobility/client-sicht'
import { timetableAnfrageSchema } from '@/lib/providers/twelve-go/timetable/schema'
import { TimetableDetails } from '@/components/trips/TwelveGoTimetable'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import type { Trip } from '@/types/trips'
import type { ReiseAbschnitt } from '@/lib/providers/omio/reise'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { Feld, SucheKnopf, useSuchanfrage } from './Suchfelder'
import Suchleiste from './suchleiste/Suchleiste'
import { ReisendePopover } from './suchleiste/Suchpopover'

export default function Verbindungen({ reise, etappen, start, abschnittFehlt }: {
  reise: Trip
  etappen: ReactNode
  start?: ReiseAbschnitt
  abschnittFehlt?: boolean
}) {
  const stationen = [
    ...(reise.origin
      ? [
          {
            id: 'reise:ursprung',
            name: reise.origin,
            anzeige: reise.origin,
            placeId: reise.originPlaceId,
            countryCode: null,
            datum: reise.startDate,
          },
        ]
      : []),
    ...reise.stages.map((s) => ({
      id: 'reise:' + s.id,
      name: s.name,
      anzeige: gespeicherteEtappeAnzeigen(s),
      placeId: s.placeId,
      countryCode: s.countryCode,
      datum: s.arrivalDate,
    })),
  ]
  const erster = abschnittFehlt ? '' : start?.von.id ?? (stationen[0]?.id ?? '')
  const zweiter = stationen[stationen.findIndex((s) => s.id === erster) + 1]
  const [vonId, setVon] = useState(erster),
    [nachId, setNach] = useState(abschnittFehlt ? '' : start?.nach.id ?? zweiter?.id ?? '')
  const [datum, setDatum] = useState(abschnittFehlt ? '' : start?.datum ?? zweiter?.datum ?? ''),
    [gaeste, setGaeste] = useState(Math.min(9, Math.max(1, reise.travellers)))
  const von = stationen.find((s) => s.id === vonId),
    nach = stationen.find((s) => s.id === nachId)
  const suche = useSuchanfrage<MobilitySucheAntwort>()
  const [gesucht, setGesucht] = useState(false)
  const [gaesteOffen, setGaesteOffen] = useState(false)
  const timetable = timetableAnfrageSchema.safeParse({
    country: von?.countryCode === nach?.countryCode ? von?.countryCode : null,
    from: von?.name,
    to: nach?.name,
    fromPlaceId: von?.placeId,
    toPlaceId: nach?.placeId,
  })
  const optionen = stationen.map((s) => (
    <option key={s.id} value={s.id}>
      {s.anzeige}
    </option>
  ))
  return (
    <>
      <form
        className="org-form"
        onChange={() => {
          suche.reset()
          setGesucht(false)
        }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!von || !nach || von.id === nach.id || Boolean(von.placeId && von.placeId === nach.placeId))
            return suche.setFehler('Wähle zwei verschiedene Orte deiner Reise.')
          setGesucht(true)
          void suche.suchen((signal) =>
            mobilitySucheVomClient(
              {
                originName: von.name,
                destinationName: nach.name,
                originPlaceId: von.placeId,
                destinationPlaceId: nach.placeId,
                date: datum || null,
                mode: null,
                travellers: gaeste,
                currency: reise.currency,
              },
              signal,
            ),
          )
        }}
      >
        <div className="org-formtop">
          <h2>Verbindung suchen</h2>
        </div>
        <Suchleiste anzahlOrte={2} orte={<>
          <Feld label="Von">
            <select
              required
              value={vonId}
              onChange={(e) => {
                setVon(e.target.value)
                const next = stationen[stationen.findIndex((s) => s.id === e.target.value) + 1]
                if (next) {
                  setNach(next.id)
                  setDatum(next.datum ?? '')
                }
              }}
            >
              <option value="">Start wählen</option>
              {optionen}
            </select>
          </Feld>
          <Feld label="Nach">
            <select
              required
              value={nachId}
              onChange={(e) => {
                setNach(e.target.value)
                setDatum(stationen.find((s) => s.id === e.target.value)?.datum ?? '')
              }}
            >
              <option value="">Ziel wählen</option>
              {optionen}
            </select>
          </Feld>
          </>}>
          <Suchkalender start={datum} ende="" startLabel="Reisedatum" endeLabel="" einzeln optional
            min={heutigesDatum()} max="9999-12-31" minTage={0} kontext="Deine Verbindung"
            setzen={wert => { setDatum(wert); suche.reset(); setGesucht(false) }} />
          <ReisendePopover wert={gaeste} offen={gaesteOffen} setOffen={setGaesteOffen}
            setzen={wert => { setGaeste(wert); suche.reset(); setGesucht(false) }} />
          <SucheKnopf busy={suche.busy} />
        </Suchleiste>
        {abschnittFehlt && !vonId && <p role="status">Dieser Reiseabschnitt hat sich geändert. Wähle Start und Ziel erneut.</p>}
        {start?.ausTagesplan && start.datum === datum && start.von.id === vonId && start.nach.id === nachId &&
          <p>Datum aus deinem Tagesplan vorgeschlagen.</p>}
        {suche.fehler && <p role="alert">{suche.fehler}</p>}
      </form>
      {gesucht && von && nach ? (
        <section className="org-results">
          <h2>
            {von.name} → {nach.name}
          </h2>
          {suche.daten && (
            <>
              <p role="status">{suche.daten.message}</p>
              {suche.daten.options.map((o) => (
                <article className="org-item" key={o.id}>
                  <h3>{o.title}</h3>
                  <p>
                    {[
                      o.originName + ' → ' + o.destinationName,
                      o.startsAt,
                      o.preis != null && o.preisWaehrung ? betragLesbar(o.preis, o.preisWaehrung) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </article>
              ))}
            </>
          )}
          {timetable.success && (
            <>
              <h3>Allgemeiner 12Go-Fahrplan</h3>
              <p>
                Die Fahrplanangaben gelten für die Strecke. Datum, Plätze und verbindlichen Preis prüfst du
                beim Anbieter.
              </p>
              <TimetableDetails key={von.id + ':' + nach.id} request={timetable.data} />
            </>
          )}
        </section>
      ) : (
        etappen
      )}
    </>
  )
}
