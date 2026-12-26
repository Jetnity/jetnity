'use client'

import * as React from 'react'

import Suchkalender from '@/components/trips/organisieren/auswahl/Suchkalender'
import { FeldFehler } from '@/components/ui/feld'

export type TageszuordnungZiel = {
  key: string
  position: number
  label: string
}

export type TageszuordnungAnspruch = {
  occurrenceKey: string
  startDate: string
  endDate: string
}

type TripStageDayAllocationProps = {
  ziele: readonly TageszuordnungZiel[]
  startDate: string
  endDate: string
  aktiv: boolean
  ansprueche: readonly TageszuordnungAnspruch[]
  zugeordnet: number
  ohneZiel: number
  reisetage: number
  fehler?: string
  hinweis?: string
  disabled?: boolean
  onAktiv: (aktiv: boolean) => void
  onAnspruch: (key: string, teil: { startDate?: string; endDate?: string }) => void
  onZuruecksetzen: () => void
}

function anspruchVon(
  ansprueche: readonly TageszuordnungAnspruch[],
  key: string,
): TageszuordnungAnspruch {
  return (
    ansprueche.find((eintrag) => eintrag.occurrenceKey === key) ?? {
      occurrenceKey: key,
      startDate: '',
      endDate: '',
    }
  )
}

/**
 * Tage je Ziel, freiwillig. Das Formular zeigt den Block erst, wenn mehrere Ziele und der
 * Zeitraum feststehen; dieselbe Verteilung geht später auch in der Reise.
 */
export default function TripStageDayAllocation({
  ziele,
  startDate,
  endDate,
  aktiv,
  ansprueche,
  zugeordnet,
  ohneZiel,
  reisetage,
  fehler,
  hinweis,
  disabled,
  onAktiv,
  onAnspruch,
  onZuruecksetzen,
}: TripStageDayAllocationProps) {
  const schalter = React.useRef<HTMLInputElement>(null)

  return (
    <div role="group" aria-labelledby="planen-gruppe-tage" data-zuordnung-root="" className="grid min-w-0 gap-4 rounded-control bg-muted p-4">
      <label className="flex min-h-11 min-w-0 cursor-pointer items-start gap-3">
        <input
          ref={schalter}
          id="zuordnung-aktiv"
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          checked={aktiv}
          disabled={disabled}
          aria-describedby="zuordnung-stand"
          onChange={(ereignis) => onAktiv(ereignis.target.checked)}
        />
        <span className="min-w-0">
          <span id="planen-gruppe-tage" className="block text-sm font-medium text-foreground">Tage schon auf die Ziele verteilen</span>
          <span id="zuordnung-stand" className="mt-0.5 block text-meta text-muted-foreground" aria-live="polite">
            {aktiv
              ? ohneZiel === 0 && zugeordnet > 0
                ? 'Alle Tage haben ein Ziel.'
                : `${zugeordnet} von ${reisetage} ${reisetage === 1 ? 'Tag' : 'Tagen'} verteilt.`
              : 'Freiwillig. Das geht auch später in deiner Reise.'}
          </span>
        </span>
      </label>
      {aktiv ? (
        <>
          <ol className="grid min-w-0 gap-4">
            {ziele.map((ziel) => {
              const anspruch = anspruchVon(ansprueche, ziel.key)
              return (
                <li key={ziel.key} className="min-w-0" data-zuordnung-ziel={ziel.key}>
                  <fieldset className="min-w-0">
                    <legend className="text-sm font-semibold text-foreground">{ziel.position}. {ziel.label}</legend>
                    <div className="mt-2 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3">
                      <Suchkalender start={anspruch.startDate} ende={anspruch.endDate} startLabel="Von" endeLabel="Bis"
                        startId={`zuordnung-${ziel.key}-von`} endeId={`zuordnung-${ziel.key}-bis`} min={startDate} max={endDate} minTage={0} disabled={disabled}
                        kontext={ziel.label} titel="Tage an diesem Ziel wählen" optional
                        startFehler={Boolean(fehler)} endeFehler={Boolean(fehler)}
                        startBeschrieben={fehler ? 'zuordnung-fehler' : undefined} endeBeschrieben={fehler ? 'zuordnung-fehler' : undefined}
                        setzen={(von, bis) => onAnspruch(ziel.key, { startDate: von, endDate: bis })} />
                    </div>
                  </fieldset>
                </li>
              )
            })}
          </ol>
          <button
            type="button"
            onClick={() => {
              onZuruecksetzen()
              schalter.current?.focus()
            }}
            disabled={disabled}
            className="inline-flex min-h-11 w-fit max-w-full items-center rounded-full text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 disabled:pointer-events-none disabled:opacity-50"
          >
            Verteilung zurücksetzen
          </button>
        </>
      ) : null}
      {hinweis ? <p className="text-sm leading-6 text-foreground" role="status">{hinweis}</p> : null}
      {fehler ? <FeldFehler id="zuordnung-fehler">{fehler}</FeldFehler> : null}
    </div>
  )
}
