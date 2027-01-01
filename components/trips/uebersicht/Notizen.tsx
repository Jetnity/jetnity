'use client'

import type { ReactNode } from 'react'
import { ChevronRight, Plus, StickyNote } from 'lucide-react'

import { tagText } from '@/lib/trips/reiseplan'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import type { Trip, TripItem } from '@/types/trips'
import Klappbereich from './Klappbereich'

/** «Notizen»: die Notizen aus dem Reiseplan. Eine Notiz gehört zu einem Reisetag; ein freies Notizfeld gibt es nicht. */
export default function Notizen({ reise, ohneTag, tagId, onEintragen, onItem, children }: {
  reise: Trip
  ohneTag: readonly TripItem[]
  /** Zuletzt geöffneter Reisetag. Dort beginnt eine neue Notiz. */
  tagId?: string
  onEintragen: (vorgabe: EintragVorgabe) => void
  onItem?: (itemId: string) => void
  /** Was zur Reise festgehalten wurde, etwa «Deine Wünsche». */
  children?: ReactNode
}) {
  const tage = [...reise.days].sort((a, b) => a.dayIndex - b.dayIndex)
  const ziel = tage.find((tag) => tag.id === tagId) ?? tage[0]
  const notizen = [
    ...tage.flatMap((tag) => tag.items.map((punkt) => ({ punkt, wann: tagText(tag) }))),
    ...ohneTag.map((punkt) => ({ punkt, wann: 'Noch ohne Tag' })),
  ].filter(({ punkt }) => punkt.kind === 'note')
  return (
    <Klappbereich bereich="notizen" titel="Notizen" zusatz={notizen.length || null}>
      {notizen.length > 0 ? (
        <ul className="mb-2 grid min-w-0 gap-2" aria-label="Notizen im Reiseplan">
          {notizen.map(({ punkt, wann }) => (
            <li key={punkt.id} className="min-w-0">
              <button type="button" disabled={!onItem} onClick={() => onItem?.(punkt.id)} className="flex w-full min-w-0 items-center gap-3.5 rounded-card bg-card p-3 text-left hover:bg-muted">
                <span className="reise-kachel flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-muted text-foreground"><StickyNote className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-body font-semibold text-foreground [overflow-wrap:anywhere]">{punkt.title}</strong>
                  {punkt.note ? <span className="line-clamp-2 text-body text-foreground [overflow-wrap:anywhere]">{punkt.note}</span> : null}
                  <span className="block text-meta text-muted-foreground">{wann}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="mb-2 text-body text-muted-foreground" data-notizen-leer="">{ziel ? 'Noch keine Notiz.' : 'Notizen gehören zu einem Reisetag. Leg zuerst deinen Reisezeitraum fest.'}</p>}
      {ziel ? (
        <button type="button" data-notiz-hinzufuegen onClick={() => onEintragen({ kind: 'note', tagId: ziel.id })} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted">
          <Plus className="h-4 w-4" aria-hidden="true" />Notiz hinzufügen<span className="sr-only"> für {tagText(ziel)}</span>
        </button>
      ) : null}
      {children}
    </Klappbereich>
  )
}
