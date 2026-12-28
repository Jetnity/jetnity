'use client'

import { useLayoutEffect, useMemo, useRef } from 'react'

import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { datumKurz, kalendertagNummer, tagKurz } from '@/lib/trips/datum-anzeige'
import { eintraegeText } from '@/lib/trips/reiseplan'
import { tagesvorschauLesen, type TagesvorschauTag } from '@/lib/trips/rp02-tagesnavigation-1/modell'
import { RP02_TAGESNAVIGATION_ZUSTAND } from '@/lib/trips/rp02-tagesnavigation-1/zustand'
import { tagStreifenZiel } from '@/lib/trips/trip-plan-premium-experience-4'
import { cn } from '@/lib/utils'
import type { Trip, TripDay } from '@/types/trips'

const KNOPF = 'relative flex min-h-[3.75rem] shrink-0 snap-start flex-col items-center justify-center rounded-control border px-3 text-center'
const GEWAEHLT = 'border-transparent bg-primary text-primary-foreground'
const RUHIG = 'border-border bg-card text-foreground hover:border-input'

function stoppTitel(punkt: { title: string; kind: keyof typeof ART_BEZEICHNUNG }) {
  return punkt.title.trim() || ART_BEZEICHNUNG[punkt.kind]
}

function restText(rest: number) {
  return rest === 1 ? 'und ein weiterer Eintrag' : `und ${rest} weitere Einträge`
}

/**
 * Eine Zeile für die übergebenen Reisetage: im Aufenthalt «Überblick» und die Tage
 * dieses Laufs, auf der Route die ganze Reise. Die Vorschau liest nur das
 * vorbereitete Tagesmodell. Tippen öffnet denselben kanonischen Tag wie bisher.
 */
export default function Tagesleiste({ reise, tage, gewaehlt, onTag, onUeberblick }: {
  reise: Trip
  tage: readonly TripDay[]
  /** `null` zeigt den Überblick des Aufenthalts oder die Route ohne gewählten Tag. */
  gewaehlt: string | null
  onTag: (id: string) => void
  onUeberblick?: () => void
}) {
  const leiste = useRef<HTMLDivElement>(null)
  const sicht = useMemo(() => tagesvorschauLesen(reise), [reise])
  const vorschauNachId = useMemo(() => {
    if (!sicht.chronologieGueltig) return null
    return new Map(sicht.tage.map((tag) => [tag.id, tag]))
  }, [sicht])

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
    <div
      ref={leiste}
      className="et-days -mx-1 flex min-w-0 snap-x gap-2 overflow-x-auto overscroll-x-contain px-1 py-1.5"
      data-plan-tag-streifen
      data-rp02-tagesnavigation={RP02_TAGESNAVIGATION_ZUSTAND}
      data-rp02-vorschau={sicht.chronologieGueltig ? 'an' : 'fallback'}
      role="group"
      aria-label="Reisetage"
    >
      {onUeberblick ? (
        <button type="button" data-plan-ueberblick aria-pressed={gewaehlt === null} onClick={onUeberblick} className={cn(KNOPF, 'px-4 text-sm font-semibold', gewaehlt === null ? GEWAEHLT : RUHIG)}>
          Überblick
        </button>
      ) : null}
      {tage.map((tag) => {
        const aktiv = gewaehlt === tag.id
        const datiert = kalendertagNummer(tag.dayDate) !== null
        const vorschau: TagesvorschauTag | undefined = vorschauNachId?.get(tag.id)
        const leer = vorschau ? vorschau.leer : tag.items.length === 0
        const anzahl = vorschau?.anzahl ?? tag.items.length
        const rest = vorschau?.restAnzahl ?? 0
        const stopps = vorschau?.vorschau ?? []
        return (
          <button
            type="button"
            key={tag.id}
            data-timeline-tag={tag.id}
            data-plan-tag-leer={leer ? 'ja' : undefined}
            data-plan-tag-anzahl={anzahl}
            data-plan-tag-rest={rest > 0 ? rest : undefined}
            aria-current={aktiv ? 'date' : undefined}
            aria-label={[
              `Tag ${tag.dayIndex}`,
              tagKurz(tag.dayDate),
              leer ? 'Noch frei' : eintraegeText(anzahl),
              ...stopps.map((eintrag) => stoppTitel(eintrag.punkt)),
              rest > 0 ? restText(rest) : null,
            ].filter(Boolean).join(', ')}
            onClick={() => onTag(tag.id)}
            className={cn(KNOPF, 'et-day-chip min-w-[3.5rem]', aktiv ? GEWAEHLT : RUHIG)}
          >
            {datiert ? (
              <>
                <span className={cn('text-meta', !aktiv && 'text-muted-foreground')}>{tagKurz(tag.dayDate)?.slice(0, 2)}</span>
                <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{datumKurz(tag.dayDate)}</span>
              </>
            ) : <span className="whitespace-nowrap text-sm font-semibold">Tag {tag.dayIndex}</span>}
            {sicht.chronologieGueltig ? (
              <span className="et-day-vorschau" aria-hidden="true">
                {leer ? <span className="et-day-leer" data-plan-tag-frei>Noch frei</span> : null}
                {stopps.map((eintrag) => (
                  <span key={eintrag.punkt.id} className="et-day-vorschau-zeile" data-plan-tag-stopp={eintrag.punkt.id}>
                    {stoppTitel(eintrag.punkt)}
                  </span>
                ))}
                {rest > 0 ? <span className="et-day-rest" data-plan-tag-weitere>{restText(rest)}</span> : null}
              </span>
            ) : (
              <span aria-hidden="true" className={cn('mt-0.5 h-1 w-1 rounded-full', tag.items.length > 0 ? 'bg-current' : 'bg-transparent')} />
            )}
          </button>
        )
      })}
    </div>
  )
}
