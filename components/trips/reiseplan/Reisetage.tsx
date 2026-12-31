'use client'

import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'

import { kalendertagNummer, tagKurz } from '@/lib/trips/datum-anzeige'
import { tagesfarbeStil } from '@/lib/trips/tagesfarbe'
import type { Trip } from '@/types/trips'
import { tagAnsage } from './Tagesleiste'

/** Tag und Monat, damit ein Tag auch ohne Farbe und über einen Monatswechsel eindeutig ist. */
function tagUndMonat(datum: string): string {
  const [, monat, tag] = datum.split('-').map(Number)
  return `${tag}.${monat}.`
}

/**
 * Die Tagesnavigation der Reise (DESIGN_SYSTEM.md 6.34). In der Seitenleiste untereinander,
 * sonst als Leiste zum Wischen unter der Kopfzeile. Es ist immer nur eine von beiden sichtbar.
 */
export default function Reisetage({ reise, gewaehlt, onTag, form, vorne }: {
  reise: Trip
  gewaehlt: string | null
  onTag: (id: string, tastatur: boolean) => void
  form: 'schiene' | 'leiste'
  /** Einstiege vor dem ersten Tag, etwa «Übersicht». */
  vorne?: ReactNode
}) {
  const feld = useRef<HTMLDivElement>(null)
  const tage = useMemo(() => [...reise.days].sort((a, b) => a.dayIndex - b.dayIndex), [reise])

  // Der gewählte Tag bleibt sichtbar. Bewegt wird nur die Leiste, nie die Seite.
  useLayoutEffect(() => {
    const leiste = feld.current
    const knopf = leiste?.querySelector<HTMLElement>('[aria-current]')
    if (!leiste || !knopf) return
    const rahmen = leiste.getBoundingClientRect()
    const rand = knopf.getBoundingClientRect()
    if (form === 'leiste') leiste.scrollLeft += rand.left + rand.width / 2 - rahmen.left - rahmen.width / 2
    else if (rand.top < rahmen.top || rand.bottom > rahmen.bottom) leiste.scrollTop += rand.top + rand.height / 2 - rahmen.top - rahmen.height / 2
  }, [gewaehlt, form, tage.length, vorne])

  if (tage.length === 0 && !vorne) return null
  return (
    <div ref={feld} className={`reise-tage reise-tage-${form}`} data-reise-tage={form} role="group" aria-label="Reisetage">
      {vorne}
      {tage.map((tag) => {
        const datiert = kalendertagNummer(tag.dayDate) !== null
        return (
          <button
            type="button"
            key={tag.id}
            data-reise-tag={tag.id}
            className="reise-tag"
            style={tagesfarbeStil(tag.dayIndex)}
            aria-current={tag.id === gewaehlt ? 'date' : undefined}
            aria-label={tagAnsage(tag, undefined)}
            onClick={(ereignis) => onTag(tag.id, ereignis.detail === 0)}
          >
            <span className="reise-tag-wochentag">{datiert ? tagKurz(tag.dayDate)?.slice(0, 2) : 'Tag'}</span>
            <span className="reise-tag-datum">{datiert ? tagUndMonat(tag.dayDate!) : tag.dayIndex}</span>
          </button>
        )
      })}
    </div>
  )
}
