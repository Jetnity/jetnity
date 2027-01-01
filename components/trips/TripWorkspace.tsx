'use client'

// components/trips/TripWorkspace.tsx
//
// Der Reise-Arbeitsbereich. Eine Produktlogik für alle Geräte (ADR-0163 / TW-1).
// Die Übersicht verdichtet vorhandene Reise-Wahrheit (ADR-0164 / TW-2).
// Jetzt wichtig priorisiert vorhandene Signale (ADR-0165 / TW-4).
// Der Verlauf zeigt Etappen und Tage als Timeline (ADR-0166 / TW-3).
// Item- und Gap-Details öffnen vorhandene Flächen kontextuell (ADR-0167 / TW-5).
//
// Die Reise bleibt die primäre Oberfläche. Domain-Flächen sind Details
// und Werkzeuge, keine gleichrangige Hauptnavigation. Flug- und Hotelsuche
// starten erst nach ausdrücklicher Aktion. Aktivitäten öffnen Angebote mit dem Bereich.

import * as React from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { ArrowLeft } from 'lucide-react'

import { darfFokussieren, naechsteAnordnung, type U1bAnordnung } from '@/lib/trips/ux-u1b-route-detail-1/anordnung'
import { cn } from '@/lib/utils'
import { Ladeplatzhalter } from '@/components/ui/ladeplatzhalter'
import { hinweisAktualisieren, hinweisGleich, type Hinweis } from '@/lib/trips/ux-u1b-route-detail-1/hinweis'

import {
  ARBEITSBEREICH_DESKTOP_AB_PX,
  type Arbeitsbereich,
  aenderungIstSichtbar,
  begleiterIstSichtbar,
  bereichDarstellungKlasse,
} from '@/lib/trips/arbeitsbereich'
import {
  ABDECKUNG_LUFT_PX,
  AKTIVE_DOMAIN_WEIT_AB_PX,
  abdeckungsKante,
  type AbdeckungsBand,
  domainAnordnung,
  domainRasterKlasse,
} from '@/lib/trips/cross-device-interaction-1'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import type { AttentionAktion } from '@/lib/trips/attention'
import { attentionAbleiten } from '@/lib/trips/attention'
import {
  attentionAktionAlsDetail,
  bestandSollMounten,
  besuchteDomainsErweitern,
  detailAuswahlAusBereich,
  detailBereinigen,
  detailDomainVon,
  itemAuswahl,
  itemInReise,
  leereDetailAuswahl,
  sucheIstOffen,
  sucheOeffnen,
  sucheSollMounten,
  type DetailDomain,
  type WorkspaceDetailAuswahl,
  type WorkspaceRueckkehr,
} from '@/lib/trips/detail'
import { einreiseKundenanzeige, einreiseUebersicht } from '@/lib/readiness/einreise-kundenanzeige'
import { einreisePrueferVorbelegung } from '@/lib/readiness/einreise-pruefer-vorbelegung'
import { travellerSlots } from '@/lib/readiness/party'
import { destinationEssentialsAbleiten } from '@/lib/trips/destination-essentials'
import type { EintragVorgabe, SchrittAktion } from '@/lib/trips/reiseschritte'
import { uebersichtAbleiten } from '@/lib/trips/uebersicht'
import type { OfficialEvaluation } from '@/lib/readiness/official'
import { PREPARATION_BEREICHE, type PreparationBereichId, type PreparationZiel } from '@/lib/readiness/preparation-premium-experience-5'
import type { SafetyEvaluation } from '@/lib/safety/domain'
import type { SeasonalEvaluation } from '@/lib/seasonal/domain'
import ReiseSicherheit from '@/components/trips/ReiseSicherheit'
import ReisezeitHinweise from '@/components/trips/ReisezeitHinweise'
import type { ReadinessKind, ReadinessUserStatus, TravellerDocumentType } from '@/types/trips'
import type { FlugSegmentManuell, PlanpunktFormular } from '@/lib/trips/schema'
import Organisieren from './organisieren/Organisieren'
import TripWorkspaceKopf from '@/components/trips/TripWorkspaceKopf'
import TripWorkspaceEditSurface, { type AenderungBereich } from '@/components/trips/TripWorkspaceEditSurface'
import WorkspaceTripChrome, { WorkspacePortal } from '@/components/workspace/WorkspaceTripChrome'
import { kostenbild } from '@/lib/trips/kostenbild'
import { useWorkspaceShell } from '@/components/workspace/WorkspaceContext'
import type { MobilityManuellEingabe } from '@/lib/mobility/schema'
import { readinessAnsicht } from '@/lib/readiness/status'
import type { PlanAenderung } from '@/lib/trips/trip-plan-integrated/manual'
import TripWorkspacePlan, { type PlanAktionen, type PunktOeffnen } from '@/components/trips/TripWorkspacePlan'
import Reisevorbereitung from '@/components/trips/Reisevorbereitung'
import { travellerDraftBlocksOfficial,officialTravellerDraftMessage } from '@/lib/readiness/official-truth-accepted-store-trip-integration-1/traveller-draft-guard'
import { usePersonalPreparationLifecycle } from '@/components/trips/usePersonalPreparationLifecycle'
import {
  useTripTravellerSnapshotLifecycle,
  type TripTravellerIntakeSteuerung,
} from '@/components/trips/useTripTravellerSnapshotLifecycle'
import type { ReadinessAktualisierung } from '@/lib/readiness/personal-preparation-workflow'
import TripWorkspaceUebersicht, { ReiseAendernKnopf, TripWorkspaceBegleiter } from '@/components/trips/TripWorkspaceUebersicht'
import TripWorkspaceDetail, { EintragAktionen } from '@/components/trips/TripWorkspaceDetail'
import {
  WORKSPACE_QUERY_KEYS,
  detailElternModus,
  modusFuerReise,
  modusAusAnfangsBereich,
  modusAusQuery,
  modusUrl,
  type WorkspaceAnsicht,
  kategorieFuerBereich,
  type WorkspaceModus,
} from '@/lib/trips/workspace-mode'
import { zumTag } from '@/components/trips/reiseplan/Reiseablauf'
import ReiseKarte, { ReiseRahmenKontext, useKarteMoeglich, type KartenMeldung } from '@/components/trips/reiseplan/ReiseRahmen'
import Reisetage from '@/components/trips/reiseplan/Reisetage'
import { BereicheKontext, type ReiseBereich } from '@/components/trips/uebersicht/Klappbereich'
import FlugBestand, { type FlugrouteAnfrage } from '@/components/trips/FlugBestand'
import UnterkunftBestand from '@/components/trips/UnterkunftBestand'
import TripComSuche from '@/components/trips/TripComSuche'
import type { Trip, TripItem, TripSource } from '@/types/trips'

const EinreiseLaenderpruefer = dynamic(() => import('@/components/readiness/EinreiseLaenderpruefer'), {
  loading: () => <Ladeplatzhalter status="Einreiseprüfung wird geladen." className="mt-6" />,
})

function kompakteAnsichtAbonnieren(melden: () => void) {
  const mq = window.matchMedia(`(min-width: ${ARBEITSBEREICH_DESKTOP_AB_PX}px)`)
  mq.addEventListener('change', melden)
  return () => mq.removeEventListener('change', melden)
}

function kompakteAnsichtLesen() {
  return !window.matchMedia(`(min-width: ${ARBEITSBEREICH_DESKTOP_AB_PX}px)`).matches
}

function weiteAnsichtAbonnieren(melden: () => void) {
  const mq = window.matchMedia(`(min-width: ${AKTIVE_DOMAIN_WEIT_AB_PX}px)`)
  mq.addEventListener('change', melden)
  return () => mq.removeEventListener('change', melden)
}

function weiteAnsichtLesen() {
  return window.matchMedia(`(min-width: ${AKTIVE_DOMAIN_WEIT_AB_PX}px)`).matches
}

function bandVon(el: Element | null): AbdeckungsBand | null {
  if (!(el instanceof HTMLElement)) return null
  const stil = getComputedStyle(el)
  if (stil.position !== 'sticky' && stil.position !== 'fixed') return null
  if (stil.display === 'none' || stil.visibility === 'hidden') return null
  const rand = el.getBoundingClientRect()
  if (rand.height <= 0 || rand.width <= 0) return null
  return { top: rand.top, bottom: rand.bottom, height: rand.height }
}

/** Site-Header plus die kompakte Rückkehrleiste, wenn sie an der Kopfkante klebt. */
function abdeckungUnten(): number {
  const baender = [
    bandVon(document.querySelector('header')),
    ...[...document.querySelectorAll('[data-workspace-mode-nav]')].map(bandVon),
    bandVon(document.querySelector('nav[aria-label="Reise"]')),
    bandVon(document.querySelector('[data-reise-leiste]')),
  ].filter(
    (band): band is AbdeckungsBand => band != null,
  )
  return abdeckungsKante(baender)
}

function zielHeading(el: HTMLElement): HTMLElement {
  if (el.matches('h1, h2, h3')) return el
  const heading = el.querySelector('h1, h2, h3')
  return heading instanceof HTMLElement ? heading : el
}

/**
 * Dokumentposition der Identität: die Überschrift und, wenn sie direkt darüber
 * steht, die Domain-Zeile davor. So bleibt „Flüge“ mit „Verbindungen für diese Reise“ sichtbar.
 */
function identitaetsDokumentOben(el: HTMLElement): number {
  const ziel = zielHeading(el)
  const zielRand = ziel.getBoundingClientRect()
  let oben = zielRand.top
  const davor = ziel.previousElementSibling
  if (davor instanceof HTMLElement) {
    const rand = davor.getBoundingClientRect()
    if (rand.height > 0 && rand.width > 0 && rand.bottom <= oben + ABDECKUNG_LUFT_PX) oben = rand.top
  }
  return oben + window.scrollY
}

function identitaetLiegtFrei(el: HTMLElement, kante: number): boolean {
  const frei = kante + ABDECKUNG_LUFT_PX
  const heading = zielHeading(el).getBoundingClientRect()
  if (heading.height <= 0) return true
  const identitaetOben = identitaetsDokumentOben(el) - window.scrollY
  return identitaetOben >= frei - 1 && heading.top < window.innerHeight - 48 && heading.bottom > frei
}

function arbeitsflaecheZeigen(el: HTMLElement) {
  if (zielHeading(el).getBoundingClientRect().height <= 0) return
  const ersteKante = abdeckungUnten()
  if (!identitaetLiegtFrei(el, ersteKante)) {
    const oben = identitaetsDokumentOben(el)
    window.scrollTo({ top: Math.max(0, oben - (ersteKante + ABDECKUNG_LUFT_PX)), behavior: 'instant' })
  }
  const zweiteKante = abdeckungUnten()
  if (Math.abs(zweiteKante - ersteKante) > 0.5 && !identitaetLiegtFrei(el, zweiteKante)) {
    const oben = identitaetsDokumentOben(el)
    window.scrollTo({ top: Math.max(0, oben - (zweiteKante + ABDECKUNG_LUFT_PX)), behavior: 'instant' })
  }
}

/** Ab dieser Breite der Arbeitsfläche stehen Plan und Karte nebeneinander. Bei 200 % Schrift wird daraus eine Spalte. */
const RAHMEN_BREIT_REM = 50
const RUECKKEHR_RUHE_RAHMEN = 12
// Gemessen endet die reguläre Rückkehr bei 1280×960 nach etwa 370 ms, die bestehende Beobachtung wartet 1600 ms.
// 5000 ms liegen darüber und bleiben die letzte Absicherung, nicht der reguläre Abschluss.
const RUECKKEHR_SICHERHEIT_MS = 5000

function rueckkehrKnopfVollSichtbar(knopf: HTMLElement, oben: number, unten: number): boolean {
  const rect = knopf.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return false
  return rect.top >= oben && rect.bottom <= unten && rect.left >= 0 && rect.right <= window.innerWidth
}

function rueckkehrKnopfUeberhoeht(knopf: HTMLElement, oben: number, unten: number): boolean {
  const rect = knopf.getBoundingClientRect()
  return rect.height > 0 && rect.height > unten - oben
}

function rueckkehrKnopfBestlage(knopf: HTMLElement, oben: number, unten: number): boolean {
  const rect = knopf.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return false
  if (!rueckkehrKnopfUeberhoeht(knopf, oben, unten)) return false
  if (rect.left < 0 || rect.right > window.innerWidth) return false
  return Math.abs(rect.top - oben) <= 1 && rect.top < unten && rect.bottom > oben
}

function rueckkehrKnopfLageFertig(knopf: HTMLElement, oben: number, unten: number): boolean {
  return rueckkehrKnopfVollSichtbar(knopf, oben, unten) || rueckkehrKnopfBestlage(knopf, oben, unten)
}

function rueckkehrKnopfVollZeigen(knopf: HTMLElement, oben: number, unten: number) {
  if (rueckkehrKnopfVollSichtbar(knopf, oben, unten)) return
  const rect = knopf.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  if (rect.height > unten - oben) {
    // Der Knopf ist höher als das Sichtband. Die Oberkante bleibt die bestmögliche Lage.
    // Dasselbe ganzzahlige Ziel darf nicht erneut gesetzt werden, sonst kippt die Rundung um 1 px.
    const ziel = Math.max(0, Math.round(window.scrollY + rect.top - oben))
    if (ziel !== window.scrollY) window.scrollTo({ top: ziel, behavior: 'instant' })
    return
  }
  const delta = rect.top < oben ? rect.top - oben : rect.bottom - unten
  const ziel = window.scrollY + delta
  // Ganzzahlige Scrollziele dürfen den Knopf nicht um einen Bruchteil erneut abschneiden.
  const gerundet = delta > 0 ? Math.ceil(ziel) : Math.floor(ziel)
  window.scrollTo({ top: Math.max(0, gerundet), behavior: 'instant' })
}

function sichtbareSuchflaeche(wurzel: ParentNode | null) {
  if (!wurzel) return null
  for (const name of ['flugsuche', 'hotelsuche', 'aktivitaeten']) {
    const el = wurzel.querySelector(`[data-arbeitsbereich="${name}"]`)
    if (el instanceof HTMLElement && !el.hidden) return el
  }
  return null
}

function elternTag(id: string | null | undefined): string | null {
  return id ? id : null
}

function passendeVerbindung(
  gespeichert: { reiseId: string, tagId: string | null, kanteId: string, occurrenceKey: string } | null,
  reiseId: string,
  ansicht: string,
  tagId: string | undefined,
  kanteId: string | undefined,
): HTMLElement | null {
  if (!gespeichert || gespeichert.reiseId !== reiseId || ansicht !== 'plan') return null
  if (elternTag(gespeichert.tagId) !== elternTag(tagId) || kanteId !== gespeichert.kanteId) return null
  const detail = [...document.querySelectorAll('[data-u1c-kante-detail]')].find((el) => (
    el.getAttribute('data-u1c-kante-detail') === gespeichert.occurrenceKey
  ))
  const knopf = detail?.querySelector<HTMLElement>('[data-u1c-alle-verbindungen]') ?? null
  return darfFokussieren(knopf) ? knopf : null
}

function auswahlAusModus(modus: WorkspaceModus): WorkspaceDetailAuswahl {
  if (modus.ansicht === 'plan' && modus.itemId) return itemAuswahl(modus.itemId)
  return leereDetailAuswahl()
}

function aktuelleAdresse(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}

/** History ist ausschließlich Präsentationskontext. Fremde/alte Einträge sind kein Back-Marker. */
function historyElternLesen(reiseId: string): string | null {
  const stand: unknown = window.history.state?.jetnityWorkspace
  if (!stand || typeof stand !== 'object' || !('reiseId' in stand) || stand.reiseId !== reiseId ||
    !('url' in stand) || stand.url !== aktuelleAdresse() ||
    !('elternUrl' in stand) || typeof stand.elternUrl !== 'string') return null
  const eltern = new URL(stand.elternUrl, window.location.href)
  if (eltern.origin !== window.location.origin || eltern.pathname !== window.location.pathname) return null
  return stand.elternUrl
}

function historyHinweisLesen(reiseId: string): Hinweis | null {
  const stand: unknown = window.history.state?.jetnityWorkspace
  if (!stand || typeof stand !== 'object' || !('reiseId' in stand) || stand.reiseId !== reiseId) return null
  if (!('hinweis' in stand) || !stand.hinweis || typeof stand.hinweis !== 'object') return null
  const hinweis = stand.hinweis as Hinweis
  if (hinweis.art === 'tag-fehlt' && typeof hinweis.id === 'string') return hinweis
  if (hinweis.art === 'punkt-fehlt' && typeof hinweis.id === 'string' && (hinweis.tagId === null || typeof hinweis.tagId === 'string')) return hinweis
  return null
}

/**
 * History bleibt die kanonische Auswahl. `hinweis` ist nur der UI-Hinweis
 * auf demselben Eintrag. Eine gleiche Adresse wird ersetzt, wenn sich der
 * Hinweis ändert; Eltern-URL und Stack bleiben. popstate ruft das mit
 * `canonical` auf und erzeugt keinen Push.
 */
function historieSchreiben(
  reiseId: string,
  naechster: WorkspaceModus,
  art: 'push' | 'replace',
  kontext: 'child' | 'canonical' | 'root',
  hinweis: Hinweis | null,
) {
  const url = modusUrl(window.location.href, naechster)
  const jetzt = aktuelleAdresse()
  const elternUrl = kontext === 'child' ? jetzt : kontext === 'canonical' ? historyElternLesen(reiseId) : null
  // Let Next's public native-history wrapper synchronize its router URL. Passing its
  // internal markers back would bypass that wrapper and a later refresh replays the old day.
  const stand = {
    ...window.history.state,
    jetnityWorkspace: { reiseId, url, ...(elternUrl && { elternUrl }), ...(hinweis && { hinweis }) },
  }
  delete stand.__NA
  delete stand._N
  delete stand.__PRIVATE_NEXTJS_INTERNALS_TREE
  if (url === jetzt) {
    if (art === 'push') return
    const bisher = window.history.state?.jetnityWorkspace
    const bisherHinweis = historyHinweisLesen(reiseId)
    const bisherEltern = bisher && typeof bisher === 'object' && 'elternUrl' in bisher && typeof bisher.elternUrl === 'string' ? bisher.elternUrl : null
    if (hinweisGleich(bisherHinweis, hinweis) && bisherEltern === (elternUrl ?? null)) return
    window.history.replaceState(stand, '', url)
    return
  }
  if (art === 'push') window.history.pushState(stand, '', url)
  else window.history.replaceState(stand, '', url)
}

type RouteRueckkehr = { art: 'tag' | 'punkt'; id: string } | { art: 'kante'; id: string; tagId?: string }

type TripWorkspaceProps = {
  reise: Trip
  quelle: TripSource
  onReiseGespeichert?: (graph: Trip) => void
  ohneTag?: TripItem[]
  onVerbindungAnlegen?: (values: MobilityManuellEingabe) => Promise<string | null>
  onPunktBearbeiten?: (original: TripItem, change: PlanAenderung) => Promise<string | null>
  onPunktAnlegen: (tagId: string, eingabe: PlanpunktFormular) => Promise<string | null>
  onPunktEntfernen: (tagId: string, punktId: string) => Promise<string | null>
  kopfzeile?: React.ReactNode
  reiseoptionen?: React.ReactNode
  hinweis?: React.ReactNode
  aenderung?: React.ReactNode
  /**
   * Die Assistant-Fläche. Ohne diese Prop gibt es keinen Reisebegleiter und
   * keinen Knopf dafür – der Gast-Arbeitsbereich lässt sie aus.
   */
  begleiter?: React.ReactNode
  flugsuche?: React.ReactNode
  hotelsuche?: React.ReactNode
  aktivitaetensuche?: React.ReactNode
  mobilitaetssuche?: React.ReactNode
  onBuchungsstatus?: (itemId: string, gebucht: boolean) => Promise<string | null>
  onFlugRouteManuell?: (itemId: string, segments: FlugSegmentManuell[]) => Promise<string | null>
  onUnterkunftZeitraum?: (itemId: string, startsOn: string, endsOn: string) => Promise<string | null>
  onReadinessSetzen?: (eingabe: {
    clientRef: string
    kind: ReadinessKind
    userStatus: ReadinessUserStatus
    countryCode: string | null
    tripItemId: string | null
    title: string | null
  }) => Promise<string | null>
  onReadinessEntfernen?: (clientRef: string) => Promise<string | null>
  onReadinessAktualisieren?: () => Promise<ReadinessAktualisierung>
  /** Unveränderte Server-Reise. Die eigene Vorbereitung und die Traveller-Karten beobachten sie. */
  readinessKanonischeReise?: Trip
  onTravellerSetzen?: (eingabe: {
    clientRef: string
    label: string | null
    residenceCountryCode: string | null
    citizenships: Array<{ clientRef?: string; countryCode: string }>
    documents: Array<{
      clientRef?: string
      documentType: TravellerDocumentType
      issuingCountryCode: string | null
      expiresOn: string | null
      citizenshipClientRef: string | null
    }>
  }) => Promise<string | null>
  onTravellerEntfernen?: (clientRef: string) => Promise<string | null>
  onTravellerEntwurfAenderung?: () => void
  officialPilot?: React.ReactNode
  registryUebernahme?: React.ReactNode
  registrySteuerung?: (steuerung: TripTravellerIntakeSteuerung) => React.ReactNode
  onGuestGraphUebernehmen?: (reise: Trip) => void
  officialEvaluations?: OfficialEvaluation[]
  safetyEvaluations?: SafetyEvaluation[]
  seasonalEvaluations?: SeasonalEvaluation[]
  /** Nur für die interne Prüfseite: öffnet die vorbereiteten Anbieterflächen im Detail statt «Organisieren». */
  sucheImDetail?: boolean
  /**
   * Nur für interne Audits: startet mit einem Gap, nicht mit der Suche.
   * Der Produktweg lässt den Parameter weg.
   */
  anfangsBereich?: Arbeitsbereich
}

function sucheMitTag(
  knoten: React.ReactNode,
  tagId: string,
  onTagWechseln: (id: string) => void,
  sichtbar?: boolean,
) {
  if (!React.isValidElement(knoten)) return knoten
  return React.cloneElement(
    knoten as React.ReactElement<{ tagId?: string; onTagWechseln?: (id: string) => void; sichtbar?: boolean }>,
    { tagId, onTagWechseln, ...(sichtbar === undefined ? {} : { sichtbar }) },
  )
}

function setzeInert(el: HTMLElement | null, verborgen: boolean) {
  if (!el) return
  if (verborgen) el.setAttribute('inert', '')
  else el.removeAttribute('inert')
}

function FlaecheHuelle({
  name,
  verborgen,
  sichtbarKlasse,
  children,
}: {
  name: string
  verborgen: boolean
  sichtbarKlasse?: string
  children: React.ReactNode
}) {
  return (
    <div
      data-arbeitsbereich={name}
      hidden={verborgen}
      className={bereichDarstellungKlasse(verborgen, sichtbarKlasse)}
      ref={(el) => setzeInert(el, verborgen)}
    >
      {children}
    </div>
  )
}

export default function TripWorkspace({
  reise,
  quelle,
  onReiseGespeichert,
  ohneTag = [],
  onPunktAnlegen,
  onPunktBearbeiten,
  onVerbindungAnlegen,
  onPunktEntfernen,
  kopfzeile,
  reiseoptionen,
  hinweis,
  aenderung,
  begleiter,
  flugsuche,
  hotelsuche,
  aktivitaetensuche,
  mobilitaetssuche,
  onBuchungsstatus,
  onUnterkunftZeitraum,
  onFlugRouteManuell,
  onReadinessSetzen,
  onReadinessEntfernen,
  onReadinessAktualisieren,
  readinessKanonischeReise,
  onTravellerSetzen,
  onTravellerEntfernen,
  onTravellerEntwurfAenderung,
  registryUebernahme,
  registrySteuerung,
  onGuestGraphUebernehmen,
  officialPilot: geliefertesOfficialPilot,
  officialEvaluations: gelieferteOfficialEvaluations,
  safetyEvaluations,
  seasonalEvaluations,
  sucheImDetail = false,
  anfangsBereich,
}: TripWorkspaceProps) {
  const shell = useWorkspaceShell()
  const kompakt = React.useSyncExternalStore(
    kompakteAnsichtAbonnieren,
    kompakteAnsichtLesen,
    () => true,
  )
  const weit = React.useSyncExternalStore(weiteAnsichtAbonnieren, weiteAnsichtLesen, () => false)
  const eigeneSteuerung = usePersonalPreparationLifecycle({
    tripId: reise.id,
    reise,
    kanonisch: readinessKanonischeReise,
    seam: quelle === 'account' ? 'account' : 'guest',
    onSetzen: onReadinessSetzen,
    onEntfernen: onReadinessEntfernen,
    onAktualisieren: onReadinessAktualisieren,
  })
  const travellerSteuerung = useTripTravellerSnapshotLifecycle({
    tripId: reise.id,
    reise,
    kanonisch: readinessKanonischeReise,
    seam: quelle === 'account' ? 'account' : 'guest',
    onSetzen: onTravellerSetzen,
    onEntfernen: onTravellerEntfernen,
    onAktualisieren: onReadinessAktualisieren,
    onGuestGraphUebernehmen,
    onEntwurfAenderung: onTravellerEntwurfAenderung,
  })
  const entwurfOffen = travellerDraftBlocksOfficial(reise, travellerSteuerung)
  const officialEvaluations = entwurfOffen ? undefined : gelieferteOfficialEvaluations
  const officialPilot = entwurfOffen
    ? <p role="status" data-official-draft-blocked className="text-sm leading-6 text-ink-900">{officialTravellerDraftMessage}</p>
    : geliefertesOfficialPilot
  const registryKnoten = registrySteuerung
    ? registrySteuerung(travellerSteuerung.intake)
    : React.isValidElement(registryUebernahme)
      ? React.cloneElement(registryUebernahme as React.ReactElement<{ steuerung?: TripTravellerIntakeSteuerung; tripId?: string }>, {
          steuerung: travellerSteuerung.intake,
          tripId: reise.id,
        })
      : registryUebernahme

  const [modus, setModus] = React.useState<WorkspaceModus>(() => modusAusAnfangsBereich(anfangsBereich))
  const [modusBereit, setModusBereit] = React.useState(false)
  const navigationBereitRef = React.useRef(false)
  const [historyEltern, setHistoryEltern] = React.useState<WorkspaceModus | null>(null)
  type SchrittRueckkehr = { reiseId: string; knopf: string; fund?: string; weitere: boolean }
  const schrittAusloeser = React.useRef<SchrittRueckkehr | null>(null)
  const [schrittRueckkehr, setSchrittRueckkehr] = React.useState<SchrittRueckkehr | null>(null)
  /** «Selbst eintragen» aus der Übersicht: öffnet im Reiseplan den Editor mit den bekannten Angaben, genau einmal. */
  const [eintragAnfrage, setEintragAnfrage] = React.useState<{ nummer: number; vorgabe: EintragVorgabe } | null>(null)
  const anfrageNummerRef = React.useRef(0)
  const anfrageUebernommen = React.useCallback(() => setEintragAnfrage(null), [])
  const planAktionenRef = React.useRef<PlanAktionen>(null)
  /** Nach dem Anlegen eines Flugs öffnet sein Detail gleich die Angaben zu Flughäfen und Zeiten. */
  const [flugrouteFuer, setFlugrouteFuer] = React.useState<{ itemId: string; anfrage: FlugrouteAnfrage } | null>(null)
  const [detailEntwurf, setDetailEntwurf] = React.useState(false)
  const [aenderungBereich, setAenderungBereich] = React.useState<AenderungBereich | undefined>()
  const backAusstehendRef = React.useRef(false)
  const rueckkehrFokussiertRef = React.useRef(false)
  const rueckkehrHaltRef = React.useRef<(() => void) | null>(null)
  const rueckkehrSichtHaltenRef = React.useRef<(knopf: HTMLElement, reiseId: string) => void>(() => {})
  const rueckkehrHaltBeenden = () => {
    rueckkehrHaltRef.current?.()
    rueckkehrHaltRef.current = null
  }
  const [offeneBereiche, setOffeneBereiche] = React.useState<ReadonlySet<PreparationBereichId>>(
    () => new Set(PREPARATION_BEREICHE.map((bereich) => bereich.id)),
  )
  const [preparationAnfrage, setPreparationAnfrage] = React.useState(0)
  const modusTastaturRef = React.useRef(false)
  const vorherModusRef = React.useRef(modus)
  const letzterBereichRef = React.useRef(modus.bereich)
  const [auswahl, setAuswahl] = React.useState<WorkspaceDetailAuswahl>(() =>
    detailAuswahlAusBereich(anfangsBereich),
  )
  const [bestandBesucht, setBestandBesucht] = React.useState<ReadonlySet<DetailDomain>>(() => {
    const start = detailAuswahlAusBereich(anfangsBereich)
    return start.art === 'gap' ? new Set([start.domain]) : new Set()
  })
  const [sucheBesucht, setSucheBesucht] = React.useState<ReadonlySet<DetailDomain>>(new Set())
  const [aktiverTag, setAktiverTag] = React.useState(reise.days[0]?.id ?? '')
  const [auswahlHinweis, setAuswahlHinweis] = React.useState<Hinweis | null>(null)
  const hinweisRef = React.useRef<Hinweis | null>(null)
  const reiseIdRef = React.useRef(reise.id)
  const [routeBetont, setRouteBetont] = React.useState(false)
  const [kanteUnlesbar, setKanteUnlesbar] = React.useState(false)
  const kanteUnlesbarRef = React.useRef(false)
  const [routeFokus, setRouteFokus] = React.useState(0)
  const [u1bAnordnung, setU1bAnordnung] = React.useState<U1bAnordnung>('schmal')
  const [wurzelSchrift, setWurzelSchrift] = React.useState(16)
  const planTagRef = React.useRef('')
  const planGesehenRef = React.useRef(false)
  const anordnungBisherRef = React.useRef<U1bAnordnung | null>(null)
  const breitRef = React.useRef(false)
  const [editorAktiv, setEditorAktiv] = React.useState(false)
  /** Fläche über der Karte für «Ort hinzufügen». Solange sie belegt ist, nimmt die Karte keinen Fokus an. */
  const [kartenFlaeche, setKartenFlaeche] = React.useState<HTMLElement | null>(null)
  const [karteBelegt, setKarteBelegt] = React.useState(false)
  const routeLageRef = React.useRef({ top: 0, windowY: 0, streifenLeft: 0, erfasst: false })
  const routeRueckAnkerRef = React.useRef<RouteRueckkehr | null>(null)
  const splitRef = React.useRef<HTMLDivElement>(null)
  const mainRef = React.useRef<HTMLElement>(null)
  // Rahmen von Übersicht und Reiseplan (DESIGN_SYSTEM.md 6.34): eine Karte, eine Tagesnavigation.
  const [kartenMeldung, setKartenMeldung] = React.useState<KartenMeldung | null>(null)
  const [breit, setBreit] = React.useState(false)
  /** Einspaltig: für welchen Stand die Karte statt des Plans gezeigt wird. Ein geöffneter Eintrag schliesst sie. */
  const [karteFuer, setKarteFuer] = React.useState<string | null>(null)
  const [bereiche, setBereiche] = React.useState<Partial<Record<ReiseBereich, boolean>>>({})
  const [bereichZiel, setBereichZiel] = React.useState<{ bereich: ReiseBereich; nummer: number } | null>(null)
  const tagWahlRef = React.useRef<((id: string) => void) | null>(null)
  const tagSprungRef = React.useRef(false)
  const scrollLageRef = React.useRef<number | 'plan'>(0)
  const karteMoeglich = useKarteMoeglich(reise)
  const setHinweisBeide = React.useCallback((wert: Hinweis | null) => {
    hinweisRef.current = wert
    setAuswahlHinweis((bisher) => hinweisGleich(bisher, wert) ? bisher : wert)
  }, [])
  const [aenderungOffen, setAenderungOffen] = React.useState(false)
  const [aenderungBereit, setAenderungBereit] = React.useState(!kompakt)
  const aenderungKnopfRef = React.useRef<HTMLButtonElement>(null)
  const aenderungFeldRef = React.useRef<HTMLDivElement>(null)
  const [begleiterOffen, setBegleiterOffen] = React.useState(false)
  // Erst beim ersten Öffnen eingehängt – auf jedem Gerät. Eine Fläche, die
  // nicht gemountet ist, kann keinen Effekt und keinen Aufruf auslösen.
  const [begleiterBereit, setBegleiterBereit] = React.useState(false)
  const begleiterKnopfRef = React.useRef<HTMLButtonElement>(null)
  const begleiterFeldRef = React.useRef<HTMLDivElement>(null)
  const detailFokusRef = React.useRef<HTMLButtonElement>(null)
  const letzterAusloeserRef = React.useRef<HTMLElement | null>(null)
  const verbindungsAusloeserRef = React.useRef<{
    reiseId: string
    tagId: string | null
    kanteId: string
    occurrenceKey: string
  } | null>(null)
  const vorherOffenRef = React.useRef(false)
  const arbeitRef = React.useRef<HTMLDivElement | null>(null)
  const sucheTastaturRef = React.useRef(false)
  const vorherSucheRef = React.useRef(false)
  const oeffnungsArbeitRef = React.useRef<{ rahmen: number; timeout: number } | null>(null)

  const oeffnungsArbeitBeenden = () => {
    const arbeit = oeffnungsArbeitRef.current
    if (!arbeit) return
    window.cancelAnimationFrame(arbeit.rahmen)
    window.clearTimeout(arbeit.timeout)
    oeffnungsArbeitRef.current = null
  }

  const ungeplantePunkte = ohneTag.length > 0 ? ohneTag : reise.ohneTag
  const bereinigt = detailBereinigen(auswahl, reise, ungeplantePunkte)
  const planItemGewaehlt = modus.ansicht === 'plan' && bereinigt.art === 'item'
  const detailOffen = modusBereit && planItemGewaehlt && !(routeBetont && u1bAnordnung === 'schmal')
  const gewaehlterPunktId = bereinigt.art === 'item' ? bereinigt.itemId : undefined

  React.useEffect(() => {
    if (!kompakt) setAenderungBereit(true)
  }, [kompakt])

  React.useEffect(() => () => rueckkehrHaltBeenden(), [])

  React.useLayoutEffect(() => {
    if (!modusBereit) return
    const oeffnet = detailOffen && !vorherOffenRef.current
    const schliesst = !detailOffen && vorherOffenRef.current

    if (schliesst) {
      oeffnungsArbeitBeenden()
      const ausloeser = letzterAusloeserRef.current
      rueckkehrFokussiertRef.current = false
        if (ausloeser?.isConnected && !ausloeser.closest('[hidden], [inert]') && ausloeser.getClientRects().length > 0) {
        ausloeser.focus({ preventScroll: routeBetont })
        rueckkehrFokussiertRef.current = true
      } else {
        const bereich = letzterBereichRef.current
        const knopf = bereich
          ? document.querySelector(`[data-workspace-domain-nav] button[data-bereich="${bereich}"]`)
          : null
        const ziel = knopf instanceof HTMLElement && !knopf.closest('[hidden], [inert]')
          ? knopf : document.querySelector('[data-workspace-modus-heading]')
        if (ziel instanceof HTMLElement && darfFokussieren(ziel)) {
          ziel.focus({ preventScroll: true })
          arbeitsflaecheZeigen(ziel)
          rueckkehrFokussiertRef.current = true
        }
      }
    }

    if (oeffnet) {
      oeffnungsArbeitBeenden()
      if (darfFokussieren(detailFokusRef.current)) detailFokusRef.current.focus({ preventScroll: true })
      const rahmen = window.requestAnimationFrame(() => {
        const heading = document.querySelector('[data-workspace-detail] h2')
        if (heading instanceof HTMLElement) arbeitsflaecheZeigen(heading)
      })
      oeffnungsArbeitRef.current = { rahmen, timeout: 0 }
    }

    vorherOffenRef.current = detailOffen
    letzterBereichRef.current = modus.bereich
    return () => {
      oeffnungsArbeitBeenden()
    }
  }, [detailOffen, modus.bereich, modusBereit, routeBetont])

  const merkeAusloeser = () => {
    const aktiv = document.activeElement
    letzterAusloeserRef.current = aktiv instanceof HTMLElement ? aktiv : null
  }

  const bereichOffenSetzen = React.useCallback((id: PreparationBereichId, offen: boolean) => {
    setOffeneBereiche((bisher) => {
      if (bisher.has(id) === offen) return bisher
      const next = new Set(bisher)
      if (offen) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])

  const navigationAnwenden = React.useCallback((gelesen: WorkspaceModus, zielFokussieren: boolean, detailErhalten = false) => {
    const naechster = modusFuerReise(gelesen, reise, ungeplantePunkte)
    const elternUrl = historyElternLesen(reise.id)
    setHistoryEltern(elternUrl ? modusAusQuery(new URL(elternUrl, window.location.href).searchParams) : null)
    setModus((bisher) => modusUrl('/', bisher) === modusUrl('/', naechster) ? bisher : { ...naechster, urlAnpassen: false })
    const detail = auswahlAusModus(naechster)
    setAuswahl((bisher) => {
      if (detailErhalten && ((bisher.art === 'gap' && detail.art === 'gap' && bisher.domain === detail.domain) ||
        (bisher.art === 'item' && detail.art === 'item' && bisher.itemId === detail.itemId))) return bisher
      return bisher.art === 'keine' && detail.art === 'keine' ? bisher : detail
    })
    if (naechster.ansicht === 'plan') {
      if (naechster.tagId && reise.days.some((tag) => tag.id === naechster.tagId)) setAktiverTag(naechster.tagId)
      else if (naechster.tagId) setAktiverTag('')
      else setAktiverTag((bisher) => reise.days.some((tag) => tag.id === bisher) ? bisher : '')
    }
    const domain = detailDomainVon(detail, reise, ungeplantePunkte)
    setBestandBesucht((bisher) => besuchteDomainsErweitern(bisher, domain))
    if (zielFokussieren && naechster.preparationZiel) {
      bereichOffenSetzen(naechster.preparationZiel.bereich, true)
      setPreparationAnfrage((bisher) => bisher + 1)
    }
  }, [reise, ungeplantePunkte, bereichOffenSetzen])

  /** `herkunft-behalten`: Ein Reiterwechsel ersetzt die Ansicht, der Rückweg bleibt derselbe. */
  const modusSetzen = React.useCallback((naechster: WorkspaceModus, art: 'push' | 'replace', child: boolean | 'herkunft-behalten' = false) => {
    const validiert = modusFuerReise(naechster, reise, ungeplantePunkte)
    historieSchreiben(reise.id, validiert, art, child === 'herkunft-behalten' ? 'canonical' : child ? 'child' : 'root', hinweisRef.current)
    navigationAnwenden(validiert, true)
  }, [reise, ungeplantePunkte, navigationAnwenden])

  const oeffneGap = (domain: DetailDomain) => {
    verbindungsAusloeserRef.current = null
    merkeAusloeser()
    modusTastaturRef.current = false
    modusSetzen({ ansicht: 'organisieren', bereich: null, kategorie: kategorieFuerBereich(domain), urlAnpassen: false }, 'push', true)
  }

  const routeLageMerken = (ziel?: EventTarget | null) => {
    const route = document.querySelector('[data-u1b-route]')
    const aktiv = ziel instanceof Node ? ziel : document.activeElement
    if (!(route instanceof HTMLElement) || route.getClientRects().length === 0 || route.closest('[hidden], [inert]')) return
    if (!(aktiv instanceof Node) || !route.contains(aktiv)) return
    const streifen = aktiv instanceof Element ? aktiv.closest('[data-plan-tag-streifen]') : null
    routeLageRef.current = {
      top: route.scrollTop,
      windowY: window.scrollY,
      streifenLeft: streifen instanceof HTMLElement ? streifen.scrollLeft : 0,
      erfasst: true,
    }
  }

  function chipImStreifenZeigen(knopf: HTMLElement) {
    const streifen = knopf.closest<HTMLElement>('[data-plan-tag-streifen]')
    if (!streifen) return
    const flaeche = streifen.getBoundingClientRect()
    const chip = knopf.getBoundingClientRect()
    if (chip.width <= 0 || flaeche.width <= 0) return
    if (chip.left < flaeche.left) streifen.scrollLeft -= flaeche.left - chip.left
    else if (chip.right > flaeche.right) streifen.scrollLeft += chip.right - flaeche.right
  }

  function untereAbdeckung(): number {
    const kandidaten = [
      document.querySelector('header'),
      ...document.querySelectorAll('[data-workspace-mode-nav]'),
      document.querySelector('nav[aria-label="Reise"]'),
    ]
    let kante = window.innerHeight
    for (const el of kandidaten) {
      const band = bandVon(el)
      if (!band || band.top < window.innerHeight * 0.5) continue
      kante = Math.min(kante, band.top)
    }
    return kante
  }

  const rueckkehrSichtHalten = (knopf: HTMLElement, reiseId: string) => {
    rueckkehrHaltBeenden()
    let aktiv = true
    let rahmen = 0
    let sicher = 0
    let bewegt = false
    let ruhe = 0
    let ruheLage = 0
    let ruheY = window.scrollY
    let letzteY = window.scrollY
    let startY = window.scrollY
    const begonnen = performance.now()
    const wurzel = document.querySelector('[data-workspace-premium]')
    if (wurzel instanceof HTMLElement) wurzel.setAttribute('data-rueckkehr-sicht-halten', '')
    const zeigen = () => {
      rueckkehrKnopfVollZeigen(knopf, abdeckungUnten(), untereAbdeckung())
    }
    const lageFertig = () => document.activeElement === knopf
      && rueckkehrKnopfLageFertig(knopf, abdeckungUnten(), untereAbdeckung())
    const gleiten = () => getComputedStyle(document.documentElement).scrollBehavior === 'smooth'
    const scrollendeFehlt = !('onscrollend' in window)
    const merken = () => {
      if (window.scrollY !== letzteY) {
        letzteY = window.scrollY
        ruhe = 0
        ruheLage = 0
      }
      if (window.scrollY !== startY) bewegt = true
    }
    const beenden = () => {
      if (!aktiv) return
      aktiv = false
      window.clearTimeout(sicher)
      window.cancelAnimationFrame(rahmen)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('scrollend', onScrollEnd)
      window.removeEventListener('wheel', beenden)
      window.removeEventListener('touchstart', beenden)
      window.removeEventListener('pointerdown', beenden)
      window.removeEventListener('keydown', beenden)
      if (wurzel instanceof HTMLElement) wurzel.removeAttribute('data-rueckkehr-sicht-halten')
      if (rueckkehrHaltRef.current === beenden) rueckkehrHaltRef.current = null
    }
    const sicherheit = () => {
      if (!aktiv) return
      if (performance.now() - begonnen < RUECKKEHR_SICHERHEIT_MS) return
      beenden()
    }
    const verlassen = () => reiseIdRef.current !== reiseId || !knopf.isConnected || document.activeElement !== knopf
    const planen = () => {
      if (!aktiv) return
      window.cancelAnimationFrame(rahmen)
      rahmen = window.requestAnimationFrame(tick)
    }
    const onScroll = () => {
      if (!aktiv) return
      if (verlassen()) {
        beenden()
        return
      }
      merken()
      zeigen()
    }
    const onScrollEnd = () => {
      if (!aktiv) return
      if (verlassen()) {
        beenden()
        return
      }
      merken()
      zeigen()
      ruhe = 0
      ruheLage = 0
      // Der erste Scrollabschluss kann vor der späteren History-Wiederherstellung liegen.
      if ((gleiten() && !bewegt) || !lageFertig()) {
        planen()
        return
      }
      const lage = window.scrollY
      window.cancelAnimationFrame(rahmen)
      rahmen = window.requestAnimationFrame(() => {
        if (!aktiv) return
        if (verlassen()) {
          beenden()
          return
        }
        sicherheit()
        if (!aktiv) return
        merken()
        zeigen()
        if (lageFertig() && window.scrollY === lage && (!gleiten() || bewegt)) beenden()
        else planen()
      })
    }
    const tick = () => {
      if (!aktiv) return
      if (verlassen()) {
        beenden()
        return
      }
      sicherheit()
      if (!aktiv) return
      merken()
      zeigen()
      // Ohne gleitende Wiederherstellung endet die Korrektur, sobald die erreichbare Lage stabil bleibt.
      if (!gleiten() && lageFertig() && (bewegt || window.scrollY === startY)) {
        beenden()
        return
      }
      // Ohne Positionsänderung muss kein scrollend eintreten. Die Rückkehr endet trotzdem, sobald sie ruhig bleibt.
      // Die spätere History-Wiederherstellung beginnt gemessen innerhalb weniger Frames; die Schleife bleibt bis dahin aktiv.
      if (gleiten() && !bewegt && lageFertig() && window.scrollY === startY) {
        ruhe += 1
        if (ruhe >= RUECKKEHR_RUHE_RAHMEN) {
          beenden()
          return
        }
      } else {
        ruhe = 0
      }
      if (gleiten() && bewegt && lageFertig() && scrollendeFehlt) {
        const lage = window.scrollY
        rahmen = window.requestAnimationFrame(() => {
          if (!aktiv) return
          if (verlassen()) {
            beenden()
            return
          }
          sicherheit()
          if (!aktiv) return
          merken()
          zeigen()
          if (lageFertig() && window.scrollY === lage) beenden()
          else planen()
        })
        return
      }
      // Ist scrollend unterstützt, bleibt der reguläre Abschluss der Scrollabschluss.
      // Bleibt das Ereignis aus, gilt ein einzelner stabiler Frame nicht als Ende der History-Wiederherstellung.
      if (gleiten() && bewegt && lageFertig()) {
        if (window.scrollY === ruheY) ruheLage += 1
        else {
          ruheY = window.scrollY
          ruheLage = 1
        }
        if (ruheLage >= RUECKKEHR_RUHE_RAHMEN) {
          beenden()
          return
        }
      } else {
        ruheLage = 0
        ruheY = window.scrollY
      }
      planen()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scrollend', onScrollEnd)
    window.addEventListener('wheel', beenden, { passive: true })
    window.addEventListener('touchstart', beenden, { passive: true })
    window.addEventListener('pointerdown', beenden)
    window.addEventListener('keydown', beenden)
    rueckkehrHaltRef.current = beenden
    zeigen()
    startY = window.scrollY
    ruheY = startY
    letzteY = startY
    sicher = window.setTimeout(beenden, RUECKKEHR_SICHERHEIT_MS)
    rahmen = window.requestAnimationFrame(tick)
  }

  React.useLayoutEffect(() => {
    rueckkehrSichtHaltenRef.current = rueckkehrSichtHalten
  })

  function zielFrei(el: HTMLElement): boolean {
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return false
    const oben = abdeckungUnten() + 1
    const unten = untereAbdeckung() - 1
    if (rect.top < oben || rect.bottom > unten) return false
    if (rect.left < -1 || rect.right > window.innerWidth + 1) return false
    const streifen = el.closest('[data-plan-tag-streifen]')
    if (streifen instanceof HTMLElement) {
      const flaeche = streifen.getBoundingClientRect()
      if (rect.left < flaeche.left - 1 || rect.right > flaeche.right + 1) return false
    }
    const treffer = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    return treffer === el || (treffer instanceof Node && el.contains(treffer))
  }

  function zielInSicht(el: HTMLElement) {
    chipImStreifenZeigen(el)
    if (zielFrei(el)) return
    const rect = el.getBoundingClientRect()
    const oben = abdeckungUnten() + 8
    const unten = untereAbdeckung() - 8
    const delta = rect.height > unten - oben || rect.top < oben ? rect.top - oben : rect.bottom - unten
    window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: 'instant' })
    chipImStreifenZeigen(el)
  }

  const laufTagIds = (el: HTMLElement): readonly string[] => {
    const roh = el.getAttribute('data-u1c-tag-ids')
    if (!roh) return []
    try {
      const wert: unknown = JSON.parse(roh)
      if (!Array.isArray(wert) || wert.some((eintrag) => typeof eintrag !== 'string')) return []
      return wert
    } catch {
      return []
    }
  }

  const routeZiel = (anker: RouteRueckkehr | null) => {
    const route = document.querySelector('[data-u1b-route]')
    if (!(route instanceof HTMLElement)) return null
    if (anker?.art === 'kante') {
      const gleich = Array.from(route.querySelectorAll<HTMLElement>('[data-u1c-kante-id]'))
        .filter(el => el.dataset.u1cKanteId === anker.id && darfFokussieren(el))
      const kante = gleich.find(el => el.dataset.u1cRueckTag === anker.tagId) ?? gleich[0]
      if (kante) return kante
    }
    const kanteKnopf = route.querySelector<HTMLElement>('[data-u1c-kante][aria-pressed="true"]')
    if (darfFokussieren(kanteKnopf)) return kanteKnopf
    if (anker?.art === 'tag') {
      const lauf = [...route.querySelectorAll<HTMLElement>('[data-u1c-lauf]')].find((el) => (
        laufTagIds(el).some((id) => id === anker.id) && darfFokussieren(el)
      ))
      if (lauf) return lauf
      const knopf = [...route.querySelectorAll<HTMLElement>('[data-timeline-tag]'), ...document.querySelectorAll<HTMLElement>('[data-reise-tag]')]
        .find((el) => (el.dataset.timelineTag ?? el.dataset.reiseTag) === anker.id && darfFokussieren(el))
      if (knopf) return knopf
    }
    if (anker?.art === 'punkt') {
      const punkt = route.querySelector<HTMLElement>(`[data-plan-punkt="${CSS.escape(anker.id)}"] button`)
      if (darfFokussieren(punkt)) return punkt
    }
    return darfFokussieren(route) ? route : null
  }

  const routeZeigen = () => {
    const punkt = bereinigt.art === 'item' ? itemInReise(reise, ungeplantePunkte, bereinigt.itemId) : null
    const anker = punkt
      ? (punkt.dayId && reise.days.some((tag) => tag.id === punkt.dayId) ? { art: 'tag' as const, id: punkt.dayId } : { art: 'punkt' as const, id: punkt.id })
      : (modus.tagId && reise.days.some((tag) => tag.id === modus.tagId) ? { art: 'tag' as const, id: modus.tagId } : null)
    routeRueckAnkerRef.current = modus.kanteId
      ? { art: 'kante', id: modus.kanteId, tagId: modus.tagId }
      : anker
    if (modus.ansicht === 'plan' && (modus.tagId || modus.kanteId || modus.itemId)) {
      modusSetzen({ ansicht: 'plan', bereich: null, urlAnpassen: false }, 'push')
    }
    setRouteBetont(true)
    setRouteFokus((stand) => stand + 1)
  }

  React.useLayoutEffect(() => {
    if (!routeBetont) return
    const lage = routeLageRef.current
    const anker = routeRueckAnkerRef.current
    const zeigen = () => {
      const schmal = u1bAnordnung === 'schmal'
      if (schmal && lage.erfasst) {
        const flaeche = document.querySelector('[data-u1b-route]')
        if (flaeche instanceof HTMLElement) flaeche.scrollTop = lage.top
        window.scrollTo({ top: lage.windowY, behavior: 'instant' })
      }
      const knopf = routeZiel(anker)
      const route = document.querySelector('[data-u1b-route]')
      const ziel = knopf && anker && knopf !== route ? knopf : (route instanceof HTMLElement && darfFokussieren(route) ? route : knopf)
      if (ziel) ziel.focus({ preventScroll: true })
      if (!(ziel instanceof HTMLElement) || ziel === route) return
      const streifen = ziel.closest('[data-plan-tag-streifen]')
      if (schmal && lage.erfasst && streifen instanceof HTMLElement) streifen.scrollLeft = lage.streifenLeft
      if (!zielFrei(ziel)) zielInSicht(ziel)
    }
    zeigen()
    const rahmen = window.requestAnimationFrame(zeigen)
    return () => window.cancelAnimationFrame(rahmen)
  }, [routeBetont, routeFokus, u1bAnordnung, wurzelSchrift])

  React.useLayoutEffect(() => {
    if (u1bAnordnung !== 'schmal' || routeBetont || modus.ansicht !== 'plan') return
    const ziel = document.querySelector<HTMLElement>('[data-u1b-zur-route]')
    // Im Ablauf bleibt alles stehen; es gibt nichts, wohin der Fokus nachgezogen werden müsste.
    if (!darfFokussieren(ziel) || document.querySelector('[data-plan-ablauf]')) return
    const aktiv = document.activeElement
    if (aktiv instanceof HTMLElement && aktiv !== document.body && darfFokussieren(aktiv)) return
    ziel.focus({ preventScroll: true })
  }, [u1bAnordnung, routeBetont, modus.ansicht, modus.tagId, modus.kanteId, kanteUnlesbar])

  React.useLayoutEffect(() => {
    if (!routeBetont) return
    const anker = routeRueckAnkerRef.current
    if (anker?.art !== 'tag' || reise.days.some((tag) => tag.id === anker.id)) return
    routeRueckAnkerRef.current = null
    const route = document.querySelector('[data-u1b-route]')
    if (route instanceof HTMLElement && darfFokussieren(route)) route.focus({ preventScroll: true })
  }, [reise, routeBetont])

  const oeffneItem = (itemId: string, { flugroute, ersetzen = false }: PunktOeffnen = {}) => {
    if (!itemInReise(reise, ungeplantePunkte, itemId)) return
    if (flugroute) anfrageNummerRef.current += 1
    setFlugrouteFuer(flugroute ? { itemId, anfrage: { ...flugroute, nummer: anfrageNummerRef.current } } : null)
    if (document.activeElement instanceof Node) routeLageMerken(document.activeElement)
    setRouteBetont(false)
    setHinweisBeide(null)
    merkeAusloeser()
    modusTastaturRef.current = false
    const naechster = { ansicht: 'plan' as const, bereich: null, itemId, urlAnpassen: false as const }
    const validiert = modusFuerReise(naechster, reise, ungeplantePunkte)
    if (modusUrl(window.location.href, validiert) === aktuelleAdresse()) {
      historieSchreiben(reise.id, validiert, 'replace', 'canonical', null)
      return
    }
    if (ersetzen) {
      // Der eben angelegte Eintrag tritt an die Stelle seines Formulars; der Weg zurück bleibt derselbe.
      historieSchreiben(reise.id, validiert, 'replace', 'canonical', null)
      navigationAnwenden(validiert, true)
      return
    }
    modusSetzen(naechster, 'push', true)
  }

  const schliessen = React.useCallback(() => {
    if (backAusstehendRef.current) return
    if (historyElternLesen(reise.id)) {
      backAusstehendRef.current = true
      window.history.back()
      return
    }
    modusTastaturRef.current = true
    modusSetzen(detailElternModus(modusFuerReise(modus, reise, ungeplantePunkte)), 'replace')
  }, [reise, modus, ungeplantePunkte, modusSetzen])

  const rueckkehr: WorkspaceRueckkehr = modus.ansicht === 'plan' && bereinigt.art === 'item'
    ? { label: 'Zur Route', ausfuehren: routeZeigen }
    : {
      label: historyEltern?.ansicht === 'uebersicht' ? 'Zur Übersicht'
        : historyEltern?.ansicht === 'vorbereitung' ? 'Zur Vorbereitung'
          : historyEltern?.ansicht === 'einreise' ? 'Zur Einreise'
            : historyEltern?.ansicht === 'plan' || bereinigt.art === 'item' ? 'Zum Reiseplan' : 'Zu «Organisieren»',
      ausfuehren: schliessen,
    }

  /** Erst zurück zum Tag, dann löschen: Sonst meldet die Adresse den gelöschten Eintrag als verschwunden. */
  const eintragLoeschen = (punkt: TripItem) => {
    const loeschen = () => window.requestAnimationFrame(() => planAktionenRef.current?.loeschen(punkt))
    if (historyEltern?.ansicht === 'plan' && historyElternLesen(reise.id)) {
      window.addEventListener('popstate', loeschen, { once: true })
      schliessen()
      return
    }
    const eltern = detailElternModus(modusFuerReise(modus, reise, ungeplantePunkte))
    historieSchreiben(reise.id, eltern, 'replace', 'canonical', null)
    navigationAnwenden(eltern, true)
    loeschen()
  }

  const tagWechseln = (tagId: string) => {
    if (!reise.days.some((tag) => tag.id === tagId)) return
    if (document.activeElement instanceof Node) routeLageMerken(document.activeElement)
    setRouteBetont(false)
    kanteUnlesbarRef.current = false
    setKanteUnlesbar(false)
    setHinweisBeide(null)
    setAktiverTag(tagId)
    if (modus.ansicht !== 'plan') return
    const naechster = { ansicht: 'plan' as const, bereich: null, tagId, urlAnpassen: false as const }
    const validiert = modusFuerReise(naechster, reise, ungeplantePunkte)
    if (modusUrl(window.location.href, validiert) === aktuelleAdresse()) {
      historieSchreiben(reise.id, validiert, 'replace', 'canonical', null)
      return
    }
    modusSetzen(naechster, 'push')
  }

  const kanteWechseln = (kanteId: string, tagId: string) => {
    if (!reise.days.some((tag) => tag.id === tagId)) return
    if (document.activeElement instanceof Node) routeLageMerken(document.activeElement)
    setRouteBetont(false)
    kanteUnlesbarRef.current = false
    setKanteUnlesbar(false)
    setHinweisBeide(null)
    setAktiverTag(tagId)
    if (modus.ansicht !== 'plan') return
    const naechster = { ansicht: 'plan' as const, bereich: null, tagId, kanteId, urlAnpassen: false as const }
    const validiert = modusFuerReise(naechster, reise, ungeplantePunkte)
    if (modusUrl(window.location.href, validiert) === aktuelleAdresse()) {
      historieSchreiben(reise.id, validiert, 'replace', 'canonical', null)
      return
    }
    modusSetzen(naechster, 'push')
  }

  const alleVerbindungenOeffnen = () => {
    merkeAusloeser()
    const detail = document.querySelector('[data-u1c-kante-detail]')
    const occurrenceKey = detail?.getAttribute('data-u1c-kante-detail') ?? ''
    const imPlan = modus.ansicht === 'plan'
    const tagId = imPlan ? elternTag(modus.tagId) : null
    const kanteId = imPlan ? modus.kanteId ?? '' : ''
    verbindungsAusloeserRef.current = imPlan && kanteId && occurrenceKey
      ? { reiseId: reise.id, tagId, kanteId, occurrenceKey }
      : null
    modusTastaturRef.current = false
    modusSetzen({ ansicht: 'organisieren', bereich: 'mobilitaet', kanteId: kanteId || undefined, urlAnpassen: false }, 'push', true)
  }

  const preparationOeffnen = (preparationZiel?: PreparationZiel) => {
    modusTastaturRef.current = false
    merkeAusloeser()
    modusSetzen({ ansicht: 'vorbereitung', bereich: null, ...(preparationZiel && { preparationZiel }), urlAnpassen: false }, 'push', true)
  }

  const sucheAusdruecklich = (vonTastatur = false) => {
    sucheTastaturRef.current = vonTastatur
    setAuswahl((bisher) => sucheOeffnen(bisher))
    setSucheBesucht((bisher) =>
      besuchteDomainsErweitern(bisher, detailDomainVon(bereinigt, reise, ungeplantePunkte)),
    )
  }

  const schrittMerken = (ausloeser: HTMLElement, fund?: string) => {
    const knopf = ausloeser.dataset.schrittRueckkehr
    schrittAusloeser.current = knopf ? { reiseId: reise.id, knopf, fund,
      weitere: Boolean(ausloeser.closest('[data-workspace-attention]')?.querySelector('.als-naechstes-weitere[aria-expanded="true"]')) } : null
  }

  const onAttention = (aktion: AttentionAktion, ausloeser: HTMLElement, fund?: string) => {
    schrittMerken(ausloeser, fund)
    if (aktion.planZiel?.art === 'item') return oeffneItem(aktion.planZiel.id)
    if (aktion.planZiel?.art === 'tag') {
      merkeAusloeser()
      modusSetzen({ ansicht: 'plan', bereich: null, tagId: aktion.planZiel.id, urlAnpassen: false }, 'push', true)
      return
    }
    const ziel = attentionAktionAlsDetail(aktion)
    if (ziel === 'reise') {
      preparationOeffnen(aktion.preparationZiel ?? undefined)
      return
    }
    if (ziel && ziel.art === 'gap') oeffneGap(ziel.domain)
  }

  const bereicheKontext = React.useMemo(() => ({
    offen: bereiche,
    setzen: (bereich: ReiseBereich, offen: boolean) => setBereiche((bisher) => ({ ...bisher, [bereich]: offen })),
  }), [bereiche])
  const imRahmen = Boolean(shell) && modusBereit && (modus.ansicht === 'uebersicht' || modus.ansicht === 'plan')
  // Ein offenes Formular hält den Plan auch in anderen Ansichten eingehängt. Dort zählt seine Auswahl nicht.
  const meldung = modus.ansicht === 'plan' ? kartenMeldung : null
  const karteDa = karteMoeglich || Boolean(meldung?.setzen)
  const kartenStand = (itemId = modus.itemId, kanteId = modus.kanteId) => JSON.stringify([itemId ?? '', kanteId ?? '', aenderungOffen, begleiterOffen])
  const karteGross = imRahmen && karteDa && !breit && (Boolean(meldung?.setzen) || karteFuer === kartenStand())
  const rahmenTag = meldung?.tagId ?? null
  const rahmenTagId = kartenMeldung?.tagId ?? null
  const ortForm = !breit ? 'voll' as const : karteDa ? 'karte' as const : 'inline' as const
  const rahmenKontext = React.useMemo(() => shell ? {
    tagId: rahmenTagId, tagWahl: (waehlen: ((id: string) => void) | null) => { tagWahlRef.current = waehlen }, melden: setKartenMeldung,
    ortForm, flaeche: kartenFlaeche, belegen: setKarteBelegt,
  } : null, [shell, rahmenTagId, ortForm, kartenFlaeche])

  const karteOeffnen = () => {
    if (imRahmen) return setKarteFuer(kartenStand())
    onModus('plan', false)
    setKarteFuer(kartenStand('', ''))
  }

  const reiseTagWaehlen = (tagId: string, tastatur: boolean) => {
    if (modus.ansicht === 'plan') {
      tagSprungRef.current = true
      if (karteGross) scrollLageRef.current = 'plan'
      return (tagWahlRef.current ?? tagWechseln)(tagId)
    }
    if (!reise.days.some((tag) => tag.id === tagId)) return
    modusTastaturRef.current = tastatur && !karteGross
    modusSetzen({ ansicht: 'plan', bereich: null, tagId, urlAnpassen: false }, 'push')
  }

  /** «Route» in der Tagesleiste: der Reiseplan ohne gewählten Tag. Eine geöffnete Karte bleibt offen. */
  const ganzeRoute = () => {
    // Ein Ziel ohne Tage steht nicht in der Adresse; nur sein eigener Rückweg schliesst es.
    if (meldung?.etappeId && !meldung.tagId) return document.querySelector<HTMLElement>('[data-u1b-zur-route]')?.click()
    planTagRef.current = ''
    modusSetzen({ ansicht: 'plan', bereich: null, urlAnpassen: false }, 'push')
  }

  const bereichOeffnen = (bereich: ReiseBereich) => {
    setBereiche((bisher) => ({ ...bisher, [bereich]: true }))
    setBereichZiel((bisher) => ({ bereich, nummer: (bisher?.nummer ?? 0) + 1 }))
    if (modus.ansicht !== 'uebersicht') onModus('uebersicht', false)
    setKarteFuer(null)
  }

  const onModus = (ansicht: WorkspaceAnsicht, tastatur: boolean) => {
    setKarteFuer(null)
    rueckkehrHaltBeenden()
    setSchrittRueckkehr(null)
    schrittAusloeser.current = null
    modusTastaturRef.current = tastatur
    if (modus.ansicht === 'plan') {
      planTagRef.current = modus.tagId && reise.days.some((tag) => tag.id === modus.tagId) ? modus.tagId : ''
      planGesehenRef.current = true
    }
    const tagId = ansicht === 'plan' && planGesehenRef.current ? planTagRef.current : ''
    modusSetzen({ ansicht, bereich: null, ...(tagId && { tagId }), urlAnpassen: false }, 'push')
  }

  React.useLayoutEffect(() => {
    const anwenden = (art: 'mount' | 'pop' | 'graph') => {
      const params = new URLSearchParams(window.location.search)
      const besitzt = WORKSPACE_QUERY_KEYS.some((key) => params.has(key))
      const roh = art === 'mount' && !besitzt && anfangsBereich
        ? modusAusAnfangsBereich(anfangsBereich) : modusAusQuery(params)
      const gelesen = modusFuerReise(roh, reise, ungeplantePunkte)
      if (art === 'pop') {
        rueckkehrHaltBeenden()
        backAusstehendRef.current = false
        modusTastaturRef.current = true
        setRouteBetont(false)
      }
      const rohAuswahl = {
        tag: params.getAll('tag').length === 1 ? params.get('tag') : null,
        punkt: params.getAll('punkt').length === 1 ? params.get('punkt') : null,
      }
      const graph = {
        tagExistiert: (id: string) => reise.days.some((tag) => tag.id === id),
        punkt: (id: string) => {
          const punkt = itemInReise(reise, ungeplantePunkte, id)
          return punkt ? { dayId: punkt.dayId } : null
        },
      }
      const reiseWechsel = reiseIdRef.current !== reise.id
      reiseIdRef.current = reise.id
      if (reiseWechsel) {
        rueckkehrHaltBeenden()
        setRouteBetont(false)
        kanteUnlesbarRef.current = false
        setEintragAnfrage(null)
      }
      const kanteRoh = params.getAll('kante')
      const kanteUngueltigGeschrieben = gelesen.ansicht === 'plan' && kanteRoh.length > 0 && !gelesen.kanteId
      if (art === 'pop' || reiseWechsel) kanteUnlesbarRef.current = kanteUngueltigGeschrieben
      else if (kanteUngueltigGeschrieben) kanteUnlesbarRef.current = true
      else if (gelesen.kanteId) kanteUnlesbarRef.current = false
      setKanteUnlesbar(kanteUnlesbarRef.current)
      const gespeichert = reiseWechsel ? null : historyHinweisLesen(reise.id)
      const naechsterHinweis = reiseWechsel
        ? null
        : hinweisAktualisieren(art === 'pop' ? null : hinweisRef.current, {
          art: 'lesen',
          roh: rohAuswahl,
          graph,
          gespeichert,
        })
      setHinweisBeide(naechsterHinweis)
      if (naechsterHinweis?.art === 'tag-fehlt') setAktiverTag('')
      if (naechsterHinweis?.art === 'punkt-fehlt') setAktiverTag(naechsterHinweis.tagId ?? '')
      // Nur replace zur Kanonisierung; popstate erzeugt niemals einen Push.
      historieSchreiben(reise.id, gelesen, 'replace', 'canonical', naechsterHinweis)
      if (art === 'pop') {
        setSchrittRueckkehr(gelesen.ansicht === 'uebersicht' && schrittAusloeser.current?.reiseId === reise.id ? schrittAusloeser.current : null)
      }
      navigationAnwenden(gelesen, art !== 'graph', art === 'graph')
    }
    anwenden(navigationBereitRef.current ? 'graph' : 'mount')
    navigationBereitRef.current = true
    setModusBereit(true)
    const onPop = () => anwenden('pop')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [navigationAnwenden, anfangsBereich, reise, ungeplantePunkte, setHinweisBeide])

  const aenderungOeffnen = (bereich?: AenderungBereich) => {
    if (aenderungFeldRef.current?.querySelector('[data-aenderung-sperre="true"]')) return
    const naechster = !aenderungOffen
    setAenderungBereich(bereich)
    setAenderungOffen(naechster)
    if (naechster) setAenderungBereit(true)
  }

  const onSchritt = ({ ziel }: SchrittAktion, ausloeser: HTMLElement) => {
    if (ziel.art === 'oeffnen') return onAttention(ziel.aktion, ausloeser)
    if (ziel.art === 'reise-aendern') return aenderungOeffnen(ziel.bereich)
    schrittMerken(ausloeser)
    merkeAusloeser()
    modusTastaturRef.current = false
    if (ziel.art === 'suchen') {
      modusSetzen({ ansicht: 'organisieren', bereich: null, kategorie: ziel.kategorie, etappeId: ziel.etappeId, kanteId: ziel.kanteId, urlAnpassen: false }, 'push', true)
      return
    }
    eintragOeffnen(ziel.vorgabe)
  }

  /** Öffnet im Reiseplan einen vorbereiteten Eintrag. */
  const eintragOeffnen = (vorgabe: EintragVorgabe) => {
    merkeAusloeser()
    modusTastaturRef.current = false
    anfrageNummerRef.current += 1
    setEintragAnfrage({ nummer: anfrageNummerRef.current, vorgabe })
    modusSetzen({ ansicht: 'plan', bereich: null, tagId: vorgabe.tagId, urlAnpassen: false }, 'push', true)
  }

  const begleiterOeffnen = () => {
    const naechster = !begleiterOffen
    setBegleiterOffen(naechster)
    if (naechster) setBegleiterBereit(true)
  }

  React.useEffect(() => {
    if (!begleiterOffen) return
    const feld = begleiterFeldRef.current?.querySelector<HTMLTextAreaElement>('textarea')
    feld?.focus()
  }, [begleiterOffen])

  const aenderungSichtbar = aenderungIstSichtbar(aenderungOffen)
  const begleiterSichtbar = begleiterIstSichtbar(begleiterOffen)
  const uebersicht = uebersichtAbleiten(reise, ungeplantePunkte, heutigesDatum())
  const kosten = React.useMemo(() => kostenbild(reise, ungeplantePunkte), [reise, ungeplantePunkte])
  const destinationEssentials = destinationEssentialsAbleiten({
    reise,
    officialEvaluations,
    safetyEvaluations,
    seasonalEvaluations,
  })
  const einreiseZeilen = einreiseUebersicht(einreiseKundenanzeige({
    evaluations: officialEvaluations ?? [],
    party: reise.party ?? [],
    slots: travellerSlots(reise),
    laender: reise.stages.map((etappe) => etappe.countryCode),
  }))
  const attention = attentionAbleiten({
    reise,
    ohneTag: ungeplantePunkte,
    safetyEvaluations,
    seasonalEvaluations,
    officialEvaluations,
  })
  const aktiveDomain = detailDomainVon(bereinigt, reise, ungeplantePunkte)
  const organisierenStart = modusBereit && modus.ansicht === 'organisieren'

  const sicherheit = <ReiseSicherheit reise={reise} evaluations={safetyEvaluations} />
  const reisezeit = <ReisezeitHinweise reise={reise} evaluations={seasonalEvaluations} />

  const vorbereitung = (
    <Reisevorbereitung
      reise={reise}
      officialEvaluations={officialEvaluations}
      onSetzen={onReadinessSetzen}
      onEntfernen={onReadinessEntfernen}
      onTravellerSetzen={onTravellerSetzen}
      onTravellerEntfernen={onTravellerEntfernen}
      travellerSteuerung={travellerSteuerung}
      registryUebernahme={registryKnoten}
      officialPilot={officialPilot}
      offeneBereiche={offeneBereiche}
      onBereichOffen={bereichOffenSetzen}
      onZiel={(bereich) => preparationOeffnen({ bereich })}
      eigeneSteuerung={eigeneSteuerung}
    />
  )

  const plan = (detail: React.ReactNode) => (
    <TripWorkspacePlan
      quelle={quelle}
      onReiseGespeichert={onReiseGespeichert}
      detail={detail}
      detailHerkunft={historyEltern && historyEltern.ansicht !== 'plan' ? rueckkehr.label : undefined}
      detailFokusRef={detailFokusRef}
      onDetailSchliessen={schliessen}
      aktionen={planAktionenRef}
      eintragAnfrage={eintragAnfrage}
      onAnfrageUebernommen={anfrageUebernommen}
      onZurUebersicht={historyEltern?.ansicht === 'uebersicht' ? schliessen : undefined}
      onAendern={aenderung ? aenderungOeffnen : undefined}
      reise={reise}
      ohneTag={ungeplantePunkte}
      onTagWechseln={tagWechseln}
      onPunktAnlegen={onPunktAnlegen}
      onPunktBearbeiten={onPunktBearbeiten}
      readinessItems={readinessAnsicht({...reise, ohneTag: ungeplantePunkte}, officialEvaluations).items}
      onPreparation={preparationOeffnen}
      onVerbindungAnlegen={onVerbindungAnlegen}
      onPunktEntfernen={onPunktEntfernen}
      onPunktOeffnen={oeffneItem}
      gewaehlterPunktId={detailOffen ? gewaehlterPunktId : undefined}
      hinweis={auswahlHinweis}
      kanonischerTagId={modus.ansicht === 'plan' && modus.tagId && reise.days.some((tag) => tag.id === modus.tagId) && auswahlHinweis?.art !== 'tag-fehlt' ? modus.tagId : null}
      onZurRoute={routeZeigen}
      onEditorAktiv={setEditorAktiv}
      kanteId={modus.ansicht === 'plan' ? modus.kanteId ?? null : null}
      kanteUnlesbar={kanteUnlesbar}
      onKanteWaehlen={kanteWechseln}
      onEtappensuche={(kategorie, etappeId, hotelOrtKey) => {
        merkeAusloeser()
        modusSetzen({ ansicht: 'organisieren', bereich: null, kategorie, etappeId, hotelOrtKey, urlAnpassen: false }, 'push', true)
      }}
      onAlleVerbindungen={alleVerbindungenOeffnen}
      onStreckeSuchen={(strecke) => {
        merkeAusloeser()
        modusTastaturRef.current = false
        const verbindung = strecke.art === 'connection'
        modusSetzen({ ansicht: 'organisieren', bereich: null, kategorie: verbindung ? 'verbindungen' : 'fluege', ...(verbindung && { kanteId: strecke.kante.id }), urlAnpassen: false }, 'push', true)
      }}
    />
  )

  const aenderungFeld = aenderungBereit && aenderung && (
    <div
      id="reise-aenderung"
      hidden={!aenderungSichtbar}
      ref={(el) => {
        aenderungFeldRef.current = el
        setzeInert(el, !aenderungSichtbar)
      }}
    >
      {aenderungSichtbar ? <TripWorkspaceEditSurface key={`${quelle}:${reise.id}`} reise={reise} bereich={aenderungBereich} onClose={() => {
        // A confirmed graph may have removed the initiating day/item. Reuse the
        // Workspace canonicalizer after consuming the edit-only history entry.
        const aktuell = modusFuerReise(modusAusQuery(new URLSearchParams(window.location.search)), reise, ungeplantePunkte)
        historieSchreiben(reise.id, aktuell, 'replace', 'canonical', hinweisRef.current)
        setAenderungOffen(false)
      }}>{aenderung}</TripWorkspaceEditSurface> : null}
    </div>
  )

  const begleiterFeld = begleiterBereit && begleiter && (
    <div
      id="reisebegleiter"
      hidden={!begleiterSichtbar}
      ref={(el) => {
        begleiterFeldRef.current = el
        setzeInert(el, !begleiterSichtbar)
      }}
      onKeyDown={(ereignis) => {
        if (ereignis.key !== 'Escape' || !begleiterOffen) return
        ereignis.stopPropagation()
        setBegleiterOffen(false)
        begleiterKnopfRef.current?.focus()
      }}
    >
      {begleiter}
    </div>
  )

  const flugBestandBereit = bestandSollMounten('fluege', bereinigt, bestandBesucht, reise, ungeplantePunkte)
  const hotelBestandBereit = bestandSollMounten('unterkunft', bereinigt, bestandBesucht, reise, ungeplantePunkte)
  const flugSucheBereit = sucheSollMounten('fluege', bereinigt, sucheBesucht, reise, ungeplantePunkte)
  const hotelSucheBereit = sucheSollMounten('unterkunft', bereinigt, sucheBesucht, reise, ungeplantePunkte)
  const aktivitaetenSucheBereit = sucheSollMounten('aktivitaeten', bereinigt, sucheBesucht, reise, ungeplantePunkte)
  const mobilitaetSucheBereit = sucheSollMounten('mobilitaet', bereinigt, sucheBesucht, reise, ungeplantePunkte)

  const sucheSichtbar = sucheIstOffen(bereinigt)
  const aktivitaeten = sucheMitTag(
    aktivitaetensuche,
    aktiverTag,
    // tagWechseln merkt die Route-Scrollposition in einem Ref, erst beim Klick.
    // eslint-disable-next-line react-hooks/refs -- der Ref wird nicht während des Renderns gelesen
    tagWechseln,
    detailOffen && aktiveDomain === 'aktivitaeten' && sucheSichtbar,
  )
  const mobilitaet = React.isValidElement(mobilitaetssuche)
    ? React.cloneElement(mobilitaetssuche as React.ReactElement<{ sichtbar?: boolean }>, { sichtbar: detailOffen && aktiveDomain === 'mobilitaet' && sucheSichtbar })
    : mobilitaetssuche
  const anordnung = domainAnordnung({
    kompakt,
    detailOffen: modus.ansicht === 'organisieren' && modus.bereich != null && detailOffen,
    weit,
  })
  const rasterKlasse = domainRasterKlasse(anordnung, sucheSichtbar)

  const detailPunkt = detailOffen && gewaehlterPunktId ? itemInReise(reise, ungeplantePunkte, gewaehlterPunktId) : null
  // Ein angefangenes Formular im Detail bleibt erhalten, bis ein anderer Eintrag geöffnet wird.
  const [bestandPunkt, setBestandPunkt] = React.useState<string | undefined>()
  if (detailPunkt && bestandPunkt !== detailPunkt.id) setBestandPunkt(detailPunkt.id)
  const detailFlaeche = (
    <div
      data-workspace-active-domain={detailOffen ? (aktiveDomain ?? 'offen') : 'aus'}
      className="min-w-0 max-w-full"
      onKeyDown={(ereignis) => {
        if (ereignis.key !== 'Escape' || !detailOffen) return
        ereignis.stopPropagation()
        schliessen()
      }}
    >
      {detailPunkt ? <TripWorkspaceDetail key={detailPunkt.id} reise={reise} punkt={detailPunkt} sucheOffen={sucheSichtbar} /> : null}
      {flugBestandBereit && bestandPunkt ? (
        <FlaecheHuelle name="fluege" verborgen={!detailOffen || aktiveDomain !== 'fluege'} sichtbarKlasse="mt-4">
          <FlugBestand reise={reise} ohneTag={ungeplantePunkte} punktId={bestandPunkt} formularAnfrage={flugrouteFuer?.itemId === bestandPunkt ? flugrouteFuer.anfrage : undefined} onEntwurf={setDetailEntwurf} onFlugRouteManuell={onFlugRouteManuell} />
        </FlaecheHuelle>
      ) : null}
      {hotelBestandBereit && bestandPunkt ? (
        <FlaecheHuelle name="unterkunft" verborgen={!detailOffen || aktiveDomain !== 'unterkunft'} sichtbarKlasse="mt-4 empty:hidden">
          <UnterkunftBestand reise={reise} ohneTag={ungeplantePunkte} punktId={bestandPunkt} onUnterkunftZeitraum={onUnterkunftZeitraum} />
        </FlaecheHuelle>
      ) : null}
      {detailPunkt ? (
        <EintragAktionen
          key={`aktionen:${detailPunkt.id}`}
          reise={reise}
          punkt={detailPunkt}
          sucheOffen={sucheSichtbar}
          onSuche={sucheImDetail ? (_kategorie, vonTastatur) => sucheAusdruecklich(vonTastatur) : (kategorie) => {
            merkeAusloeser()
            modusTastaturRef.current = false
            modusSetzen({ ansicht: 'organisieren', bereich: null, kategorie, etappeId: detailPunkt.stageId ?? undefined, urlAnpassen: false }, 'push', true)
          }}
          onBuchungsstatus={onBuchungsstatus}
          onBearbeiten={onPunktBearbeiten ? (punkt, ausloeser) => planAktionenRef.current?.bearbeiten(punkt, ausloeser) : undefined}
          onVerschieben={onPunktBearbeiten ? async (punkt, tagId) => planAktionenRef.current?.verschieben(punkt, tagId) ?? null : undefined}
          onLoeschen={eintragLoeschen}
        />
      ) : null}
      <div ref={arbeitRef} data-workspace-arbeit={detailOffen ? 'ein' : 'aus'} className="grid min-w-0 gap-6 [&>:not([hidden])]:mt-6">
        {detailOffen && sucheSichtbar && (aktiveDomain === 'fluege' || aktiveDomain === 'unterkunft') ? (
          <TripComSuche reise={reise} art={aktiveDomain === 'fluege' ? 'flights' : 'hotels'} />
        ) : null}
        {flugSucheBereit && flugsuche ? (
          <FlaecheHuelle name="flugsuche" verborgen={!detailOffen || aktiveDomain !== 'fluege' || !sucheSichtbar} sichtbarKlasse="min-w-0">
            {flugsuche}
          </FlaecheHuelle>
        ) : null}
        {hotelSucheBereit && hotelsuche ? (
          <FlaecheHuelle name="hotelsuche" verborgen={!detailOffen || aktiveDomain !== 'unterkunft' || !sucheSichtbar} sichtbarKlasse="min-w-0">
            {hotelsuche}
          </FlaecheHuelle>
        ) : null}
        {aktivitaetenSucheBereit && aktivitaeten ? (
          <FlaecheHuelle name="aktivitaeten" verborgen={!detailOffen || aktiveDomain !== 'aktivitaeten' || !sucheSichtbar} sichtbarKlasse="min-w-0">
            {aktivitaeten}
          </FlaecheHuelle>
        ) : null}
        {mobilitaetSucheBereit && mobilitaet ? (
          <FlaecheHuelle name="mobilitaet" verborgen={!detailOffen || aktiveDomain !== 'mobilitaet' || !sucheSichtbar} sichtbarKlasse="min-w-0">
            {mobilitaet}
          </FlaecheHuelle>
        ) : null}
      </div>
    </div>
  )

  React.useLayoutEffect(() => {
    const el = splitRef.current
    if (!el) return
    const messen = () => {
      const rootPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      const flaeche = mainRef.current?.clientWidth ?? 0
      const zweispaltig = Boolean(shell) && flaeche >= (breitRef.current ? RAHMEN_BREIT_REM - 1 : RAHMEN_BREIT_REM) * rootPx
      breitRef.current = zweispaltig
      setBreit(zweispaltig)
      // Neben der Karte ist die Liste schmaler. Für Fokus und Rückweg zählt weiter die ganze Arbeitsfläche.
      const naechste = naechsteAnordnung(anordnungBisherRef.current, zweispaltig ? Math.max(el.clientWidth, flaeche - 48) : el.clientWidth, rootPx)
      anordnungBisherRef.current = naechste
      setU1bAnordnung((bisher) => bisher === naechste ? bisher : naechste)
      setWurzelSchrift((bisher) => bisher === rootPx ? bisher : rootPx)
    }
    messen()
    const beobachter = new ResizeObserver(messen)
    beobachter.observe(el)
    const schrift = new MutationObserver(messen)
    schrift.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] })
    window.addEventListener('resize', messen)
    return () => {
      beobachter.disconnect()
      schrift.disconnect()
      window.removeEventListener('resize', messen)
    }
  }, [shell])

  // Einspaltig verdeckt die Karte den Plan. Beim Zurückwechseln steht die Seite wieder dort, wo sie war.
  const karteWarGross = React.useRef(false)
  const rahmenTagRef = React.useRef(rahmenTag)
  React.useLayoutEffect(() => { rahmenTagRef.current = rahmenTag }, [rahmenTag])
  React.useLayoutEffect(() => {
    if (karteGross) {
      karteWarGross.current = true
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    if (karteWarGross.current) {
      karteWarGross.current = false
      const lage = scrollLageRef.current
      if (typeof lage === 'number') window.scrollTo({ top: lage, behavior: 'instant' })
      else if (!zumTag(document, rahmenTagRef.current ?? '')) {
        const flaeche = document.querySelector('[data-plan-rahmen]')
        if (flaeche instanceof HTMLElement) window.scrollTo({ top: Math.max(0, flaeche.getBoundingClientRect().top + window.scrollY - abdeckungUnten() - 8), behavior: 'instant' })
      }
    }
    const merken = () => { scrollLageRef.current = window.scrollY }
    merken()
    window.addEventListener('scroll', merken, { passive: true })
    return () => window.removeEventListener('scroll', merken)
  }, [karteGross])

  // Die Tagesleiste klebt oben: Ein anderer Tag beginnt wieder an seinem Anfang.
  React.useLayoutEffect(() => {
    if (!tagSprungRef.current) return
    tagSprungRef.current = false
    // Stehen alle Tage untereinander, springt der Plan selbst zum Tag.
    if (document.querySelector('[data-plan-ablauf]')) return
    const flaeche = document.querySelector('[data-plan-rahmen]')
    if (!(flaeche instanceof HTMLElement) || flaeche.getClientRects().length === 0) return
    const oben = flaeche.getBoundingClientRect().top - abdeckungUnten() - 8
    if (oben < 0) window.scrollTo({ top: Math.max(0, window.scrollY + oben), behavior: 'instant' })
  }, [modus.tagId])

  React.useEffect(() => {
    if (!detailOffen && !(modus.ansicht === 'vorbereitung' && historyEltern)) return
    const zu = (ereignis: KeyboardEvent) => {
      if (ereignis.key !== 'Escape' || ereignis.defaultPrevented) return
      const ziel = ereignis.target
      if (ziel instanceof Element && ziel.closest('#reise-aenderung, #reisebegleiter')) return
      ereignis.preventDefault()
      schliessen()
    }
    window.addEventListener('keydown', zu)
    return () => window.removeEventListener('keydown', zu)
  }, [detailOffen, schliessen, modus.ansicht, historyEltern])

  const detailSchluessel =
    bereinigt.art === 'item' ? bereinigt.itemId : bereinigt.art === 'gap' ? bereinigt.domain : ''

  React.useEffect(() => {
    if (!detailSchluessel) return
    const heading = document.querySelector('[data-workspace-detail] h2')
    if (heading instanceof HTMLElement) arbeitsflaecheZeigen(heading)
  }, [detailSchluessel])

  React.useLayoutEffect(() => {
    const oeffnetSuche = sucheSichtbar && !vorherSucheRef.current
    vorherSucheRef.current = sucheSichtbar
    if (!oeffnetSuche) return
    const tastatur = sucheTastaturRef.current
    sucheTastaturRef.current = false
    const flaeche = sichtbareSuchflaeche(arbeitRef.current)
    const heading = flaeche?.querySelector('h2')
    if (heading instanceof HTMLElement) arbeitsflaecheZeigen(heading)
    if (!tastatur || !flaeche) return
    const feld = flaeche.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea')
    feld?.focus({ preventScroll: true })
  }, [sucheSichtbar])

  React.useLayoutEffect(() => {
    if (!modusBereit) return
    const vorher = vorherModusRef.current
    const geaendert = vorher.ansicht !== modus.ansicht || vorher.bereich !== modus.bereich
    vorherModusRef.current = modus
    if (geaendert && vorher.ansicht === 'organisieren' && vorher.bereich === 'mobilitaet' && modus.ansicht === 'plan') {
      const ziel = passendeVerbindung(
        verbindungsAusloeserRef.current,
        reise.id,
        modus.ansicht,
        modus.tagId,
        modus.kanteId,
      )
      verbindungsAusloeserRef.current = null
      if (ziel) {
        ziel.focus({ preventScroll: true })
        arbeitsflaecheZeigen(ziel)
        modusTastaturRef.current = false
        rueckkehrFokussiertRef.current = false
        return
      }
    }
    if (geaendert && modus.ansicht === 'uebersicht' && schrittRueckkehr && schrittRueckkehr === schrittAusloeser.current) {
      const ausloeser = schrittRueckkehr.fund ? '[data-audit-rueckkehr] ' : '[data-attention-punkt]'
      const knopf = document.querySelector<HTMLElement>(
        `${ausloeser}[data-schritt-rueckkehr="${CSS.escape(schrittRueckkehr.knopf)}"]`)
      if (knopf && darfFokussieren(knopf)) {
        schrittAusloeser.current = null
        knopf.focus({ preventScroll: true })
        arbeitsflaecheZeigen(knopf)
        rueckkehrSichtHaltenRef.current(knopf, reise.id)
        rueckkehrFokussiertRef.current = false
        return
      }
    }
    if (rueckkehrFokussiertRef.current) {
      rueckkehrFokussiertRef.current = false
      modusTastaturRef.current = false
      return
    }
    if (!geaendert) return
    if (vorher.ansicht === 'vorbereitung' && modus.ansicht === 'plan') {
      const trigger = letzterAusloeserRef.current
      if (trigger?.isConnected && trigger.getClientRects().length && !trigger.closest('[hidden], [inert]')) {
        trigger.focus({ preventScroll: true }); arbeitsflaecheZeigen(trigger); return
      }
    }
    const tastatur = modusTastaturRef.current
    modusTastaturRef.current = false
    if (modus.ansicht === 'plan' && detailOffen) return
    const heading = document.querySelector('[data-workspace-modus-heading]')
    if (!(heading instanceof HTMLElement) || !darfFokussieren(heading)) return
    // Mit gewähltem Tag beginnt der Plan bei diesem Tag, nicht beim ersten.
    if (!(modus.ansicht === 'plan' && modus.tagId && zumTag(document, modus.tagId))) arbeitsflaecheZeigen(heading)
    if (tastatur) heading.focus({ preventScroll: true })
  }, [modus, modusBereit, detailOffen, reise.id, schrittRueckkehr])

  React.useLayoutEffect(() => {
    if (!modusBereit || modus.ansicht !== 'vorbereitung' || !modus.preparationZiel || !preparationAnfrage) return
    const ziel = modus.preparationZiel
    const bereich = document.querySelector<HTMLDetailsElement>(`[data-preparation-section="${ziel.bereich}"]`)
    if (!bereich?.open) return
    // Exakter DOM-Attributvergleich statt CSS-/ID-Semantik aus einer opaken Ref.
    const karte = ziel.travellerClientRef
      ? [...bereich.querySelectorAll<HTMLElement>('[data-preparation-traveller]')].find(
        (el) => el.dataset.preparationTraveller === ziel.travellerClientRef,
      ) : null
    const fokus = karte?.querySelector<HTMLElement>('h5') ?? bereich.querySelector<HTMLElement>('[data-preparation-heading]')
    if (!fokus) return
    fokus.focus({ preventScroll: true })
    arbeitsflaecheZeigen(fokus)
  }, [modus, modusBereit, preparationAnfrage])

  // «Budget» und «Notizen» in der Navigation führen zu ihrem Bereich in der Übersicht.
  React.useLayoutEffect(() => {
    if (!bereichZiel || modus.ansicht !== 'uebersicht') return
    const knopf = document.querySelector<HTMLElement>(`[data-reise-bereich="${bereichZiel.bereich}"] h2 button`)
    setBereichZiel(null)
    if (!knopf || !darfFokussieren(knopf)) return
    knopf.focus({ preventScroll: true })
    window.scrollTo({ top: Math.max(0, knopf.getBoundingClientRect().top + window.scrollY - abdeckungUnten() - 12), behavior: 'instant' })
  }, [bereichZiel, modus.ansicht])

  const identitaet = (
    <TripWorkspaceKopf
      reise={reise}
      quelle={quelle}
      kompakt={kompakt}
      uebersicht={uebersicht}
      kopfzeile={kopfzeile}
      reiseoptionen={reiseoptionen}
      aktion={(
        <ReiseAendernKnopf
          kompakt={modus.ansicht !== 'uebersicht' && modus.ansicht !== 'plan' && modus.ansicht !== 'organisieren'}
          aenderungOffen={aenderungOffen}
          onAenderung={() => aenderungOeffnen()}
          aenderungKnopfRef={aenderungKnopfRef}
        />
      )}
      workspace={Boolean(shell)}
      uebersichtAktiv={modusBereit && modus.ansicht === 'uebersicht'}
      ansicht={modus.ansicht}
      onAnsicht={(ansicht) => onModus(ansicht, true)}
    />
  )

  const kartenAktion = (ausfuehren: () => void) => {
    if (karteGross) scrollLageRef.current = 'plan'
    setKarteFuer(null)
    ausfuehren()
  }
  const einspaltig = imRahmen && !breit

  return (
    <ReiseRahmenKontext.Provider value={rahmenKontext}>
    <BereicheKontext.Provider value={bereicheKontext}>
    <main
      ref={mainRef}
      data-workspace-premium="3"
      data-unified-workspace={shell ? "true" : undefined}
      data-reise-stil={shell && modusBereit && (modus.ansicht === 'uebersicht' || modus.ansicht === 'plan') ? modus.ansicht : undefined}
      data-reise-karte={imRahmen ? (!karteDa ? 'ohne' : breit ? 'neben' : karteGross ? 'gross' : 'zu') : undefined}
      className={`bg-surface-75 [overflow-anchor:none] ${shell ? '' : 'min-h-screen pb-[max(5rem,var(--ux-u1a-nav-offset,0px))]'}`}
    >
      <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-10">
        <Link
          href="/reisen"
          className="-ml-2 inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-ink-800 transition hover:text-brand-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Meine Reisen
        </Link>

        {imRahmen ? (
          <nav className="reise-leiste" data-reise-leiste aria-label="Tage der Reise">
            <Reisetage reise={reise} form="leiste" gewaehlt={rahmenTag} onTag={reiseTagWaehlen} vorne={einspaltig ? (
              <>
                <button type="button" className="reise-tag reise-tag-ansicht" aria-current={modus.ansicht === 'uebersicht' ? 'page' : undefined}
                  onClick={(ereignis) => { const offen = karteGross; onModus('uebersicht', ereignis.detail === 0 && !offen); if (offen) setKarteFuer(kartenStand('', '')) }}>Übersicht</button>
                <button type="button" className="reise-tag reise-tag-ansicht" aria-current={modus.ansicht === 'plan' && !rahmenTag && !meldung?.etappeId ? 'page' : undefined}
                  onClick={ganzeRoute}>Route</button>
              </>
            ) : null} />
          </nav>
        ) : null}

        {modusBereit ? (
          <div className="workspace-trip-kopf">
            {identitaet}
            {hinweis}
          </div>
        ) : hinweis}

        {modusBereit ? (
          <>
            {/* Klebt an der langen Spalte. Die kurze Aktionszeile wäre sonst der Sticky-Kasten. */}
            <WorkspaceTripChrome
              ansicht={modus.ansicht}
              kompakt={kompakt}
              detailOffen={detailOffen}
              onWechsel={(ansicht, tastatur) => karteGross && ansicht === 'plan' && !meldung?.setzen ? setKarteFuer(null) : onModus(ansicht, tastatur)}
              reise={reise}
              tagId={rahmenTag}
              onTag={reiseTagWaehlen}
              onBereich={bereichOeffnen}
              karte={karteMoeglich && !breit ? { offen: karteGross, onOeffnen: karteOeffnen } : null}
              breit={breit}
            />
            <div data-workspace-ansicht={modus.ansicht} data-workspace-bereich={modus.bereich ?? ''}>
              <WorkspacePortal><TripWorkspaceBegleiter
                begleiterOffen={begleiterOffen}
                begleiterVorhanden={begleiter != null}
                onBegleiter={begleiterOeffnen}
                begleiterKnopfRef={begleiterKnopfRef}
              /></WorkspacePortal>
              {aenderungFeld}
              {begleiterFeld}
            </div>
          </>
        ) : (
          <Ladeplatzhalter
            data-workspace-modus-ausstehend=""
            status="Die Reiseansicht wird vorbereitet."
            className="mt-6"
          />
        )}

        <div
          ref={splitRef}
          className={cn(rasterKlasse, 'min-w-0 max-w-full', modus.ansicht === 'organisieren' && 'gap-6')}
          data-workspace-split={anordnung}
          data-organisieren-breite={modus.ansicht === 'organisieren' ? 'voll' : undefined}
          data-u1b-anordnung={u1bAnordnung}
          data-u1b-route-betont={routeBetont ? 'ja' : 'nein'}
        >
          {modusBereit && modus.ansicht === 'uebersicht' ? (
            <FlaecheHuelle name="uebersicht" verborgen={false}>
              <TripWorkspaceUebersicht
                reise={reise}
                ungeplantePunkte={ungeplantePunkte}
                einreiseZeilen={einreiseZeilen}
                reisendeBearbeitbar={Boolean(onTravellerSetzen)}
                rueckkehr={schrittRueckkehr?.reiseId === reise.id ? schrittRueckkehr : null}
                onEinreise={() => preparationOeffnen({ bereich: 'offizielle-anforderungen' })}
                onEinreisePruefen={() => onModus('einreise', true)}
                attention={attention}
                destinationEssentials={destinationEssentials}
                onItem={(itemId) => oeffneItem(itemId)}
                onKategorie={(kategorie) => {
                  merkeAusloeser()
                  modusTastaturRef.current = false
                  modusSetzen({ ansicht: 'organisieren', bereich: null, kategorie, urlAnpassen: false }, 'push', true)
                }}
                onEintragen={eintragOeffnen}
                onVorbereitung={() => onModus('vorbereitung', true)}
                aktiverTag={aktiverTag}
                onAttention={onAttention}
                onSchritt={onSchritt}
                onBudget={aenderung ? () => aenderungOeffnen('grunddaten') : undefined}
                kosten={kosten}
                onRoute={(tagId) => {
                  modusTastaturRef.current = true
                  modusSetzen({ ansicht: 'plan', bereich: null, ...(tagId && { tagId }), urlAnpassen: false }, 'push')
                }}
              />
            </FlaecheHuelle>
          ) : null}

          {modusBereit && modus.ansicht === 'plan' || editorAktiv || detailEntwurf ? (
            <section
              aria-labelledby="workspace-plan-titel"
              hidden={modus.ansicht !== 'plan'}
              inert={modus.ansicht !== 'plan'}
              className={modus.ansicht === 'plan' ? 'contents' : 'mt-4 min-w-0'}
              data-workspace-modus="plan"
            >
              <h2
                id="workspace-plan-titel"
                tabIndex={-1}
                data-workspace-modus-heading
                className="sr-only text-xl font-semibold tracking-[-0.03em] text-brand-800 outline-none"
              >
                Reiseplan
              </h2>
              {plan(detailFlaeche)}
            </section>
          ) : null}

          {organisierenStart ? (
            <Organisieren
              key={reise.id + ':' + reise.revision}
              reise={reise}
              etappeId={modus.etappeId}
              hotelOrtKey={modus.hotelOrtKey}
              kanteId={modus.kanteId}
              rueckkehr={historyEltern ? rueckkehr : null}
              partnerAktivitaeten={aktivitaetensuche}
              tab={modus.kategorie ?? kategorieFuerBereich(modus.bereich)}
              ohneTag={ungeplantePunkte}
              onItem={oeffneItem}
              onEintragen={eintragOeffnen}
              kategorieWaehlen={(kategorie) => modusSetzen({ ansicht: 'organisieren', bereich: null, kategorie, urlAnpassen: false }, 'replace', 'herkunft-behalten')}
            />
          ) : null}

          {modusBereit && modus.ansicht === 'vorbereitung' ? (
            <section
              aria-labelledby="workspace-vorbereitung-titel"
              className="mt-4 grid min-w-0 gap-4"
              data-workspace-modus="vorbereitung"
              data-workspace-premium-d="vorbereitung"
            >
              <h2
                id="workspace-vorbereitung-titel"
                tabIndex={-1}
                data-workspace-modus-heading
                className={cn('text-title text-foreground outline-none', shell && 'sr-only')}
              >
                Vorbereitung
              </h2>
              {historyEltern && <button type="button" onClick={schliessen}
                className="my-3 min-h-11 rounded-full border border-input px-4 text-sm font-semibold text-foreground focus-visible:ring-4 focus-visible:ring-brand-600/15">
                {rueckkehr.label}
              </button>}
              {sicherheit}
              {reisezeit}
              {vorbereitung}
            </section>
          ) : null}

          {modusBereit && modus.ansicht === 'einreise' ? (
            <section
              aria-label="Einreise & Visum"
              tabIndex={-1}
              data-workspace-modus-heading
              data-workspace-modus="einreise"
              data-workspace-premium-d="einreise"
              className="mt-4 min-w-0 outline-none"
            >
              <EinreiseLaenderpruefer
                eingebettet
                vorbelegung={einreisePrueferVorbelegung({
                  laender: reise.stages.map((etappe) => etappe.countryCode),
                  slots: travellerSlots(reise),
                })}
                onAngabenErgaenzen={() => preparationOeffnen({ bereich: 'reisende-dokumente' })}
              />
            </section>
          ) : null}

        </div>
      </div>
      {imRahmen && karteDa ? (
        <section className="reise-kartenfeld" data-reise-kartenfeld aria-label="Karte der Reise">
          <div className="reise-karte" inert={karteBelegt}>
            <ReiseKarte reise={reise} ohneTag={ungeplantePunkte}
              meldung={meldung ? { ...meldung, onAuswahl: (id) => kartenAktion(() => meldung.onAuswahl(id)) } : null}
              onZiel={(_etappeId, tagId) => kartenAktion(() => modusSetzen({ ansicht: 'plan', bereich: null, ...(tagId && { tagId }), urlAnpassen: false }, 'push'))} />
          </div>
          <div ref={setKartenFlaeche} className="reise-karte-flaeche" />
        </section>
      ) : null}
    </main>
    </BereicheKontext.Provider>
    </ReiseRahmenKontext.Provider>
  )
}
