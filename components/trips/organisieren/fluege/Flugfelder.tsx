'use client'

import FlughafenSuche from '@/components/airports/FlughafenSuche'
import { DestinationChipBar, SegmentedControl } from '../../TripControls'
import type { Flugstrecke } from '@/lib/trips/organisieren/offen'
import type { Flugfelder as Felder } from './useFlugfelder'

const FLUGARTEN = [
  { id: 'beide', label: 'Hin & Zurück' },
  { id: 'hin', label: 'Hinflug' },
  { id: 'rueck', label: 'Rückflug' },
]

export function Streckenwahl({ strecken, gewaehlt, waehlen }: { strecken: readonly Flugstrecke[]; gewaehlt: string; waehlen: (id: string) => void }) {
  const weiter = strecken.filter(s => !FLUGARTEN.some(art => art.id === s.id))
  return (
    <div className="mb-3 grid min-w-0 gap-2" data-flugstrecken="">
      <SegmentedControl label="Flugart" value={gewaehlt} options={FLUGARTEN} onChange={waehlen} />
      {weiter.length > 0 && <DestinationChipBar label="Weiterflüge" value={gewaehlt} onChange={waehlen}
        options={weiter.map(s => ({ id: s.id, label: s.text }))} />}
    </div>
  )
}

export function Flugorte({ felder }: { felder: Felder }) {
  return <>
    {felder.felder.map((feld, index) => (
      <div key={feld.id} className="flug-ort min-w-0">
        <div className="org-field">
          <label htmlFor={feld.id}>{feld.label}</label>
          <FlughafenSuche inputId={feld.id} value={feld.wert} onChange={feld.setzen} placeholder="Stadt oder Flughafen"
            kompakt inputClassName="org-air-input" describedBy={feld.hinweis ? `${feld.id}-hinweis` : undefined} />
        </div>
        {feld.optionen.length > 0 && (
          <div role="group" aria-label={`Flughäfen für ${feld.label}`} className="flex flex-wrap gap-x-3">
            {feld.optionen.map(option => (
              <button key={option.iata} type="button" aria-pressed={feld.wert?.iata === option.iata}
                className="min-h-11 text-meta font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground aria-pressed:text-foreground"
                onClick={() => feld.setzen(option)}>{option.name}</button>
            ))}
          </div>
        )}
        {index === 1 && felder.andererRueckort !== null && (
          <label className="org-check">
            <input type="checkbox" checked={felder.andererRueckort} onChange={e => felder.andererRueckortSetzen(e.target.checked)} />
            Rückflug ab einem anderen Ort
          </label>
        )}
      </div>
    ))}
  </>
}

/** Woher ein vorgeschlagener Flughafen stammt. Verschwindet, sobald jemand selbst wählt. */
export function Flughafenhinweise({ felder }: { felder: Felder }) {
  const hinweise = felder.felder.filter((feld) => feld.hinweis)
  if (hinweise.length === 0) return null
  return (
    <ul aria-live="polite" className="mt-4 grid gap-1 text-meta text-muted-foreground">
      {hinweise.map((feld) => (
        <li key={feld.id} id={`${feld.id}-hinweis`}><span className="font-semibold text-foreground">{feld.label}:</span> {feld.hinweis}</li>
      ))}
    </ul>
  )
}
