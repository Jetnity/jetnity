'use client'

import { createContext, useContext, useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

export type ReiseBereich = 'erledigen' | 'reservierungen' | 'entdecken' | 'budget' | 'notizen' | 'reiseplan' | 'einreise'

/** Offen oder zu, je Bereich. Der Arbeitsbereich hält den Stand, damit ein Ansichtswechsel nichts zuklappt. */
export const BereicheKontext = createContext<{
  offen: Partial<Record<ReiseBereich, boolean>>
  setzen: (bereich: ReiseBereich, offen: boolean) => void
} | null>(null)

/**
 * Ein aufklappbarer Bereich der Reise (DESIGN_SYSTEM.md 6.34). Zugeklappter Inhalt bleibt
 * eingehängt: Angefangenes geht nicht verloren, und Tab überspringt ihn.
 */
export default function Klappbereich({ bereich, titel, zusatz, children, ...rest }: {
  bereich: ReiseBereich
  titel: string
  /** Kurzer Stand rechts neben der Überschrift, etwa die Anzahl. */
  zusatz?: ReactNode
  children: ReactNode
} & Record<`data-${string}`, string | undefined>) {
  const id = useId()
  const geteilt = useContext(BereicheKontext)
  const [eigen, setEigen] = useState(true)
  const offen = geteilt ? geteilt.offen[bereich] ?? true : eigen
  return (
    <section {...rest} aria-labelledby={`${id}-titel`} data-reise-bereich={bereich} className="reise-bereich min-w-0">
      <div className="reise-bereich-kopf flex min-w-0 flex-wrap items-center gap-x-4">
        <h2 id={`${id}-titel`} className="min-w-0 flex-[1_1_12rem] text-title text-foreground">
          <button
            type="button"
            aria-expanded={offen}
            aria-controls={`${id}-inhalt`}
            onClick={() => geteilt ? geteilt.setzen(bereich, !offen) : setEigen(!offen)}
            className="reise-bereich-knopf -ml-1 flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-control px-1 text-left"
          >
            <ChevronDown className={`h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none ${offen ? '' : '-rotate-90'}`} aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{titel}</span>
          </button>
        </h2>
        {zusatz ? <p className="min-w-0 text-body [overflow-wrap:anywhere] font-semibold text-foreground">{zusatz}</p> : null}
      </div>
      <div id={`${id}-inhalt`} hidden={!offen} className="mt-3 min-w-0">{children}</div>
    </section>
  )
}
