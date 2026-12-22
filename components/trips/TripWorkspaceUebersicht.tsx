'use client'

import type { ComponentType, RefObject } from 'react'
import { ArrowRightLeft, BedDouble, ChevronRight, Compass, PenLine, Plane, Sparkles } from 'lucide-react'

import { ARBEITSBEREICH_BEZEICHNUNG } from '@/lib/trips/arbeitsbereich'
import type { DetailDomain } from '@/lib/trips/detail'
import { buchungZeittext } from '@/lib/account/buchungen'
import { leistungsstand } from '@/lib/trips/angebot-buchung-anzeige'
import { LeistungsStatus, GespeicherterPreisstand } from '@/components/trips/LeistungsStatus'
import { ART_BEZEICHNUNG, INTERESSE_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import type { AttentionAbleitung, AttentionAktion } from '@/lib/trips/attention'
import {
  workspacePraeferenzHatInhalt,
  workspacePraeferenzSicht,
} from '@/lib/trips/workspace-praeferenzen'
import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import type { DestinationEssentialsAbleitung } from '@/lib/trips/destination-essentials'
import type { UebersichtAbleitung } from '@/lib/trips/uebersicht'
import { kostenbild, type Kostenbild } from '@/lib/trips/kostenbild'
import { cn } from '@/lib/utils'
import type { Trip, TripItem } from '@/types/trips'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { naechsteSchritte } from '@/lib/trips/trip-audit-v1/naechste-schritte'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import TripAuditV1Panel from '@/components/trips/TripAuditV1Panel'
import EinreiseUebersichtZeilen from '@/components/trips/EinreiseUebersichtZeilen'
import TripWorkspaceDestinationEssentials from '@/components/trips/TripWorkspaceDestinationEssentials'
import TripWorkspaceJetztWichtig from '@/components/trips/TripWorkspaceJetztWichtig'
import TripWorkspaceKosten from '@/components/trips/TripWorkspaceKosten'
import WorkspaceRouteOverview from '@/components/workspace/WorkspaceRouteOverview'

const SYMBOL: Record<UebersichtAbleitung['abdeckungen'][number]['bereich'], ComponentType<{ className?: string }>> = {
  fluege: Plane,
  unterkunft: BedDouble,
  aktivitaeten: Sparkles,
  mobilitaet: ArrowRightLeft,
}

const AENDERUNG_BESCHREIBUNG_ID = 'reise-aenderung-beschreibung'
const BEGLEITER_BESCHREIBUNG_ID = 'reisebegleiter-beschreibung'

/** «Reise ändern» im Reisekopf. Öffnet und schliesst den bestehenden Änderungsweg. */
export function ReiseAendernKnopf({
  aenderungOffen,
  onAenderung,
  aenderungKnopfRef,
}: {
  aenderungOffen: boolean
  onAenderung: () => void
  aenderungKnopfRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <>
      <button
        ref={aenderungKnopfRef}
        type="button"
        aria-expanded={aenderungOffen}
        aria-controls="reise-aenderung"
        aria-describedby={AENDERUNG_BESCHREIBUNG_ID}
        onClick={onAenderung}
        className="reise-aendern-knopf min-h-11"
      >
        <PenLine aria-hidden="true" />
        <span>{aenderungOffen ? 'Änderung schliessen' : 'Reise ändern'}</span>
      </button>
      <span id={AENDERUNG_BESCHREIBUNG_ID} className="sr-only">
        Grunddaten, Zeitraum und Etappen direkt oder in eigenen Worten anpassen.
      </span>
    </>
  )
}

/** «Begleiter» in der Kopfzeile. Ohne Assistant-Fläche gibt es auch keinen Knopf dafür. */
export function TripWorkspaceBegleiter({
  begleiterOffen,
  begleiterVorhanden,
  onBegleiter,
  begleiterKnopfRef,
}: {
  begleiterOffen: boolean
  begleiterVorhanden: boolean
  onBegleiter: () => void
  begleiterKnopfRef: RefObject<HTMLButtonElement | null>
}) {
  return begleiterVorhanden ? (
    <>
      <button
        ref={begleiterKnopfRef}
        type="button"
        aria-expanded={begleiterOffen}
        aria-controls="reisebegleiter"
        aria-describedby={BEGLEITER_BESCHREIBUNG_ID}
        onClick={onBegleiter}
        className="kopf-begleiter min-h-11"
      >
        <Compass aria-hidden="true" />
        <span>Begleiter</span>
      </button>
      <span id={BEGLEITER_BESCHREIBUNG_ID} className="sr-only">
        Eine Frage zu dieser Reise stellen. Der Reisebegleiter antwortet als Vorschlag und ändert nichts.
      </span>
    </>
  ) : null
}

export default function TripWorkspaceUebersicht({
  reise,
  ungeplantePunkte,
  uebersicht,
  attention,
  destinationEssentials,
  einreiseZeilen = [],
  reisendeBearbeitbar = false,
  rueckkehr,
  routeHinweiseOffen = false,
  onRouteHinweiseOffen,
  onEinreise,
  onLuecke,
  onAttention,
  workspace = false,
  onRoute,
  onItem,
  kosten,
}: {
  reise: Trip
  ungeplantePunkte?: readonly TripItem[]
  uebersicht: UebersichtAbleitung
  attention: AttentionAbleitung
  destinationEssentials: DestinationEssentialsAbleitung
  rueckkehr?: { fund?: string; weitere: boolean; quelle?: 'route' | 'audit' } | null
  routeHinweiseOffen?: boolean
  onRouteHinweiseOffen?: (offen: boolean) => void
  reisendeBearbeitbar?: boolean
  einreiseZeilen?: readonly EinreiseUebersichtZeile[]
  onEinreise?: () => void
  onLuecke: (domain: DetailDomain) => void
  onAttention: (aktion: AttentionAktion, ausloeser: HTMLElement, fund?: string) => void
  workspace?: boolean
  onRoute?: (tagId?: string) => void
  onItem?: (itemId: string) => void
  /** Vom Arbeitsbereich berechnet, damit die Übersicht dieselbe Ableitung zeigt. */
  kosten?: Kostenbild
}) {
  const praeferenzen = workspacePraeferenzSicht(reise)
  // Im Arbeitsbereich stehen gebuchte Punkte im Kostenbild, mit oder ohne Preis.
  const buchungen = workspace ? [] : [...reise.days.flatMap((tag) => tag.items), ...(ungeplantePunkte ?? reise.ohneTag)]
    .filter((punkt) => leistungsstand(punkt) === 'vom_nutzer_markiert')
  const bild = workspace ? kosten ?? kostenbild(reise, ungeplantePunkte) : null

  const bericht = tripAuditV1(reise, ungeplantePunkte, { kosten: bild ?? undefined, einreise: einreiseZeilen, reisendeBearbeitbar })
  const schritte = naechsteSchritte(attention, bericht, reise, heutigesDatum())
  return (
    <section aria-label="Reiseübersicht" data-workspace-overview={workspace ? 'integrated' : undefined} className={cn('mt-2 grid min-w-0 max-w-full gap-3', workspace && 'xl:grid-cols-2 xl:items-start xl:gap-5')}>
      <header className={workspace ? 'sr-only' : 'min-w-0 max-w-full'}>
        <h2
          id="workspace-uebersicht-titel"
          tabIndex={-1}
          data-workspace-modus-heading={!workspace ? '' : undefined}
          className="break-words text-title text-brand-800 outline-none [overflow-wrap:anywhere]"
        >
          Deine Reise auf einen Blick
        </h2>
        <p className="mt-1 max-w-2xl break-words text-sm leading-5 text-ink-800">
          {uebersicht.fortschrittText}
          <span className="text-ink-600"> · </span>
          {uebersicht.planText}
        </p>
      </header>

      {/* Reihenfolge im Arbeitsbereich (DESIGN_SYSTEM.md 6.11): Als Nächstes, Route, Kosten, Einreise und Vorbereitung, Bereiche.
          Ab xl stehen je zwei nebeneinander; die DOM-Reihenfolge bleibt die Lesereihenfolge. */}
      <TripWorkspaceJetztWichtig attention={schritte} onAktion={onAttention} weitereBeimStart={rueckkehr?.weitere} integriert={workspace} />

      {!workspace ? <TripAuditV1Panel key={reise.id} reise={reise} ungeplantePunkte={ungeplantePunkte} bericht={bericht} onAktion={onAttention} rueckkehrFund={rueckkehr?.quelle === 'route' ? undefined : rueckkehr?.fund} /> : null}

      {workspace && onRoute ? <WorkspaceRouteOverview reise={reise} ungeplantePunkte={ungeplantePunkte} onRoute={onRoute} bericht={bericht} onHinweis={onAttention} rueckkehrFund={rueckkehr?.quelle === 'route' ? rueckkehr.fund : undefined} weitereOffen={routeHinweiseOffen} onWeitereOffen={onRouteHinweiseOffen} /> : null}

      {bild ? <TripWorkspaceKosten bild={bild} onItem={onItem} /> : null}

      <div className={workspace ? 'workspace-overview-context grid min-w-0 content-start gap-3 xl:gap-5' : 'contents'}>
        {einreiseZeilen.length > 0 ? <EinreiseUebersichtZeilen zeilen={einreiseZeilen} onOeffnen={onEinreise} /> : null}
        <TripWorkspaceDestinationEssentials essentials={destinationEssentials} einreiseZeile={einreiseZeilen.length > 0} />
      </div>

      <section aria-label="Bereiche dieser Reise" data-workspace-trip-parts className={cn('min-w-0 overflow-hidden rounded-[24px] border border-line-200 bg-white', workspace && 'xl:col-span-2')}>
        {workspace ? (
          <header className="workspace-trip-parts-kopf">
            <h3>Dein Planungsstand</h3>
            <p>{uebersicht.fortschrittText} · {uebersicht.planText}</p>
          </header>
        ) : (
          <p className="border-b border-line-100 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Bereiche dieser Reise
          </p>
        )}
        <ul className="grid gap-px bg-line-100 sm:grid-cols-2">
          {uebersicht.abdeckungen.map((eintrag) => {
            const Symbol = SYMBOL[eintrag.bereich]
            return (
              <li key={eintrag.bereich} className="min-w-0 bg-white">
                <button
                  type="button"
                  aria-label={ARBEITSBEREICH_BEZEICHNUNG[eintrag.bereich]}
                  onClick={() => onLuecke(eintrag.bereich)}
                  className="flex min-h-11 w-full items-center gap-3 bg-white px-3 py-3 text-left hover:bg-surface-50 focus:outline-none focus:ring-4 focus:ring-brand-600/15 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-50 text-brand-800">
                    <Symbol className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-sm font-semibold text-brand-800">
                      {ARBEITSBEREICH_BEZEICHNUNG[eintrag.bereich]}
                    </strong>
                    <span className="mt-0.5 block text-xs leading-5 text-ink-800">{eintrag.text}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-600" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
        {workspace ? <TripAuditV1Panel key={reise.id} reise={reise} ungeplantePunkte={ungeplantePunkte} bericht={bericht} onAktion={onAttention} rueckkehrFund={rueckkehr?.quelle === 'route' ? undefined : rueckkehr?.fund} integriert /> : null}
      </section>

      {buchungen.length > 0 ? (
        <section aria-labelledby="reise-buchungen" className="overflow-hidden rounded-[24px] border border-line-200 bg-white">
          <h3 id="reise-buchungen" className="px-4 pt-4 text-lg font-semibold text-brand-800">Eigene Buchungsmarkierungen</h3>
          <p className="px-4 pb-3 text-sm text-ink-700">In Jetnity von dir als gebucht markiert – nicht vom Anbieter bestätigt.</p>
          <ul className="divide-y divide-line-100 border-t border-line-100">
            {buchungen.map((punkt) => {
              const zeit = buchungZeittext(punkt)
              const inhalt = (
                <span className="min-w-0">
                  <strong className="block break-words text-sm text-brand-800">{punkt.title}</strong>
                  <span className="text-xs text-ink-700">{ART_BEZEICHNUNG[punkt.kind]}{zeit ? ` · ${zeit}` : ''}</span>
                  <span className="mt-1 block"><LeistungsStatus stand={leistungsstand(punkt)} /></span>
                  <GespeicherterPreisstand punkt={punkt} />
                </span>
              )
              return (
                <li key={punkt.id}>
                  {onItem ? (
                    <button
                      type="button"
                      onClick={() => onItem(punkt.id)}
                      className="flex min-h-12 w-full items-center justify-between px-4 py-3 text-left hover:bg-surface-50"
                    >
                      {inhalt}<ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </button>
                  ) : <div className="px-4 py-3">{inhalt}</div>}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {workspacePraeferenzHatInhalt(praeferenzen) ? (
        <div data-workspace-preferences={workspace ? '' : undefined} className={cn('grid gap-3', workspace && 'xl:col-span-2')}>
          {workspace ? <h3>Deine Wünsche</h3> : null}
          {praeferenzen.reisewunsch ? (
            <section className="rounded-2xl border border-line-100 bg-surface-0 px-4 py-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-600">
                Reisewunsch
              </p>
              <p className="mt-1.5 text-xs leading-5 text-ink-700">„{praeferenzen.reisewunsch}“</p>
            </section>
          ) : null}
          {praeferenzen.interessen.length > 0 ? (
            <section className="rounded-2xl border border-line-100 bg-surface-0 px-4 py-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-600">
                Interessen
              </p>
              <p className="mt-1.5 text-xs leading-5 text-ink-700">
                {praeferenzen.interessen.map((wert) => INTERESSE_BEZEICHNUNG[wert]).join(', ')}
              </p>
            </section>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
