'use client'

import { useId, type ComponentType, type ReactNode } from 'react'
import { BedDouble, Check, ChevronRight, PlaneLanding, PlaneTakeoff } from 'lucide-react'

import { aufenthaltTeile, type AufenthaltEintrag, type AufenthaltTeil } from '@/lib/trips/aufenthalt'
import { leistungsstand, leistungsstandText } from '@/lib/trips/angebot-buchung-anzeige'
import { tagKurz } from '@/lib/trips/datum-anzeige'
import { hotelPlanOrte } from '@/lib/trips/hotel-suchkontext'
import { lokalePlanzeit } from '@/lib/trips/trip-timeline-core-1'
import { eintragZeile, type PlanStrecke, type Ueberschneidung } from '@/lib/trips/reiseplan'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'
import EtappenTage from './EtappenTage'
import { NEBENKNOPF, TEXTKNOPF } from './knoepfe'

type Zeile = { schluessel: string; item: TripItem; text: string; hinweis?: string; flugteil?: number }

/** Ankunft oder Abfahrt mit Datum und Ortszeit, bei mehreren Flugteilen mit der Strecke dieses Teils. */
function wegText({ zeit, verbindung }: AufenthaltEintrag, wort: string): string {
  const termin = [tagKurz(zeit.datum), lokalePlanzeit(zeit.uhrzeit)].filter(Boolean).join(', ')
  return [verbindung?.replace(/^Flugteil \d+: /, ''), termin ? `${wort} ${termin}` : 'Datum noch offen'].filter(Boolean).join(' · ')
}

/**
 * Der Überblick eines Aufenthalts: wie du ankommst, wo du schläfst, was an welchem Tag
 * ansteht und wie es weitergeht.
 */
export default function Aufenthalt({ reise, etappe, tagId, tage, hin, weiter, ohneTag, aktion, schnellwahl, konflikte, onTag, onItem, onStrecke, onUnterkunft, onSuche, onVerteilen }: {
  reise: Trip
  etappe: TripStage
  tagId: string | null
  tage: readonly TripDay[]
  hin: PlanStrecke | null
  weiter: PlanStrecke | null
  /** Einträge dieses Aufenthalts ohne festen Tag. */
  ohneTag: ReactNode
  aktion?: ReactNode
  schnellwahl?: ReactNode
  konflikte: ReadonlyMap<string, readonly Ueberschneidung[]>
  onTag: (id: string) => void
  onItem?: (id: string) => void
  onStrecke: (strecke: PlanStrecke) => void
  onUnterkunft?: (vorgabe: EintragVorgabe, ausloeser: HTMLElement) => void
  onSuche?: (kategorie: 'unterkunft' | 'aktivitaeten', etappeId: string, hotelOrtKey?: string) => void
  onVerteilen?: () => void
}) {
  const { teile, offen, mehrdeutig } = aufenthaltTeile(reise, etappe.id, tagId)
  const pruefen = offen.filter((eintrag) => eintrag.widerspruch)
  const orte = onSuche ? hotelPlanOrte(reise, etappe) : []
  const ortFeld = useId()
  const wege = (eintraege: readonly AufenthaltEintrag[], strecke: PlanStrecke | null, wort: string): Zeile[] => {
    if (eintraege.length > 0) return eintraege.map((eintrag) => ({ schluessel: `${eintrag.item.id}:${eintrag.flugteil ?? ''}`, item: eintrag.item, flugteil: eintrag.flugteil, text: wegText(eintrag, wort) }))
    return strecke?.eintrag ? [{ schluessel: strecke.eintrag.id, item: strecke.eintrag, text: eintragZeile(strecke.eintrag, null) }] : []
  }
  const ersterTag = tage[0]

  return (
    <div data-aufenthalt-teile className="mt-6 grid min-w-0 gap-8">
      {mehrdeutig && tage.length > 0 ? <p role="status" className="rounded-control bg-status-achtung-soft px-4 py-3 text-body text-status-achtung">Einige Einträge sind doppelt gespeichert. Prüfe sie in den einzelnen Tagen.</p> : null}

      <div className="min-w-0 divide-y divide-border rounded-card border border-border bg-card">
        <Teil teil="ankommen" titel={hin?.art === 'outbound' ? 'Hinreise' : 'Anreise'} Symbol={PlaneLanding}
          zeilen={wege(teile.ankommen, hin, 'Ankunft')} onItem={onItem} leer={hin ? 'Noch offen' : 'Noch nichts eingetragen'}
          aktion={hin ? <button type="button" data-aufenthalt-ergaenzen="ankommen" onClick={() => onStrecke(hin)} className={NEBENKNOPF}>Eintragen</button> : null} />
        <Teil teil="bleiben" titel="Unterkunft" Symbol={BedDouble}
          zeilen={teile.bleiben.map(({ item }) => ({ schluessel: item.id, item, text: eintragZeile(item, null, false) || 'Zeitraum noch offen' }))}
          onItem={onItem} leer="Noch offen"
          aktion={onUnterkunft && ersterTag ? <button type="button" data-aufenthalt-ergaenzen="bleiben" onClick={(ereignis) => onUnterkunft({ kind: 'stay', tagId: ersterTag.id }, ereignis.currentTarget)} className={NEBENKNOPF}>Eintragen</button> : null} />
        <Teil teil="weiterreisen" titel={weiter?.art === 'return' ? 'Rückreise' : 'Weiterreise'} Symbol={PlaneTakeoff}
          zeilen={wege(teile.weiterreisen, weiter, 'Abfahrt')} onItem={onItem} leer={weiter ? 'Noch offen' : 'Noch nichts eingetragen'}
          aktion={weiter ? <button type="button" data-aufenthalt-ergaenzen="weiterreisen" onClick={() => onStrecke(weiter)} className={NEBENKNOPF}>Eintragen</button> : null} />
      </div>

      <EtappenTage days={tage} konflikte={konflikte} aktion={aktion} onDay={onTag} onVerteilen={onVerteilen} />

      {schnellwahl}

      {ohneTag}

      {pruefen.length > 0 ? (
        <section aria-label="Bitte prüfen" className="min-w-0">
          <h3 className="text-subtitle text-foreground">Bitte prüfen</h3>
          <ul className="mt-3 divide-y divide-border rounded-card border border-border bg-card">
            {pruefen.map(({ item, flugteil, hinweis }) => <EintragZeile key={`${item.id}:${flugteil ?? ''}`} zeile={{ schluessel: item.id, item, flugteil, text: hinweis ?? '' }} onItem={onItem} />)}
          </ul>
        </section>
      ) : null}

      {onSuche ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1">
          <button type="button" onClick={() => onSuche('unterkunft', etappe.id)} className={TEXTKNOPF}>Unterkünfte suchen</button>
          <button type="button" onClick={() => onSuche('aktivitaeten', etappe.id)} className={TEXTKNOPF}>Aktivitäten entdecken</button>
          {orte.length > 0 ? (
            <span className="flex min-w-0 max-w-full flex-wrap items-center gap-2 text-sm">
              <label htmlFor={ortFeld} className="font-semibold text-foreground">Unterkünfte nahe</label>
              <select id={ortFeld} value="" onChange={(ereignis) => { if (ereignis.target.value) onSuche('unterkunft', etappe.id, ereignis.target.value) }}
                className="min-h-11 min-w-0 max-w-full rounded-control border border-input bg-card px-3 text-base text-foreground">
                <option value="">Ort wählen</option>
                {orte.map((ort) => <option key={ort.key} value={ort.key}>{ort.name}</option>)}
              </select>
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function Teil({ teil, titel, Symbol, zeilen, leer, aktion, onItem }: {
  teil: AufenthaltTeil
  titel: string
  Symbol: ComponentType<{ className?: string }>
  zeilen: readonly Zeile[]
  leer: string
  aktion: ReactNode
  onItem?: (id: string) => void
}) {
  return (
    <section aria-label={titel} data-aufenthalt-teil={teil} className="min-w-0 py-2">
      <h3 className="flex items-center gap-2 px-4 pt-2 text-meta font-semibold text-muted-foreground"><Symbol className="h-4 w-4" aria-hidden="true" />{titel}</h3>
      {zeilen.length > 0
        ? <ul>{zeilen.map((zeile) => <EintragZeile key={zeile.schluessel} zeile={zeile} onItem={onItem} />)}</ul>
        : <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-1.5"><p className="text-body text-foreground">{leer}</p>{aktion}</div>}
    </section>
  )
}

function EintragZeile({ zeile: { item, text, flugteil }, onItem }: { zeile: Zeile; onItem?: (id: string) => void }) {
  const gebucht = leistungsstand(item) === 'vom_nutzer_markiert'
  return (
    <li data-aufenthalt-item={item.id} data-aufenthalt-flugteil={flugteil}>
      <button type="button" data-aufenthalt-bearbeiten={item.id} data-aufenthalt-fokus={item.id} aria-label={`${item.title} bearbeiten`} disabled={!onItem} onClick={() => onItem?.(item.id)} className="aufenthalt-titel flex min-h-11 w-full min-w-0 items-center gap-3 px-4 py-2 text-left hover:bg-muted/60 disabled:hover:bg-transparent">
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-foreground [overflow-wrap:anywhere]">{item.title}</span>
          {text ? <span className="block text-meta text-muted-foreground [overflow-wrap:anywhere]">{text}</span> : null}
          {gebucht ? <span className="mt-0.5 flex items-start gap-1 text-meta font-medium text-status-ok"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />{leistungsstandText(item)}</span> : null}
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  )
}
