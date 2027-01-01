'use client'

import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'

import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { kalendertagNummer } from '@/lib/trips/datum-anzeige'
import { reisehinweisText, type QuerMitternachtHinweis } from '@/lib/trips/n12-chronology-1/laeufe'
import { eintraegeText } from '@/lib/trips/reiseplan'
import { tagesfarbeStil } from '@/lib/trips/tagesfarbe'
import type { gespeicherteKosten } from '@/lib/trips/trip-plan-integrated/day'
import type { TagesTimelineGruppe } from '@/lib/trips/trip-timeline-core-1'
import type { PlanTagNavigator } from '@/lib/trips/trip-plan-premium-experience-4'
import type { TripDay } from '@/types/trips'
import { HAUPTKNOPF, TEXTKNOPF } from './knoepfe'

const langesDatum = new Intl.DateTimeFormat('de-CH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const PFEIL = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-input bg-card text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40'

/** Fahrten vom Vortag, die an diesem Tag ankommen. */
export function Ankuenfte({ ankuenfte, onItem }: { ankuenfte: readonly QuerMitternachtHinweis[]; onItem?: (id: string) => void }) {
  if (ankuenfte.length === 0) return null
  return (
    <ul data-plan-reisehinweise className="mt-5 grid gap-2">
      {ankuenfte.map((hinweis) => (
        <li key={hinweis.itemId} data-plan-reisehinweis={hinweis.rolle} data-plan-reisehinweis-punkt={hinweis.itemId} className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 rounded-control bg-muted px-4 py-2 text-meta text-foreground">
          <span className="min-w-0 py-1 [overflow-wrap:anywhere]">{reisehinweisText(hinweis)}</span>
          {onItem ? <button type="button" onClick={() => onItem(hinweis.itemId)} className={TEXTKNOPF}>Ansehen</button> : null}
        </li>
      ))}
    </ul>
  )
}

/** Die Einträge eines Tages in zeitlicher Folge, danach jene ohne feste Zeit. */
export function Tageseintraege({ gruppen, eintrag }: { gruppen: readonly TagesTimelineGruppe[]; eintrag: (gruppe: TagesTimelineGruppe['punkte'][number]) => ReactNode }) {
  return (
    <div data-plan-tages-timeline className="mt-5 min-w-0">
      {gruppen.map((gruppe) => (
        <section key={gruppe.id} aria-label={gruppe.id === 'flexibel' ? 'Ohne feste Zeit' : gruppe.titel} data-plan-gruppe={gruppe.id} className="min-w-0">
          {gruppe.id === 'flexibel' && gruppen.length > 1 ? <h4 className="mb-1 mt-4 text-sm font-semibold text-foreground">Ohne feste Zeit</h4> : null}
          <ol data-plan-timeline className="et-achse" data-ohne-zeit={gruppe.id === 'flexibel' || undefined}>
            {gruppe.punkte.map(eintrag)}
          </ol>
        </section>
      ))}
    </div>
  )
}

/** Ein Reisetag als Zeitachse. Was keine Uhrzeit hat, steht darunter unter «Ohne feste Zeit». */
export default function Tagesansicht({ tag, navigator, gruppen, ankuenfte, kosten, gesperrt, schnellwahlOffen = false, schnellwahl, onTag, onHinzufuegen, onItem, onEntdecken, wetter, eintrag, zusatz }: {
  tag: TripDay
  navigator: PlanTagNavigator | null
  gruppen: readonly TagesTimelineGruppe[]
  /** Fahrten vom Vortag, die an diesem Tag ankommen. Sie stehen am Tag der Abfahrt im Plan. */
  ankuenfte: readonly QuerMitternachtHinweis[]
  kosten: Pick<ReturnType<typeof gespeicherteKosten>, 'totals'>
  gesperrt: boolean
  schnellwahlOffen?: boolean
  schnellwahl?: ReactNode
  onTag: (id: string) => void
  onHinzufuegen: (ausloeser: HTMLElement) => void
  onItem?: (id: string) => void
  onEntdecken?: () => void
  wetter?: ReactNode
  eintrag: (gruppe: TagesTimelineGruppe['punkte'][number]) => ReactNode
  zusatz?: ReactNode
}) {
  const titel = kalendertagNummer(tag.dayDate) !== null ? langesDatum.format(new Date(`${tag.dayDate}T12:00:00Z`)) : tag.title ?? `Tag ${tag.dayIndex}`
  const umfang = [
    navigator?.text,
    tag.items.length > 0 ? eintraegeText(tag.items.length) : null,
    kosten.totals.length > 0 ? `${kosten.totals.map((summe) => betragLesbar(summe.amount, summe.currency)).join(' + ')} eingetragen` : null,
  ].filter(Boolean).join(' · ')

  return (
    <div id="plan-tag-kontext" data-plan-tag-kontext className="et-tag" style={tagesfarbeStil(tag.dayIndex)}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-4">
        <div className="flex min-w-0 flex-1 basis-72 items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 data-plan-tag-datum className="et-tag-titel text-title text-foreground [overflow-wrap:anywhere]">{titel}</h3>
            {umfang ? <p data-plan-tag-zaehler className="mt-0.5 text-meta text-muted-foreground [overflow-wrap:anywhere]">{umfang}</p> : null}
          </div>
          {navigator && navigator.gesamt > 1 ? (
            <div data-plan-navigator="schritt" className="flex shrink-0 gap-1.5">
              <button type="button" data-plan-tag-vorher aria-label="Vorheriger Tag" disabled={!navigator.vorherId || gesperrt} onClick={() => navigator.vorherId && onTag(navigator.vorherId)} className={PFEIL}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
              <button type="button" data-plan-tag-naechster aria-label="Nächster Tag" disabled={!navigator.naechsterId || gesperrt} onClick={() => navigator.naechsterId && onTag(navigator.naechsterId)} className={PFEIL}><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
            </div>
          ) : null}
        </div>
        <button type="button" data-plan-hinzufuegen disabled={gesperrt} aria-expanded={schnellwahlOffen} aria-controls={schnellwahlOffen ? 'rp02-p3-schnellwahl' : undefined} onClick={(ereignis) => onHinzufuegen(ereignis.currentTarget)} className={`${HAUPTKNOPF} w-full sm:w-auto`}>
          <Plus className="h-4 w-4" aria-hidden="true" />Eintrag hinzufügen
        </button>
      </div>

      {schnellwahl}

      {wetter}

      <Ankuenfte ankuenfte={ankuenfte} onItem={onItem} />

      {tag.items.length === 0 ? (
        <div data-plan-leer className="mt-5 rounded-card border border-dashed border-input p-5 sm:p-6">
          <p className="text-body text-muted-foreground">An diesem Tag ist noch nichts geplant.</p>
          {onEntdecken ? <button type="button" onClick={onEntdecken} className={TEXTKNOPF}>Aktivitäten entdecken</button> : null}
        </div>
      ) : (
        <Tageseintraege gruppen={gruppen} eintrag={eintrag} />
      )}
      {zusatz}
    </div>
  )
}
