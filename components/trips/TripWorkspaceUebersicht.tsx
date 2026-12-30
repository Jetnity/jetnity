'use client'

import { useMemo, type RefObject } from 'react'
import { Compass, PenLine } from 'lucide-react'

import EinreiseUndZiele from '@/components/trips/uebersicht/EinreiseUndZiele'
import Reiseschritte, { type SchrittWaehlen } from '@/components/trips/uebersicht/Reiseschritte'
import Routenkarten from '@/components/trips/uebersicht/Routenkarten'
import TripAuditV1Panel from '@/components/trips/TripAuditV1Panel'
import TripWorkspaceKosten from '@/components/trips/TripWorkspaceKosten'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import type { AttentionAbleitung, AttentionAktion } from '@/lib/trips/attention'
import { INTERESSE_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import type { DestinationEssentialsAbleitung } from '@/lib/trips/destination-essentials'
import { kostenbild, type Kostenbild } from '@/lib/trips/kostenbild'
import { reiseschritteAbleiten } from '@/lib/trips/reiseschritte'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { workspacePraeferenzHatInhalt, workspacePraeferenzSicht } from '@/lib/trips/workspace-praeferenzen'
import type { Trip, TripItem } from '@/types/trips'

const AENDERUNG_BESCHREIBUNG_ID = 'reise-aenderung-beschreibung'
const BEGLEITER_BESCHREIBUNG_ID = 'reisebegleiter-beschreibung'

/** «Reise ändern» im Reisekopf. Öffnet und schliesst den bestehenden Änderungsweg. */
export function ReiseAendernKnopf({
  aenderungOffen,
  onAenderung,
  aenderungKnopfRef,
  kompakt,
}: {
  kompakt?: boolean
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
        <span className={kompakt ? 'sr-only' : undefined}>{aenderungOffen ? 'Änderung schliessen' : 'Reise ändern'}</span>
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

/**
 * Reiseübersicht (DESIGN_SYSTEM.md 6.11). Jede Information hat genau einen Platz:
 * Offenes unter «Als Nächstes», Feststehendes unter «Deine Route», Geld unter «Kosten»,
 * Länder unter «Einreise & Reiseziele». Alle Blöcke laufen über die volle Breite oder
 * teilen sie sich gleich hoch, damit keine leere Spalte entsteht.
 */
export default function TripWorkspaceUebersicht({
  reise,
  ungeplantePunkte,
  attention,
  destinationEssentials,
  einreiseZeilen = [],
  reisendeBearbeitbar = false,
  rueckkehr,
  onEinreise,
  onEinreisePruefen,
  onAttention,
  onSchritt,
  onBudget,
  onRoute,
  onItem,
  kosten,
}: {
  reise: Trip
  ungeplantePunkte?: readonly TripItem[]
  attention: AttentionAbleitung
  destinationEssentials: DestinationEssentialsAbleitung
  rueckkehr?: { fund?: string; weitere: boolean } | null
  reisendeBearbeitbar?: boolean
  einreiseZeilen?: readonly EinreiseUebersichtZeile[]
  /** Angaben zur Einreise in der Vorbereitung. */
  onEinreise: () => void
  /** Ansicht «Einreise & Visum». */
  onEinreisePruefen: () => void
  onAttention: (aktion: AttentionAktion, ausloeser: HTMLElement, fund?: string) => void
  onSchritt: SchrittWaehlen
  onBudget?: () => void
  onRoute: (tagId?: string) => void
  onItem?: (itemId: string) => void
  /** Vom Arbeitsbereich berechnet, damit die Übersicht dieselbe Ableitung zeigt. */
  kosten?: Kostenbild
}) {
  const bild = useMemo(() => kosten ?? kostenbild(reise, ungeplantePunkte), [kosten, reise, ungeplantePunkte])
  const bericht = tripAuditV1(reise, ungeplantePunkte, { kosten: bild, einreise: einreiseZeilen, reisendeBearbeitbar })
  const schritte = reiseschritteAbleiten({ reise, ohneTag: ungeplantePunkte, bericht, attention, reisendeBearbeitbar, heute: heutigesDatum() })
  const praeferenzen = workspacePraeferenzSicht(reise)

  return (
    <div role="region" aria-label="Reiseübersicht" data-workspace-overview="integrated" className="mt-8 grid min-w-0 max-w-full gap-10 sm:gap-12">
      <Reiseschritte stand={schritte} onSchritt={onSchritt} weitereBeimStart={rueckkehr?.weitere} />

      <Routenkarten reise={reise} ungeplantePunkte={ungeplantePunkte} onRoute={onRoute} />

      {/* Gleich hoch, bis eine Liste aufgeht. Dann wächst nur ihre Karte, und die Nachbarkarte bleibt ohne leere Fläche. */}
      <div className="grid min-w-0 gap-4 has-[details[open]]:items-start lg:grid-cols-2 lg:gap-6">
        <TripWorkspaceKosten bild={bild} onItem={onItem} onBudget={onBudget} />
        <EinreiseUndZiele essentials={destinationEssentials} zeilen={einreiseZeilen} onEinreise={onEinreisePruefen} onVorbereitung={onEinreise} />
      </div>

      {workspacePraeferenzHatInhalt(praeferenzen) ? (
        <section aria-labelledby="reise-wuensche-titel" data-workspace-preferences="" className="min-w-0">
          <h2 id="reise-wuensche-titel" className="text-title text-foreground">Deine Wünsche</h2>
          {praeferenzen.reisewunsch ? (
            <p className="mt-2 max-w-prose whitespace-pre-line text-body text-foreground [overflow-wrap:anywhere]">{praeferenzen.reisewunsch}</p>
          ) : null}
          {praeferenzen.interessen.length > 0 ? (
            <ul aria-label="Interessen" className="mt-3 flex flex-wrap gap-2">
              {praeferenzen.interessen.map((wert) => (
                <li key={wert} className="rounded-full bg-muted px-3.5 py-1.5 text-meta font-medium text-foreground">{INTERESSE_BEZEICHNUNG[wert]}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <div className="grid min-w-0 gap-4">
        <TripAuditV1Panel key={reise.id} reise={reise} ungeplantePunkte={ungeplantePunkte} bericht={bericht} onAktion={onAttention} rueckkehrFund={rueckkehr?.fund} />
        <p className="max-w-prose text-meta text-muted-foreground" data-uebersicht-notiz="">
          Grundlage ist dein gespeicherter Plan. «Gebucht» heisst: von dir so markiert, nicht vom Anbieter bestätigt.
        </p>
      </div>
    </div>
  )
}
