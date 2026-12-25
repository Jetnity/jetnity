'use client'

import { ChevronDown, ChevronUp, Pencil, X } from 'lucide-react'

import {
  routeKannVerschieben,
  type RouteVorkommen,
} from '@/lib/places/route-einstieg'
import { cn } from '@/lib/utils'

type RouteZielListeProps = {
  vorkommen: RouteVorkommen[]
  ersetzenKey?: string | null
  onEntfernen: (key: string) => void
  onErsetzen: (key: string) => void
  onVerschieben: (key: string, richtung: 'hoch' | 'runter') => void
  className?: string
}

export default function RouteZielListe({
  vorkommen,
  ersetzenKey = null,
  onEntfernen,
  onErsetzen,
  onVerschieben,
  className,
}: RouteZielListeProps) {
  if (vorkommen.length === 0) return null

  return (
    <ol className={cn('grid gap-2', className)} aria-label="Gewählte Reiseziele">
      {vorkommen.map((eintrag, index) => {
        const name = eintrag.ort?.name || eintrag.text.trim() || `Ziel ${index + 1}`
        const stelle = index + 1
        const wirdErsetzt = ersetzenKey === eintrag.key
        return (
          <li
            key={eintrag.key}
            className={cn(
              'flex min-w-0 flex-wrap items-center gap-2 rounded-control border px-3 py-2',
              wirdErsetzt
                ? 'border-input bg-muted'
                : 'border-border bg-card',
            )}
          >
            <span className="min-w-0 flex-1 break-words text-sm font-semibold text-foreground">
              <span className="sr-only">Ziel {stelle}: </span>
              {name}
              {eintrag.ort?.description && (
                <span className="block font-normal leading-5 text-muted-foreground">{eintrag.ort.description}</span>
              )}
              {wirdErsetzt ? (
                <span className="ml-2 font-normal text-muted-foreground">wird ersetzt</span>
              ) : null}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => onVerschieben(eintrag.key, 'hoch')}
                disabled={!routeKannVerschieben(vorkommen, eintrag.key, 'hoch')}
                aria-label={`${name}, Ziel ${stelle}, nach oben`}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-input bg-card text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onVerschieben(eintrag.key, 'runter')}
                disabled={!routeKannVerschieben(vorkommen, eintrag.key, 'runter')}
                aria-label={`${name}, Ziel ${stelle}, nach unten`}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-input bg-card text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onErsetzen(eintrag.key)}
                aria-label={`${name}, Ziel ${stelle}, ersetzen`}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-full border border-input bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Ersetzen
              </button>
              <button
                type="button"
                onClick={() => onEntfernen(eintrag.key)}
                aria-label={`${name}, Ziel ${stelle}, entfernen`}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-full border border-input bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Entfernen
              </button>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
