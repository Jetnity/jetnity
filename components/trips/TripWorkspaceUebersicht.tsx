'use client'

import { useMemo, type RefObject } from 'react'
import { ChevronRight, ClipboardCheck, Compass, PenLine } from 'lucide-react'

import EinreiseUndZiele from '@/components/trips/uebersicht/EinreiseUndZiele'
import Entdecken from '@/components/trips/uebersicht/Entdecken'
import Klappbereich from '@/components/trips/uebersicht/Klappbereich'
import Notizen from '@/components/trips/uebersicht/Notizen'
import Reiseschritte, { type SchrittWaehlen } from '@/components/trips/uebersicht/Reiseschritte'
import Reservierungen from '@/components/trips/uebersicht/Reservierungen'
import Routenkarten from '@/components/trips/uebersicht/Routenkarten'
import Tagesliste from '@/components/trips/uebersicht/Tagesliste'
import TripAuditV1Panel from '@/components/trips/TripAuditV1Panel'
import TripWorkspaceKosten from '@/components/trips/TripWorkspaceKosten'
import { Preis } from '@/components/ui/preis'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import type { AttentionAbleitung, AttentionAktion } from '@/lib/trips/attention'
import { INTERESSE_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import type { DestinationEssentialsAbleitung } from '@/lib/trips/destination-essentials'
import { kostenbild, type Kostenbild } from '@/lib/trips/kostenbild'
import { reiseschritteAbleiten, type EintragVorgabe } from '@/lib/trips/reiseschritte'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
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
 * Reiseübersicht (DESIGN_SYSTEM.md 6.34). Jede Information hat genau einen Platz, jeder Bereich
 * lässt sich auf- und zuklappen: Offenes, Reservierungen, Ideen, Budget, Notizen, Reiseplan, Einreise.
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
  onKategorie,
  onEintragen,
  onVorbereitung,
  aktiverTag,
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
  /** Öffnet «Organisieren» in dieser Kategorie. */
  onKategorie: (kategorie: Suchkategorie) => void
  /** Öffnet im Reiseplan einen vorbereiteten Eintrag. Gespeichert wird erst dort. */
  onEintragen: (vorgabe: EintragVorgabe) => void
  /** Ansicht «Vorbereitung». */
  onVorbereitung: () => void
  aktiverTag?: string
  /** Vom Arbeitsbereich berechnet, damit die Übersicht dieselbe Ableitung zeigt. */
  kosten?: Kostenbild
}) {
  const bild = useMemo(() => kosten ?? kostenbild(reise, ungeplantePunkte), [kosten, reise, ungeplantePunkte])
  const bericht = tripAuditV1(reise, ungeplantePunkte, { kosten: bild, einreise: einreiseZeilen, reisendeBearbeitbar })
  const schritte = reiseschritteAbleiten({ reise, ohneTag: ungeplantePunkte, bericht, attention, reisendeBearbeitbar, heute: heutigesDatum() })
  const praeferenzen = workspacePraeferenzSicht(reise)
  const ohneTag = ungeplantePunkte ?? reise.ohneTag
  const tage = reise.days.length

  return (
    <div role="region" aria-label="Reiseübersicht" data-workspace-overview="integrated" className="mt-8 grid min-w-0 max-w-full gap-8 sm:gap-10">
      <Reiseschritte stand={schritte} onSchritt={onSchritt} weitereBeimStart={rueckkehr?.weitere} />

      <Reservierungen reise={reise} ohneTag={ohneTag} onKategorie={onKategorie} onItem={onItem} />

      <Entdecken reise={reise} ohneTag={ohneTag} tagId={aktiverTag} onAktivitaeten={() => onKategorie('aktivitaeten')} onEintragen={onEintragen} />

      <Klappbereich bereich="budget" titel="Budget" zusatz={bild.budget ? <Preis betrag={bild.budget.betrag} waehrung={bild.budget.waehrung} /> : 'Noch kein Budget'}>
        <TripWorkspaceKosten bild={bild} onItem={onItem} onBudget={onBudget} />
      </Klappbereich>

      <Notizen reise={reise} ohneTag={ohneTag} tagId={aktiverTag} onEintragen={onEintragen} onItem={onItem}>
        {workspacePraeferenzHatInhalt(praeferenzen) ? (
          <section aria-labelledby="reise-wuensche-titel" data-workspace-preferences="" className="mt-4 min-w-0">
            <h3 id="reise-wuensche-titel" className="text-title text-foreground">Deine Wünsche</h3>
            {praeferenzen.reisewunsch ? (
              <p className="mt-2 max-w-prose whitespace-pre-line text-body text-foreground [overflow-wrap:anywhere]">{praeferenzen.reisewunsch}</p>
            ) : null}
            {praeferenzen.interessen.length > 0 ? (
              <ul aria-label="Interessen" className="mt-3 flex flex-wrap gap-2">
                {praeferenzen.interessen.map((wert) => (
                  <li key={wert} className="rounded-full bg-card px-3.5 py-1.5 text-meta font-medium text-foreground">{INTERESSE_BEZEICHNUNG[wert]}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </Notizen>

      <Klappbereich bereich="reiseplan" titel="Reiseplan" zusatz={tage > 0 ? `${tage} ${tage === 1 ? 'Tag' : 'Tage'}` : null}>
        <Routenkarten reise={reise} ungeplantePunkte={ungeplantePunkte} onRoute={onRoute} />
        <Tagesliste reise={reise} onTag={onRoute} />
      </Klappbereich>

      <Klappbereich bereich="einreise" titel="Einreise und Vorbereitung">
        <EinreiseUndZiele essentials={destinationEssentials} zeilen={einreiseZeilen} onEinreise={onEinreisePruefen} onVorbereitung={onEinreise} />
        <button type="button" data-uebersicht-vorbereitung onClick={onVorbereitung} className="mt-2 flex w-full min-w-0 items-center gap-3.5 rounded-card bg-card p-3 text-left hover:bg-muted">
          <span className="reise-kachel flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-muted text-foreground"><ClipboardCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1">
            <strong className="block text-body font-semibold text-foreground">Vorbereitung öffnen</strong>
            <span className="block text-meta text-muted-foreground">Reisende, Dokumente und was vor der Abreise zu klären ist</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </Klappbereich>

      <div className="grid min-w-0 gap-4">
        <TripAuditV1Panel key={reise.id} reise={reise} ungeplantePunkte={ungeplantePunkte} bericht={bericht} onAktion={onAttention} rueckkehrFund={rueckkehr?.fund} />
        <p className="max-w-prose text-meta text-muted-foreground" data-uebersicht-notiz="">
          Grundlage ist dein gespeicherter Plan. «Gebucht» heisst: von dir so markiert, nicht vom Anbieter bestätigt.
        </p>
      </div>
    </div>
  )
}
