'use client'

import FlughafenSuche from '@/components/airports/FlughafenSuche'
import { Wahlchip, Wahlreihe } from '@/components/ui/wahlchip'
import type { Flugstrecke } from '@/lib/trips/organisieren/offen'
import type { Flugfelder as Felder } from './useFlugfelder'

/** Welche Strecke der Reise gesucht wird. Weiterreisen stehen dabei, solange sie noch offen sind. */
export function Streckenwahl({ strecken, gewaehlt, waehlen }: { strecken: readonly Flugstrecke[]; gewaehlt: string; waehlen: (id: string) => void }) {
  return (
    <Wahlreihe label="Strecke" className="mb-3.5" umbrechen data-flugstrecken="">
      {strecken.map((strecke) => (
        <Wahlchip key={strecke.id} gewaehlt={strecke.id === gewaehlt} onClick={() => waehlen(strecke.id)}>{strecke.text}</Wahlchip>
      ))}
    </Wahlreihe>
  )
}

export function Flugorte({ felder }: { felder: Felder }) {
  return <>
    {felder.felder.map((feld) => (
      <div className="org-field" key={feld.id}>
        <label htmlFor={feld.id}>{feld.label}</label>
        <FlughafenSuche inputId={feld.id} value={feld.wert} onChange={feld.setzen} placeholder="Stadt oder Flughafen"
          inputClassName="org-air-input" describedBy={feld.hinweis ? `${feld.id}-hinweis` : undefined} />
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
  if (hinweise.length === 0) return null
  return (
    <ul aria-live="polite" className="mt-4 grid gap-1 text-meta text-muted-foreground">
      {hinweise.map((feld) => (
        <li key={feld.id} id={`${feld.id}-hinweis`}><span className="font-semibold text-foreground">{feld.label}:</span> {feld.hinweis}</li>
      ))}
    </ul>
  )
}
