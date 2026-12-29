'use client'

import type { ReactNode } from 'react'
import { ArrowRightLeft, BedDouble, BusFront, CalendarRange, Car, Check, ChevronRight, House, Plane, Plus, Route as RouteSymbol, Ship, TrainFront } from 'lucide-react'

import { StadtbildMiniatur, StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import { landName } from '@/lib/country/darstellung'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { leistungsstand } from '@/lib/trips/angebot-buchung-anzeige'
import { etappenZeitraumAnzeigen, tagKurz } from '@/lib/trips/datum-anzeige'
import { aufenthaltText, eintraegeText, streckenTitel, type PlanStrecke } from '@/lib/trips/reiseplan'
import { ortKurz } from '@/lib/trips/reisetitel'
import { lokalePlanzeit } from '@/lib/trips/trip-timeline-core-1'
import type { RouteZeile } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import { cn } from '@/lib/utils'
import type { Trip, TripItem, TripStage } from '@/types/trips'
import { HAUPTKNOPF, NEBENKNOPF } from './knoepfe'

const VERKEHR = { rail: TrainFront, bus: BusFront, ferry: Ship, transfer: ArrowRightLeft, car: Car }

/** Nur ein eingetragenes Verkehrsmittel bekommt ein eigenes Symbol. */
export function StreckenSymbol({ eintrag, className }: { eintrag: TripItem | null; className?: string }) {
  const Symbol = eintrag?.kind === 'flight' ? Plane : VERKEHR[eintrag?.mobilityMode as keyof typeof VERKEHR] ?? RouteSymbol
  return <Symbol className={className} aria-hidden="true" />
}

/** Datum, Zeiten und Stand einer Strecke in einer Zeile. */
function streckenZeile({ stand, eintrag, belegt, datum, von, nach }: PlanStrecke): string {
  const eigenerTitel = eintrag && !belegt && eintrag.title.trim() !== `${von} → ${nach}` ? eintrag.title : null
  const zeiten = [lokalePlanzeit(eintrag?.startsAt), lokalePlanzeit(eintrag?.endsAt)].filter(Boolean).join(' – ')
  const lage = stand === 'offen' ? 'Noch offen' : stand === 'unklar' ? 'Noch nicht zugeordnet'
    : eintrag && leistungsstand(eintrag) === 'vom_nutzer_markiert' ? 'Als gebucht markiert' : 'Noch nicht gebucht'
  return [tagKurz(datum), zeiten, eigenerTitel, lage].filter(Boolean).join(' · ')
}

/**
 * Die Route: Start, Strecke, Aufenthalt, Strecke, Aufenthalt, Rückkehr. Jede Zeile öffnet
 * genau das, was sie nennt.
 */
export default function Route({ reise, route, strecken, onHalt, onStrecke, onEdge, onEintrag, schnellwahlOffen = false, schnellwahl, onZiel, onVerteilen, children }: {
  reise: Trip
  route: readonly RouteZeile[]
  strecken: readonly PlanStrecke[]
  /** Öffnet einen Aufenthalt, bei wiederholten Besuchen am richtigen Tag. */
  onHalt: (stageId: string, tagId?: string) => void
  /** An- und Rückreise: öffnet den Eintrag oder trägt einen neuen ein. */
  onStrecke: (strecke: PlanStrecke) => void
  onEdge?: (kanteId: string, tagId: string) => void
  onEintrag?: (ausloeser: HTMLElement) => void
  schnellwahlOffen?: boolean
  schnellwahl?: ReactNode
  onZiel?: () => void
  onVerteilen?: () => void
  children?: ReactNode
}) {
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const hin = strecken.find((strecke) => strecke.art === 'outbound')
  const rueck = strecken.find((strecke) => strecke.art === 'return')
  const start = reise.origin ? ortKurz(reise.origin, reise.originPlaceId) : null
  const ohneTage = etappen.filter((etappe) => !route.some((zeile) => zeile.art === 'lauf' && zeile.stageId === etappe.id))
  const besuche = (stageId: string) => route.filter((zeile) => zeile.art === 'lauf' && zeile.stageId === stageId).length
  const umfang = [
    etappen.length > 0 ? `${etappen.length} ${etappen.length === 1 ? 'Ziel' : 'Ziele'}` : null,
    reise.days.length > 0 ? `${reise.days.length} ${reise.days.length === 1 ? 'Reisetag' : 'Reisetage'}` : null,
  ].filter(Boolean).join(' · ')

  const haltZeile = (schluessel: string, etappe: TripStage, tagIds: readonly string[]) => {
    const tage = reise.days.filter((tag) => tagIds.includes(tag.id))
    const name = gespeicherteEtappeAnzeigen(etappe)
    const land = etappe.countryCode ? landName(etappe.countryCode, 'de') : ''
    const punkte = [...tage.flatMap((tag) => tag.items), ...reise.ohneTag.filter((punkt) => punkt.stageId === etappe.id)]
    const unterkunft = punkte.find((punkt) => punkt.kind === 'stay')
    const weitere = punkte.filter((punkt) => punkt.kind !== 'stay').length
    // Dieselbe Nummer wie der Punkt auf der Karte, auch wenn ein Ort zweimal vorkommt.
    const nummer = etappen.indexOf(etappe)
    return (
      <Zeile key={schluessel} marke={<span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{nummer + 1}</span>}>
        <div className="et-stage-zeile" data-et-stage-zeile data-motiv={String(nummer % 4)}>
          <button
            type="button"
            data-u1c-route-lauf
            data-u1c-lauf={etappe.id}
            data-u1c-tage={tagIds.join(' ')}
            data-u1c-tag-ids={JSON.stringify(tagIds)}
            onClick={() => onHalt(etappe.id, tagIds[0])}
            className="et-stage group flex w-full min-w-0 overflow-hidden rounded-card border border-input bg-card text-left hover:border-foreground"
          >
            <StadtbildMiniatur className="et-thumb" ziel={etappe} />
            <span className="flex min-w-0 flex-1 items-center gap-3 p-4">
              <span className="grid min-w-0 flex-1 gap-0.5">
                <strong data-plan-lauf-name className="text-subtitle text-foreground [overflow-wrap:anywhere]">{name}</strong>
                {land && land !== name ? <span className="text-meta text-muted-foreground">{land}</span> : null}
                <span className="text-meta text-muted-foreground [overflow-wrap:anywhere]">{aufenthaltText(etappe, tage, besuche(etappe.id) > 1)}</span>
                {unterkunft ? (
                  <span className="mt-1 flex min-w-0 items-start gap-1.5 text-meta font-medium text-foreground">
                    <BedDouble className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{unterkunft.title}</span>
                  </span>
                ) : null}
                {weitere > 0 ? <span className={cn('text-meta text-muted-foreground', !unterkunft && 'mt-1')}>{unterkunft ? `und ${eintraegeText(weitere)}` : eintraegeText(weitere)}</span> : null}
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </span>
          </button>
          <StadtbildNachweis ziel={etappe} ecke="miniatur" richtung="unten" />
        </div>
      </Zeile>
    )
  }

  return (
    <>
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h2 className="text-title text-foreground">Deine Route</h2>
          {umfang ? <p className="mt-1 text-body text-muted-foreground">{umfang}</p> : null}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {onZiel ? <button type="button" className={etappen.length > 0 ? NEBENKNOPF : HAUPTKNOPF} onClick={onZiel}>Ziel hinzufügen</button> : null}
          {onEintrag && reise.days.length > 0 ? <button type="button" data-plan-hinzufuegen aria-expanded={schnellwahlOffen} aria-controls={schnellwahlOffen ? 'rp02-p3-schnellwahl' : undefined} className={HAUPTKNOPF} onClick={(ereignis) => onEintrag(ereignis.currentTarget)}><Plus className="h-4 w-4" aria-hidden="true" />Eintrag hinzufügen</button> : null}
        </div>
      </header>

      {schnellwahl}

      {route.length === 0 && etappen.length === 0 ? (
        <p className="mt-6 rounded-card border border-dashed border-input p-6 text-body text-muted-foreground">Noch kein Ziel. Füge deinen ersten Stopp hinzu.</p>
      ) : (
        <ol className="mt-6 min-w-0" data-u1c-route>
          {start && hin ? (
            <Zeile marke={<Punkt><House className="h-4 w-4" aria-hidden="true" /></Punkt>}>
              <p className="py-1.5 text-body text-muted-foreground"><strong className="font-semibold text-foreground">{start}</strong> · Start</p>
            </Zeile>
          ) : null}
          {hin ? <StreckenZeile strecke={hin} onOeffnen={() => onStrecke(hin)} /> : null}
          {route.map((zeile) => {
            if (zeile.art === 'kante') {
              const strecke = strecken.find((kandidat) => kandidat.kante.id === zeile.kanteId)
              if (!strecke) return null
              return (
                <StreckenZeile
                  key={zeile.occurrenceKey}
                  strecke={strecke}
                  mehrdeutig={zeile.mehrdeutig}
                  onOeffnen={zeile.waehlbar && onEdge ? () => onEdge(zeile.kanteId, zeile.rueckTagId) : undefined}
                  titel={`${streckenTitel({ ...strecke, belegt: strecke.belegt && !zeile.mehrdeutig })} · ${zeile.titel}`}
                  attribute={{ 'data-u1c-kante': zeile.occurrenceKey, 'data-u1c-kante-id': zeile.kanteId, 'data-u1c-rueck-tag': zeile.rueckTagId, 'data-u1c-kante-gesperrt': zeile.mehrdeutig ? 'mehrdeutig' : !zeile.waehlbar ? 'nein' : undefined }}
                />
              )
            }
            const etappe = etappen.find((kandidat) => kandidat.id === zeile.stageId)
            if (etappe) return haltZeile(zeile.schluessel, etappe, zeile.tagIds)
            const tage = reise.days.filter((tag) => zeile.tagIds.includes(tag.id))
            const laufName = zeile.lesart === 'reise-ohne-ziel' ? 'Unterwegs' : zeile.name
            const verteilen = zeile.lesart === 'zuordnung-offen' && ohneTage.length > 0 ? onVerteilen : undefined
            return (
              <Zeile key={zeile.schluessel} marke={<Punkt><CalendarRange className="h-4 w-4" aria-hidden="true" /></Punkt>}>
                <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 rounded-card border border-dashed border-input bg-card p-2">
                  <button
                    type="button"
                    data-u1c-route-lauf
                    data-u1c-lauf={zeile.tagIds[0]}
                    data-u1c-tage={zeile.tagIds.join(' ')}
                    data-u1c-tag-ids={JSON.stringify(zeile.tagIds)}
                    onClick={() => onHalt('', zeile.tagIds[0])}
                    className="flex min-h-11 min-w-0 flex-1 basis-40 items-center gap-3 rounded-control px-2 py-1.5 text-left hover:bg-muted"
                  >
                    <span className="min-w-0 flex-1">
                      <strong data-plan-lauf-name className="block text-body font-semibold text-foreground">{laufName}</strong>
                      <span className="block text-meta text-muted-foreground">{etappenZeitraumAnzeigen(tage[0]?.dayDate, tage.at(-1)?.dayDate) ?? 'Datum noch offen'}</span>
                    </span>
                    {verteilen ? null : <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
                  </button>
                  {verteilen ? <button type="button" onClick={verteilen} className={NEBENKNOPF}>Tage verteilen</button> : null}
                </div>
              </Zeile>
            )
          })}
          {ohneTage.map((etappe) => haltZeile(etappe.id, etappe, []))}
          {rueck ? <StreckenZeile strecke={rueck} onOeffnen={() => onStrecke(rueck)} /> : null}
          {start && rueck ? (
            <Zeile marke={<Punkt><House className="h-4 w-4" aria-hidden="true" /></Punkt>}>
              <p className="py-1.5 text-body text-muted-foreground"><strong className="font-semibold text-foreground">{start}</strong> · Zuhause</p>
            </Zeile>
          ) : null}
        </ol>
      )}
      {children}
    </>
  )
}

function Punkt({ children }: { children: ReactNode }) {
  return <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-foreground">{children}</span>
}

function Zeile({ marke, children }: { marke: ReactNode; children: ReactNode }) {
  return (
    <li className="et-zeile">
      <span className="et-marke">{marke}</span>
      <div className="min-w-0">{children}</div>
    </li>
  )
}

function StreckenZeile({ strecke, mehrdeutig = false, onOeffnen, attribute, titel }: {
  strecke: PlanStrecke
  mehrdeutig?: boolean
  onOeffnen?: () => void
  attribute?: Record<`data-${string}`, string | undefined>
  titel?: string
}) {
  const gebucht = !mehrdeutig && strecke.eintrag && leistungsstand(strecke.eintrag) === 'vom_nutzer_markiert'
  const belegt = strecke.belegt && !mehrdeutig
  return (
    <Zeile marke={<Punkt><StreckenSymbol eintrag={belegt ? strecke.eintrag : null} className="h-4 w-4" /></Punkt>}>
      <button
        type="button"
        {...attribute}
        data-plan-strecke={strecke.stand}
        disabled={!onOeffnen}
        onClick={onOeffnen}
        className="et-leg -mx-2 flex min-h-11 w-[calc(100%+1rem)] min-w-0 items-center gap-3 rounded-control px-2 py-2 text-left hover:bg-muted disabled:hover:bg-transparent"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-body font-medium text-foreground [overflow-wrap:anywhere]">{titel ?? streckenTitel({ ...strecke, belegt })}</span>
          <span className="block text-meta text-muted-foreground [overflow-wrap:anywhere]">{mehrdeutig ? 'Diese Strecke kommt mehrfach vor' : streckenZeile(strecke)}</span>
        </span>
        {gebucht ? <Check className="h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.5} aria-hidden="true" /> : null}
        {onOeffnen ? <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
      </button>
    </Zeile>
  )
}
