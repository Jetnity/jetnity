'use client'

import { useContext, useLayoutEffect, useMemo, useRef } from 'react'

import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { datumKurz, kalendertagNummer, tagKurz } from '@/lib/trips/datum-anzeige'
import { eintraegeText } from '@/lib/trips/reiseplan'
import { tagesvorschauLesen, type TagesvorschauTag } from '@/lib/trips/rp02-tagesnavigation-1/modell'
import { RP02_TAGESNAVIGATION_ZUSTAND } from '@/lib/trips/rp02-tagesnavigation-1/zustand'
import { tagStreifenZiel } from '@/lib/trips/trip-plan-premium-experience-4'
import { cn } from '@/lib/utils'
import type { Trip, TripDay } from '@/types/trips'
import { ReiseRahmenKontext } from './ReiseRahmen'

const KNOPF = 'relative flex min-h-[3.75rem] shrink-0 snap-start flex-col items-center justify-center rounded-control border px-3 text-center'
const WAHL = 'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold'
const GEWAEHLT = 'border-transparent bg-primary text-primary-foreground'
const RUHIG = 'border-border bg-card text-foreground hover:border-input'

function stoppTitel(punkt: { title: string; kind: keyof typeof ART_BEZEICHNUNG }) {
  return punkt.title.trim() || ART_BEZEICHNUNG[punkt.kind]
}

function restText(rest: number) {
  return rest === 1 ? '1 weiterer' : `${rest} weitere`
}

/** Tag, Datum und Vorschau als ein Satz. Dieselbe Ansage in jeder Tagesnavigation. */
export function tagAnsage(tag: TripDay, vorschau: TagesvorschauTag | undefined): string {
  const anzahl = vorschau?.anzahl ?? tag.items.length
  const stopps = vorschau?.vorschau ?? []
  const rest = Math.max(0, anzahl - Math.min(3, stopps.length))
  return [
    `Tag ${tag.dayIndex}`,
    tagKurz(tag.dayDate),
    (vorschau ? vorschau.leer : tag.items.length === 0) ? 'Noch frei' : eintraegeText(anzahl),
    ...stopps.map((eintrag) => stoppTitel(eintrag.punkt)),
    rest > 0 ? restText(rest) : null,
  ].filter(Boolean).join(', ')
}

/**
 * Tagesnavigation im Plan. Im Arbeitsbereich steht sie schon im Rahmen (`Reisetage`), dann bleibt
 * hier nur die Wahl zwischen dem Aufenthalt und seinem Tag.
 */
export default function Tagesleiste(props: Parameters<typeof Tageszeile>[0]) {
  const rahmen = useContext(ReiseRahmenKontext)
  return rahmen ? <Aufenthaltswahl {...props} rahmen={rahmen} /> : <Tageszeile {...props} />
}

function Aufenthaltswahl({ tage, gewaehlt, onTag, onUeberblick, rahmen }: Parameters<typeof Tageszeile>[0] & { rahmen: { tagId: string | null; tagWahl: (waehlen: ((id: string) => void) | null) => void } }) {
  const { tagWahl, tagId } = rahmen
  // Ein Tipp auf den Tag im Rahmen schliesst auch den Überblick, den nur der Plan kennt.
  useLayoutEffect(() => {
    tagWahl(onTag)
    return () => tagWahl(null)
  })
  const tag = tage.find((eintrag) => eintrag.id === (gewaehlt ?? tagId))
  if (!onUeberblick || !tag) return null
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Aufenthalt oder Tag" data-plan-aufenthaltswahl>
      <button type="button" data-plan-ueberblick aria-pressed={gewaehlt === null} onClick={onUeberblick} className={cn(WAHL, gewaehlt === null ? GEWAEHLT : RUHIG)}>Überblick</button>
      <button type="button" data-plan-tageswahl aria-pressed={gewaehlt !== null} onClick={() => onTag(tag.id)} className={cn(WAHL, gewaehlt !== null ? GEWAEHLT : RUHIG)}>{tagKurz(tag.dayDate) ?? `Tag ${tag.dayIndex}`}</button>
    </div>
  )
}

/**
 * Eine Zeile für die übergebenen Reisetage: im Aufenthalt «Überblick» und die Tage
 * dieses Laufs, auf der Route die ganze Reise. Die Vorschau liest nur das
 * vorbereitete Tagesmodell. Tippen öffnet denselben kanonischen Tag wie bisher.
 */
function Tageszeile({ reise, tage, gewaehlt, onTag, onUeberblick }: {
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
        const stopps = vorschau?.vorschau ?? []
        const sichtbarBreit = Math.min(3, stopps.length)
        const sichtbarSchmal = Math.min(1, stopps.length)
        const restBreit = Math.max(0, anzahl - sichtbarBreit)
        const restSchmal = Math.max(0, anzahl - sichtbarSchmal)
        return (
          <button
            type="button"
            key={tag.id}
            data-timeline-tag={tag.id}
            data-plan-tag-leer={leer ? 'ja' : undefined}
            data-plan-tag-anzahl={anzahl}
            data-plan-tag-rest={restBreit > 0 ? restBreit : undefined}
            data-plan-tag-rest-schmal={restSchmal > 0 ? restSchmal : undefined}
            aria-current={aktiv ? 'date' : undefined}
            aria-label={tagAnsage(tag, vorschau)}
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
                {stopps.map((eintrag, index) => (
                  <span key={eintrag.punkt.id} className={index > 0 ? 'et-day-vorschau-zeile et-day-vorschau-extra' : 'et-day-vorschau-zeile'} data-plan-tag-stopp={eintrag.punkt.id}>
                    {stoppTitel(eintrag.punkt)}
                  </span>
                ))}
                {restBreit > 0 ? <span className="et-day-rest et-day-rest-breit" data-plan-tag-weitere>{restText(restBreit)}</span> : null}
                {restSchmal > 0 ? <span className="et-day-rest et-day-rest-schmal" data-plan-tag-weitere-schmal>{restText(restSchmal)}</span> : null}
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
