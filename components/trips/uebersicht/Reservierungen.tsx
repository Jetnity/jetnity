'use client'

import { useMemo, useState } from 'react'
import { ArrowRightLeft, BedDouble, CarFront, Plane, Ticket } from 'lucide-react'

import { organisierenBestand } from '@/lib/trips/organisieren/bestand'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import type { Trip, TripItem } from '@/types/trips'
import Klappbereich from './Klappbereich'

const ARTEN = [
  { key: 'fluege', titel: 'Flüge', Symbol: Plane },
  { key: 'unterkunft', titel: 'Unterkunft', Symbol: BedDouble },
  { key: 'aktivitaeten', titel: 'Aktivitäten', Symbol: Ticket },
  { key: 'mietwagen', titel: 'Mietwagen', Symbol: CarFront },
  { key: 'verbindungen', titel: 'Verbindungen', Symbol: ArrowRightLeft },
] as const satisfies readonly { key: Suchkategorie; titel: string; Symbol: typeof Plane }[]

const SICHTBAR = 6

/**
 * «Reservierungen»: die fünf Wege nach «Organisieren» und darunter, was schon in der Reise steht.
 * Der Stand kommt aus derselben Ableitung wie im Reiseplan; «gebucht» heisst nur «von dir markiert».
 */
export default function Reservierungen({ reise, ohneTag, onKategorie, onItem }: {
  reise: Trip
  ohneTag: readonly TripItem[]
  onKategorie: (kategorie: Suchkategorie) => void
  onItem?: (itemId: string) => void
}) {
  const [alle, setAlle] = useState(false)
  const eintraege = useMemo(
    () => ARTEN.flatMap((art) => organisierenBestand(reise, ohneTag, art.key).map((eintrag) => ({ ...eintrag, Symbol: art.Symbol }))),
    [reise, ohneTag],
  )
  return (
    <Klappbereich bereich="reservierungen" titel="Reservierungen" zusatz={eintraege.length || null}>
      <ul className="reise-arten flex min-w-0 flex-wrap gap-2" aria-label="In «Organisieren» suchen">
        {ARTEN.map(({ key, titel, Symbol }) => (
          <li key={key} className="flex min-w-0">
            <button type="button" data-reservierung-art={key} onClick={() => onKategorie(key)}
              className="flex min-h-[4.75rem] w-full min-w-0 flex-col items-center justify-center gap-2 rounded-card bg-card px-2 py-3 text-center text-meta font-semibold text-foreground hover:bg-muted">
              <Symbol className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="min-w-0 max-w-full [overflow-wrap:anywhere]">{titel}</span>
            </button>
          </li>
        ))}
      </ul>
      {eintraege.length === 0 ? (
        <p className="mt-3 text-body text-muted-foreground" data-reservierungen-leer="">Noch nichts eingetragen. Was du findest oder selbst einträgst, steht danach hier.</p>
      ) : (
        <>
          <ul className="reise-karten mt-2 grid min-w-0 gap-2" aria-label="In deiner Reise">
            {(alle ? eintraege : eintraege.slice(0, SICHTBAR)).map(({ id, titel, wann, standText, Symbol }) => {
              const inhalt = (
                <>
                  <span className="reise-kachel flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-muted text-foreground"><Symbol className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></span>
                  <span className="min-w-0">
                    <strong className="block text-body font-semibold text-foreground [overflow-wrap:anywhere]">{titel}</strong>
                    <span className="block text-meta text-muted-foreground [overflow-wrap:anywhere]">{[wann, standText].filter(Boolean).join(' · ')}</span>
                  </span>
                </>
              )
              const klasse = 'flex h-full w-full min-w-0 items-center gap-3.5 rounded-card bg-card p-3 text-left'
              return (
                <li key={id} className="min-w-0">
                  {onItem ? <button type="button" onClick={() => onItem(id)} className={`${klasse} hover:bg-muted`}>{inhalt}</button> : <div className={klasse}>{inhalt}</div>}
                </li>
              )
            })}
          </ul>
          {eintraege.length > SICHTBAR ? (
            <button type="button" aria-expanded={alle} onClick={() => setAlle((wert) => !wert)} className="reise-mehr">
              {alle ? 'Weniger anzeigen' : `Alle ${eintraege.length} anzeigen`}
            </button>
          ) : null}
        </>
      )}
    </Klappbereich>
  )
}
