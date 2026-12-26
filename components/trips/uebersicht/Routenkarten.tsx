'use client'

import { ArrowRight, BedDouble } from 'lucide-react'

import Reisefoto from '@/components/trips/organisieren/Reisefoto'
import { StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import { landName } from '@/lib/country/darstellung'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { naechteHalboffen } from '@/lib/trips/naechte-abdeckung'
import { ortKurz } from '@/lib/trips/reisetitel'
import { cn } from '@/lib/utils'
import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'

type Halt = { schluessel: string; etappe: TripStage; tage: readonly TripDay[] }

/** Aufenthalte in der Reihenfolge der Reise; ein zweiter Besuch ist ein eigener Halt. Ziele ohne Tage folgen danach. */
function halteAus(reise: Trip): Halt[] {
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const chronologie = chronologischeLaeufe(reise)
  const besucht: Halt[] = chronologie.gueltig
    ? chronologie.laeufe.flatMap((lauf) => {
      const etappe = lauf.lesart === 'ziel' ? etappen.find((kandidat) => kandidat.id === lauf.stageId) : undefined
      return etappe ? [{ schluessel: lauf.schluessel, etappe, tage: lauf.tage }] : []
    })
    : []
  const mitTagen = new Set(besucht.map((halt) => halt.etappe.id))
  return [...besucht, ...etappen.filter((etappe) => !mitTagen.has(etappe.id)).map((etappe) => ({ schluessel: etappe.id, etappe, tage: [] }))]
}

function aufenthaltText(halt: Halt): string {
  const { etappe, tage } = halt
  const zeitraum = etappenZeitraumAnzeigen(tage[0]?.dayDate ?? etappe.arrivalDate, etappe.departureDate ?? tage.at(-1)?.dayDate)
  if (!zeitraum) return tage.length > 0 ? `${tage.length} ${tage.length === 1 ? 'Tag' : 'Tage'}` : 'Dauer noch offen'
  const naechte = etappe.arrivalDate && etappe.departureDate ? naechteHalboffen(etappe.arrivalDate, etappe.departureDate).length : 0
  return naechte > 0 ? `${zeitraum} · ${naechte} ${naechte === 1 ? 'Nacht' : 'Nächte'}` : zeitraum
}

/** Ohne Lücke in der letzten Reihe: feste Spalten bis vier und bei sechs Halten, sonst eine Reihe zum Wischen. */
function rasterKlasse(anzahl: number): string {
  if (anzahl === 1) return 'grid'
  if (anzahl === 2) return 'grid gap-3 sm:grid-cols-2 sm:gap-4'
  if (anzahl === 3) return 'grid gap-3 sm:grid-cols-3 sm:gap-4'
  if (anzahl === 4) return 'grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4'
  if (anzahl === 6) return 'grid gap-3 sm:grid-cols-3 sm:gap-4'
  return 'grid gap-3 sm:flex sm:snap-x sm:snap-mandatory sm:gap-4 sm:overflow-x-auto sm:overscroll-x-contain sm:pb-2 sm:[&>li]:w-64 sm:[&>li]:shrink-0 sm:[&>li]:snap-start'
}

/**
 * «Deine Route»: wo du wann bist. Nur, was feststeht. Offene Strecken und Nächte
 * stehen unter «Als Nächstes» und werden hier nicht wiederholt.
 */
export default function Routenkarten({ reise, ungeplantePunkte, onRoute }: {
  reise: Trip
  ungeplantePunkte?: readonly TripItem[]
  onRoute: (tagId?: string) => void
}) {
  const halte = halteAus(reise)
  const ungeplant = ungeplantePunkte ?? reise.ohneTag
  const start = reise.origin ? ortKurz(reise.origin, reise.originPlaceId) : null
  const tage = reise.days.length
  const umfang = [
    halte.length > 0 ? `${halte.length} ${halte.length === 1 ? 'Ziel' : 'Ziele'}` : null,
    tage > 0 ? `${tage} ${tage === 1 ? 'Reisetag' : 'Reisetage'}` : null,
    start ? `ab ${start}` : null,
  ].filter(Boolean).join(' · ')

  return (
    <section aria-labelledby="deine-route-titel" data-routenkarten="" className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 id="deine-route-titel" className="text-title text-foreground">Deine Route</h2>
          {umfang ? <p className="mt-1 text-body text-muted-foreground">{umfang}</p> : null}
        </div>
        <button type="button" onClick={() => onRoute()} className="-mx-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-foreground hover:bg-muted">
          Zum Reiseplan <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {halte.length === 0 ? (
        <p className="mt-4 rounded-card border border-dashed border-input p-6 text-body text-muted-foreground">Noch kein Ziel. Im Reiseplan fügst du deinen ersten Stopp hinzu.</p>
      ) : (
        <ol className={cn('mt-4 min-w-0', rasterKlasse(halte.length))} tabIndex={halte.length > 6 || halte.length === 5 ? 0 : undefined}>
          {halte.map((halt, index) => (
            <Haltkarte key={halt.schluessel} halt={halt} nummer={index + 1} einzeln={halte.length === 1} ungeplant={ungeplant} onOeffnen={() => onRoute(halt.tage[0]?.id)} />
          ))}
        </ol>
      )}
    </section>
  )
}

function Haltkarte({ halt, nummer, einzeln, ungeplant, onOeffnen }: {
  halt: Halt
  nummer: number
  einzeln: boolean
  ungeplant: readonly TripItem[]
  onOeffnen: () => void
}) {
  const { etappe, tage } = halt
  const name = gespeicherteEtappeAnzeigen(etappe)
  const land = etappe.countryCode ? landName(etappe.countryCode, 'de') : ''
  const punkte = [...tage.flatMap((tag) => tag.items), ...ungeplant.filter((punkt) => punkt.stageId === etappe.id)]
  const unterkunft = punkte.find((punkt) => punkt.kind === 'stay')
  const eintraege = punkte.filter((punkt) => punkt.kind !== 'stay').length
  return (
    <li className="relative min-w-0" data-motiv={String((nummer - 1) % 4)} data-route-run={halt.schluessel}>
      <button
        type="button"
        onClick={onOeffnen}
        className={cn(
          'group flex h-full w-full min-w-0 overflow-hidden rounded-card border border-input bg-card text-left hover:border-foreground',
          einzeln ? 'flex-col sm:flex-row' : 'flex-row sm:flex-col',
        )}
      >
        <span className={cn(
          'relative block shrink-0 overflow-hidden bg-muted [&_img]:absolute [&_img]:inset-0 [&_img]:h-full [&_img]:w-full [&_img]:object-cover',
          einzeln ? 'aspect-[16/9] w-full sm:aspect-auto sm:min-h-52 sm:w-1/2' : 'w-28 sm:aspect-[16/10] sm:w-full',
        )}>
          <Reisefoto ziel={etappe} breite={560} hoehe={350} />
          <span aria-hidden="true" className="absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-card text-xs font-bold text-foreground shadow-card">{nummer}</span>
        </span>
        <span className={cn('flex min-w-0 flex-1 flex-col justify-center gap-0.5 p-4', einzeln ? 'sm:p-7' : 'sm:justify-start')}>
          <strong className="text-subtitle text-foreground [overflow-wrap:anywhere]">{name}</strong>
          {land && land !== name ? <span className="text-meta text-muted-foreground">{land}</span> : null}
          <span className="text-meta text-muted-foreground [overflow-wrap:anywhere]">{aufenthaltText(halt)}</span>
          {unterkunft ? (
            <span className="mt-1.5 flex min-w-0 items-start gap-1.5 text-meta font-medium text-foreground">
              <BedDouble className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{unterkunft.title}</span>
            </span>
          ) : null}
          {eintraege > 0 ? <span className={cn('text-meta text-muted-foreground', !unterkunft && 'mt-1.5')}>{eintraege} {eintraege === 1 ? 'Eintrag im Plan' : 'Einträge im Plan'}</span> : null}
        </span>
      </button>
      <StadtbildNachweis ziel={etappe} />
    </li>
  )
}
