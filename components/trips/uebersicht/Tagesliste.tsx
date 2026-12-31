'use client'

import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'

import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { tagText } from '@/lib/trips/reiseplan'
import { tagesfarbeStil } from '@/lib/trips/tagesfarbe'
import type { Trip } from '@/types/trips'

const SICHTBAR = 7

/** Jeder Reisetag in einer Zeile: Datum, Ort und was schon geplant ist. Tippen öffnet ihn im Reiseplan. */
export default function Tagesliste({ reise, onTag }: { reise: Trip; onTag: (tagId: string) => void }) {
  const [alle, setAlle] = useState(false)
  const tage = useMemo(() => [...reise.days].sort((a, b) => a.dayIndex - b.dayIndex), [reise])
  if (tage.length === 0) return null
  // Ein Knopf für ein oder zwei weitere Tage lohnt sich nicht.
  const kuerzen = tage.length > SICHTBAR + 3
  return (
    <div className="mt-4 min-w-0">
      <ol className="grid min-w-0 gap-2" aria-label="Reisetage" data-uebersicht-tage="">
        {(alle || !kuerzen ? tage : tage.slice(0, SICHTBAR)).map((tag) => {
          const etappe = reise.stages.find((stage) => stage.id === tag.stageId)
          const titel = tag.items.slice(0, 2).map((punkt) => punkt.title)
          const rest = tag.items.length - titel.length
          return (
            <li key={tag.id} className="min-w-0">
              <button type="button" onClick={() => onTag(tag.id)} style={tagesfarbeStil(tag.dayIndex)}
                className="reise-tageszeile flex w-full min-w-0 items-center gap-3.5 rounded-card bg-card p-3 text-left hover:bg-muted">
                <span className="reise-tagesstrich" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <strong className="block text-body font-semibold text-foreground">{tagText(tag)}{etappe ? <span className="font-normal text-muted-foreground [overflow-wrap:anywhere]"> · {gespeicherteEtappeAnzeigen(etappe)}</span> : null}</strong>
                  <span className="block text-meta text-muted-foreground [overflow-wrap:anywhere]">
                    {tag.items.length === 0 ? 'Noch frei' : `${titel.join(' · ')}${rest > 0 ? ` · ${rest} ${rest === 1 ? 'weiterer' : 'weitere'}` : ''}`}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ol>
      {kuerzen ? (
        <button type="button" aria-expanded={alle} onClick={() => setAlle((wert) => !wert)} className="reise-mehr">
          {alle ? 'Weniger anzeigen' : `Alle ${tage.length} Tage anzeigen`}
        </button>
      ) : null}
    </div>
  )
}
