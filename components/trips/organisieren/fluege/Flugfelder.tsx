'use client'

import FlughafenSuche from '@/components/airports/FlughafenSuche'
import { Wahlchip, Wahlreihe } from '@/components/ui/wahlchip'
import type { Flugstrecke } from '@/lib/trips/organisieren/offen'
import type { Flugfelder as Felder } from './useFlugfelder'

const flugarten = new Map([['beide', 'Hin & Zurück'], ['hin', 'Hinflug'], ['rueck', 'Rückflug']])

/** Welche Strecke der Reise gesucht wird. Weiterreisen stehen dabei, solange sie noch offen sind. */
export function Streckenwahl({ strecken, gewaehlt, waehlen }: { strecken: readonly Flugstrecke[]; gewaehlt: string; waehlen: (id: string) => void }) {
  return (
    <Wahlreihe label="Flugart" className="mb-3.5" umbrechen data-flugstrecken="">
      {strecken.map((strecke) => (
        <Wahlchip key={strecke.id} gewaehlt={strecke.id === gewaehlt} onClick={() => waehlen(strecke.id)}
          onKeyDown={event => {
            const tasten = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
            if (!tasten.includes(event.key)) return
            event.preventDefault()
            const index = strecken.indexOf(strecke)
            const ziel = event.key === 'Home' ? 0 : event.key === 'End' ? strecken.length - 1
              : (index + (event.key === 'ArrowRight' ? 1 : -1) + strecken.length) % strecken.length
            event.currentTarget.parentElement?.querySelectorAll('button')[ziel]?.focus()
            waehlen(strecken[ziel].id)
          }}>{flugarten.get(strecke.id) ?? strecke.text}</Wahlchip>
      ))}
    </Wahlreihe>
  )
}

export function Flugorte({ felder, texte }: { felder: Felder; texte?: string[] }) {
  return <>
    {felder.felder.map((feld, index) => (
      <div className="org-field" key={feld.id}>
        <label htmlFor={feld.id}>{feld.label}</label>
        <FlughafenSuche startText={texte?.[index]} inputId={feld.id} value={feld.wert} onChange={feld.setzen} placeholder="Stadt oder Flughafen"
          kompakt inputClassName="org-air-input" describedBy={feld.hinweis ? `${feld.id}-hinweis` : undefined} />
      </div>
    ))}
  </>
}

export function AndererRueckort({ felder }: { felder: Felder }) {
  if (felder.andererRueckort === null) return null
  return (
    <label className="org-check">
      <input type="checkbox" checked={felder.andererRueckort} onChange={(e) => felder.andererRueckortSetzen(e.target.checked)} /> Rückflug ab einem anderen Ort
    </label>
  )
}

/** Woher ein vorgeschlagener Flughafen stammt. Verschwindet, sobald jemand selbst wählt. */
export function Flughafenhinweise({ felder }: { felder: Felder }) {
  const hinweise = felder.felder.filter((feld) => feld.hinweis)
  const vorschlaege = felder.felder.filter(feld => feld.optionen.length > 0)
  if (!hinweise.length && !vorschlaege.length) return null
  return (
    <ul aria-live="polite" className="mt-4 grid gap-1 text-meta text-muted-foreground">
      {vorschlaege.map(feld => (
        <li key={feld.id} role="group" aria-label={`Flughäfen für ${feld.label}`} className="flex flex-wrap gap-x-3">
            {feld.optionen.map(option => (
              <button key={option.iata} type="button" aria-pressed={feld.wert?.iata === option.iata}
                className="min-h-11 text-meta font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground aria-pressed:text-foreground"
                onClick={() => feld.setzen(option)}>{option.name}</button>
            ))}
          </li>
      ))}
      {hinweise.map((feld) => (
        <li key={feld.id} id={`${feld.id}-hinweis`}><span className="font-semibold text-foreground">{feld.label}:</span> {feld.hinweis}</li>
      ))}
    </ul>
  )
}
