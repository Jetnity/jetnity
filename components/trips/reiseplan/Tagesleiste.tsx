'use client'

import { useLayoutEffect, useRef } from 'react'

import { datumKurz, kalendertagNummer, tagKurz } from '@/lib/trips/datum-anzeige'
import { eintraegeText } from '@/lib/trips/reiseplan'
import { tagStreifenZiel } from '@/lib/trips/trip-plan-premium-experience-4'
import { cn } from '@/lib/utils'
import type { TripDay } from '@/types/trips'

const KNOPF = 'relative flex min-h-[3.75rem] shrink-0 snap-start flex-col items-center justify-center rounded-control border px-3 text-center'
const GEWAEHLT = 'border-transparent bg-primary text-primary-foreground'
const RUHIG = 'border-border bg-card text-foreground hover:border-input'

/**
 * Eine Zeile für den ganzen Aufenthalt: «Überblick» und danach jeder Tag wie in einem
 * Kalender. Der Punkt unter dem Datum heisst, dass an diesem Tag schon etwas steht.
 */
export default function Tagesleiste({ tage, gewaehlt, onTag, onUeberblick }: {
  tage: readonly TripDay[]
  /** `null` zeigt den Überblick des Aufenthalts. */
  gewaehlt: string | null
  onTag: (id: string) => void
  onUeberblick?: () => void
}) {
  const leiste = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const feld = leiste.current
    const knopf = feld?.querySelector<HTMLElement>('[aria-current="date"], [aria-pressed="true"]')
    if (!feld || !knopf) return
    const rahmen = feld.getBoundingClientRect(), rand = knopf.getBoundingClientRect()
    const ziel = tagStreifenZiel({
      scrollLeft: feld.scrollLeft, clientWidth: feld.clientWidth, scrollWidth: feld.scrollWidth,
      buttonOffset: feld.scrollLeft + rand.left - rahmen.left, buttonWidth: rand.width,
    })
    if (ziel !== null) feld.scrollTo({ left: ziel, behavior: 'instant' })
  }, [gewaehlt, tage.length])

  return (
    <div ref={leiste} className="et-days -mx-1 flex min-w-0 snap-x gap-2 overflow-x-auto overscroll-x-contain px-1 py-1.5" data-plan-tag-streifen role="group" aria-label="Reisetage">
      {onUeberblick ? (
        <button type="button" data-plan-ueberblick aria-pressed={gewaehlt === null} onClick={onUeberblick} className={cn(KNOPF, 'px-4 text-sm font-semibold', gewaehlt === null ? GEWAEHLT : RUHIG)}>
          Überblick
        </button>
      ) : null}
      {tage.map((tag) => {
        const aktiv = gewaehlt === tag.id
        const datiert = kalendertagNummer(tag.dayDate) !== null
        return (
          <button
            type="button"
            key={tag.id}
            data-timeline-tag={tag.id}
            aria-current={aktiv ? 'date' : undefined}
            aria-label={[`Tag ${tag.dayIndex}`, tagKurz(tag.dayDate), tag.items.length > 0 ? eintraegeText(tag.items.length) : null].filter(Boolean).join(', ')}
            onClick={() => onTag(tag.id)}
            className={cn(KNOPF, 'min-w-[3.5rem]', aktiv ? GEWAEHLT : RUHIG)}
          >
            {datiert ? (
              <>
                <span className={cn('text-meta', !aktiv && 'text-muted-foreground')}>{tagKurz(tag.dayDate)?.slice(0, 2)}</span>
                <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{datumKurz(tag.dayDate)}</span>
              </>
            ) : <span className="whitespace-nowrap text-sm font-semibold">Tag {tag.dayIndex}</span>}
            <span aria-hidden="true" className={cn('mt-0.5 h-1 w-1 rounded-full', tag.items.length > 0 ? 'bg-current' : 'bg-transparent')} />
          </button>
        )
      })}
    </div>
  )
}
