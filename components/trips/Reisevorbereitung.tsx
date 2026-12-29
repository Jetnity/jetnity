'use client'

import * as React from 'react'
import { AlertCircle, Check, CircleCheck, FileQuestion, ChevronDown, RotateCcw } from 'lucide-react'

import { SegmentedControl } from './TripControls'
import { datumSchweiz } from '@/lib/trips/datum-anzeige'
import LandFeld from '@/components/country/LandFeld'
import AuswahlMitUmbruch from '@/components/ui/AuswahlMitUmbruch'
import { landAnzeigeText, landPraefixText } from '@/lib/country/darstellung'
import EigeneReisevorbereitung from '@/components/trips/EigeneReisevorbereitung'
import { Hinweis } from '@/components/ui/hinweis'
import type { PersonalSteuerung } from '@/components/trips/usePersonalPreparationLifecycle'
import type { TripTravellerSteuerung } from '@/components/trips/useTripTravellerSnapshotLifecycle'
import { travellerDraftBlocksOfficial,officialTravellerDraftMessage } from '@/lib/readiness/official-truth-accepted-store-trip-integration-1/traveller-draft-guard'
import {
  MEHRERE_REISENDE_HINWEIS,
  READINESS_ART_BEZEICHNUNG,
  READINESS_GRUPPE,
  READINESS_GRUPPE_TITEL,
  SENSITIVE_HINWEIS,
  nutzerstandText,
  officialFehlendeAngabenText,
  officialPruefungEinStatus,
  officialStatusText,
} from '@/lib/readiness/bezeichnungen'
import type { OfficialEvaluation } from '@/lib/readiness/official'
import EinreiseKundenanzeige from '@/components/readiness/EinreiseKundenanzeige'
import { einreiseKundenanzeige } from '@/lib/readiness/einreise-kundenanzeige'
import { officialChecklist } from '@/lib/readiness/official-presentation'
import { fehlendeFaktenFuerReise, gruppenUnterschiede, slotMissingFactsErgaenzen, travellerSlots } from '@/lib/readiness/party'
import {
  PREPARATION_BEREICHE,
  PREPARATION_DISCLAIMER,
  PREPARATION_PREMIUM_EXPERIENCE,
  preparationPersoenlichAufteilen,
  preparationStandSatz,
  preparationUebersichtStatus,
  type PreparationBereichId,
} from '@/lib/readiness/preparation-premium-experience-5'
import { readinessAnsicht } from '@/lib/readiness/status'
import {
  readinessWorkspaceSichtbar,
  readinessWorkspaceZusammenfassung,
} from '@/lib/readiness/workspace-presentation'
import { DOKUMENT_LEBENSZYKLUS_COPY } from '@/lib/traveller/dokument-lebenszyklus-copy'
import { KOPFZAHL_WIDERSPRUCH, mehrereReisendeLage } from '@/lib/trips/uebersicht'
import {
  dokumentAblaufGegenReise,
  dokumentReiseAblaufText,
  dokumentReiseAblaufWarnung,
} from '@/lib/traveller/dokument-lebenszyklus'
import type { ReadinessKind, ReadinessUserStatus, TravellerDocumentType, Trip } from '@/types/trips'
import type { ReadinessViewItem } from '@/lib/readiness/domain'
import { cn } from '@/lib/utils'

const DOKUMENT_TYP_LABEL: Record<TravellerDocumentType, string> = {
  passport: 'Reisepass',
  national_id: 'Personalausweis',
  unknown: 'Unbekannt',
}

type TravellerEingabe = {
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
}

type Slot = ReturnType<typeof travellerSlots>[number]

const BEREICH_TITEL = Object.fromEntries(PREPARATION_BEREICHE.map((bereich) => [bereich.id, bereich.titel])) as Record<
  PreparationBereichId,
  string
>

export default function Reisevorbereitung({
  reise,
  officialEvaluations: gelieferteOfficialEvaluations,
  onSetzen,
  onEntfernen,
  onTravellerSetzen,
  onTravellerEntfernen,
  registryUebernahme,
  officialPilot: geliefertesOfficialPilot,
  offeneBereiche,
  onBereichOffen,
  onZiel,
  eigeneSteuerung = null,
  travellerSteuerung = null,
}: {
  reise: Trip
  offeneBereiche: ReadonlySet<PreparationBereichId>
  onBereichOffen: (id: PreparationBereichId, offen: boolean) => void
  onZiel: (id: PreparationBereichId) => void
  eigeneSteuerung?: PersonalSteuerung | null
  travellerSteuerung?: TripTravellerSteuerung | null
  officialEvaluations?: OfficialEvaluation[]
  officialPilot?: React.ReactNode
  registryUebernahme?: React.ReactNode
  onSetzen?: (eingabe: {
    clientRef: string
    kind: ReadinessKind
    userStatus: ReadinessUserStatus
    countryCode: string | null
    tripItemId: string | null
    title: string | null
  }) => Promise<string | null>
  onEntfernen?: (clientRef: string) => Promise<string | null>
  onTravellerSetzen?: (eingabe: TravellerEingabe) => Promise<string | null>
  onTravellerEntfernen?: (clientRef: string) => Promise<string | null>
}) {
  const [meldung, setMeldung] = React.useState('')
  const entwurfOffen = travellerDraftBlocksOfficial(reise, travellerSteuerung)
  const officialEvaluations = entwurfOffen ? undefined : gelieferteOfficialEvaluations
  const officialPilot = entwurfOffen
    ? <p role="status" data-official-draft-blocked className="text-sm leading-6 text-foreground">{officialTravellerDraftMessage}</p>
    : geliefertesOfficialPilot
  const { items, summary, evaluations } = readinessAnsicht(reise, officialEvaluations)
  const sichtbareItems = readinessWorkspaceSichtbar(items)
  const sichtbareZusammenfassung = readinessWorkspaceZusammenfassung(summary, items)
  const slots = travellerSlots(reise).map((slot) =>
    slotMissingFactsErgaenzen(
      slot,
      evaluations
        .filter((eintrag) => eintrag.travellerClientRef === slot.clientRef)
        .flatMap((eintrag) => eintrag.missingFacts),
    ),
  )
  const unterschiede = gruppenUnterschiede(reise)
  const checkliste = officialChecklist({
    evaluations,
    party: reise.party ?? [],
    slots,
  })
  const einreise = einreiseKundenanzeige({
    evaluations,
    party: reise.party ?? [],
    slots,
    laender: reise.stages.map((etappe) => etappe.countryCode),
  })
  const persoenlich = preparationPersoenlichAufteilen(sichtbareItems)
  const anwendbareSlots = slots.filter((slot) => slot.applicable)
  const fehlendeFakten = [...new Set(anwendbareSlots.flatMap((slot) => slot.missingFacts))]
  const pruefung = officialPruefungEinStatus(evaluations)
  const uebersichtStatus = preparationUebersichtStatus(pruefung.status, officialStatusText(summary.officialStatus))
  const angabenAufgabe = fehlendeFakten.length > 0 ? officialFehlendeAngabenText(fehlendeFakten) : ''
  const reiseFakten = [...new Set([
    ...fehlendeFaktenFuerReise(reise),
    ...evaluations.flatMap(eintrag => eintrag.missingFacts),
  ].filter(fakt => ['destination_country', 'origin_country', 'travel_dates', 'transit_itinerary'].includes(fakt)))]
  const reiseAufgabe = reiseFakten.length ? officialFehlendeAngabenText(reiseFakten)
    : pruefung.angabenFehlen && !fehlendeFakten.length ? 'Weitere Voraussetzungen für die Prüfung fehlen' : ''
  const reisendeLage = mehrereReisendeLage(reise)

  const setzen = async (
    item: {
      clientRef: string
      kind: ReadinessKind
      countryCode: string | null
      tripItemId: string | null
      title: string | null
    },
    userStatus: ReadinessUserStatus,
  ) => {
    if (!onSetzen) return
    setMeldung('')
    const fehler = await onSetzen({ ...item, userStatus })
    if (fehler) setMeldung(fehler)
  }

  const punktListe = (liste: readonly ReadinessViewItem[]) => (
    <ul className="wdp-points grid gap-2">
      {liste.map((item) => (
        <Vorbereitungspunkt
          key={item.clientRef}
          item={item}
          slots={slots}
          onSetzen={onSetzen}
          onEntfernen={onEntfernen}
          setzen={setzen}
          setMeldung={setMeldung}
        />
      ))}
    </ul>
  )

  return (
    <section
      aria-labelledby="reisevorbereitung-titel"
      data-preparation-premium={PREPARATION_PREMIUM_EXPERIENCE}
      className="wdp-root w-full min-w-0 max-w-full"
    >
      <h3 id="reisevorbereitung-titel" className="wdp-title text-title text-foreground">
        Vorbereitung
      </h3>
      <p className="wdp-stand mt-1 text-body text-muted-foreground" data-preparation-stand>
        {preparationStandSatz(sichtbareZusammenfassung)}
      </p>

      <Hinweis
        className="wdp-hinweis mt-3"
        role="status"
        titel={`${uebersichtStatus}.`}
        aktion={
          angabenAufgabe && onTravellerSetzen ? (
            <a
              href="#preparation-reisende-dokumente"
              onClick={(event) => {
                event.preventDefault()
                onZiel('reisende-dokumente')
              }}
              className="wdp-control inline-flex min-h-11 items-center font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
            >
              Angaben ergänzen
            </a>
          ) : null
        }
      >
        {reiseAufgabe && <p data-preparation-reise-fehlt>{reiseAufgabe}.</p>}
        {angabenAufgabe ? <p data-preparation-angaben-fehlen>{angabenAufgabe}.</p> : null}
        <details className="group/info text-meta">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
            Hinweise zur Prüfung <ChevronDown size={16} aria-hidden="true" className="group-open/info:rotate-180" />
          </summary>
          <div className="grid gap-2 text-muted-foreground">
            <p>{PREPARATION_DISCLAIMER} Verbindliche Auskunft geben die zuständigen Behörden.</p>
            <p>{DOKUMENT_LEBENSZYKLUS_COPY.reiseHinweis} Ein gültiges Ablaufdatum allein genügt nicht als Einreisenachweis.</p>
            <p>Mehrere Staatsbürgerschaften und Reisedokumente sind möglich. Jetnity fragt nur notwendige Angaben. Keine Passnummern, keine Gesundheitsdaten.</p>
          </div>
        </details>
        {reisendeLage === 'hinweis' ? <p data-mehrere-reisende="hinweis">{MEHRERE_REISENDE_HINWEIS}</p> : null}
        {reisendeLage === 'widerspruch' ? <p data-mehrere-reisende="unklar">{KOPFZAHL_WIDERSPRUCH}</p> : null}
        {summary.unknownCountryContext ? (
          <p>Für mindestens ein Ziel ist das Land noch nicht eindeutig.</p>
        ) : null}
      </Hinweis>

      <div id="reisevorbereitung-detail" className="wdp-sections mt-4 grid w-full min-w-0 max-w-full grid-cols-1 gap-3">
        <nav aria-label="Bereiche der Vorbereitung" className="wdp-nav flex w-full min-w-0 max-w-full flex-wrap gap-2">
          {PREPARATION_BEREICHE.map((bereich) => (
            <a
              key={bereich.id}
              href={`#preparation-${bereich.id}`}
              onClick={(event) => {
                event.preventDefault()
                onZiel(bereich.id)
              }}
              className="wdp-nav-link inline-flex min-h-11 max-w-full items-center break-words rounded-full border border-input px-4 py-2 text-meta font-semibold leading-5 text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
            >
              {bereich.titel}
            </a>
          ))}
        </nav>

        <Bereich
          id="offizielle-anforderungen"
          hervorheben
          offen={offeneBereiche.has('offizielle-anforderungen')}
          onOffen={onBereichOffen}
          hinweis={einreise.satz}
        >
          <div data-official-group={checkliste.map((gruppe) => gruppe.id).join(' ')}>
            <EinreiseKundenanzeige anzeige={einreise} satzZeigen={false} nachLand />
          </div>
        </Bereich>

        <Bereich
          id="reisende-dokumente"
          offen={offeneBereiche.has('reisende-dokumente')}
          onOffen={onBereichOffen}
          hinweis={
            fehlendeFakten.length > 0
              ? officialFehlendeAngabenText(fehlendeFakten)
              : `${anwendbareSlots.length} ${anwendbareSlots.length === 1 ? 'Person' : 'Personen'}`
          }
        >
          {registryUebernahme}
          {officialPilot}
          {unterschiede.mehrereTraveller &&
          (unterschiede.unterschiedlicheCitizenships || unterschiede.unterschiedlicheDokumente) ? (
            <p className="text-xs leading-5 text-muted-foreground">
              Diese Reisenden haben unterschiedliche Staatsbürgerschaften oder Dokumente. Jede Person wird einzeln
              betrachtet.
            </p>
          ) : null}
          {anwendbareSlots.map((slot) => (
            <ReisendenKarte
              key={slot.clientRef}
              slot={slot}
              tripStart={reise.startDate}
              tripEnd={reise.endDate}
              steuerung={onTravellerSetzen || onTravellerEntfernen ? travellerSteuerung : null}
            />
          ))}
        </Bereich>

        <Bereich
          id="tickets-buchungen"
          offen={offeneBereiche.has('tickets-buchungen')}
          onOffen={onBereichOffen}
          hinweis={
            persoenlich.tickets.length === 0
              ? 'Noch kein Ticket und keine Buchungsbestätigung'
              : punkteHinweis(persoenlich.tickets)
          }
        >
          {persoenlich.tickets.length === 0 ? (
            <p className="text-xs leading-5 text-muted-foreground">
              Noch kein Ticket und keine Buchungsbestätigung in dieser Reise.
            </p>
          ) : (
            punktListe(persoenlich.tickets)
          )}
        </Bereich>

        {persoenlich.weitere.length > 0 ? (
          <section className="wdp-other grid gap-3" data-preparation-section="weitere">
            {(['einreise', 'dokumente', 'versicherung', 'bestaetigung', 'sonstiges'] as const).map((gruppe) => {
              const gruppeItems = persoenlich.weitere.filter((item) => READINESS_GRUPPE[item.kind] === gruppe)
              if (gruppeItems.length === 0) return null
              return (
                <div key={gruppe} className="wdp-point-group grid gap-2">
                  <h4 className="wdp-group-title text-sm font-semibold text-foreground">{READINESS_GRUPPE_TITEL[gruppe]}</h4>
                  {punktListe(gruppeItems)}
                </div>
              )
            })}
          </section>
        ) : null}

        <Bereich
          id="eigene-vorbereitung"
          offen={offeneBereiche.has('eigene-vorbereitung')}
          onOffen={onBereichOffen}
          hinweis={persoenlich.eigene.length === 0 ? 'Eigene Punkte ohne amtliche Wirkung' : punkteHinweis(persoenlich.eigene)}
        >
          <EigeneReisevorbereitung
            reise={reise}
            items={persoenlich.eigene}
            onSetzen={onSetzen}
            onEntfernen={onEntfernen}
            steuerung={eigeneSteuerung}
            erstellenLabel="Punkt hinzufügen"
          />
        </Bereich>
      </div>

      {meldung && (
        <p className="wdp-feedback mt-3 text-sm leading-6 text-foreground" role="alert">
          {meldung}
        </p>
      )}
    </section>
  )
}

function punkteHinweis(items: readonly ReadinessViewItem[]): string {
  const offen = items.filter((item) => item.currentness === 'current' && item.userStatus === 'open').length
  const erledigt = items.filter((item) => item.currentness === 'current' && item.userStatus === 'done').length
  const erneut = items.filter((item) => item.currentness === 'stale').length
  const teile = [`${items.length} ${items.length === 1 ? 'Punkt' : 'Punkte'}`]
  if (offen > 0) teile.push(`${offen} offen`)
  if (erledigt > 0) teile.push(`${erledigt} erledigt`)
  if (erneut > 0) teile.push(`${erneut} erneut prüfen`)
  return teile.join(' · ')
}

function Bereich({
  id,
  hinweis,
  children,
  offen,
  onOffen,
  hervorheben = false,
}: {
  id: PreparationBereichId
  hinweis: string
  children: React.ReactNode
  offen: boolean
  onOffen: (id: PreparationBereichId, offen: boolean) => void
  hervorheben?: boolean
}) {
  return (
    <details
      open={offen}
      id={`preparation-${id}`}
      data-preparation-section={id}
      className={cn(
        'wdp-section group/bereich scroll-mt-28 min-w-0 rounded-card border bg-card',
        hervorheben ? 'border-border' : 'border-border',
      )}
    >
      <summary
        data-preparation-heading
        onClick={(event) => {
          event.preventDefault()
          onOffen(id, !offen)
        }}
        className="wdp-heading flex min-h-11 w-full min-w-0 cursor-pointer list-none items-center justify-between gap-2 rounded-card px-3 py-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 [&::-webkit-details-marker]:hidden">
        <span className="wdp-heading-copy min-w-0 flex-1">
          <span className="wdp-heading-title block max-w-full break-words text-sm font-semibold leading-5 text-foreground">{BEREICH_TITEL[id]}</span>
          <span className="wdp-heading-hint mt-0.5 block max-w-full break-words text-xs leading-5 text-muted-foreground">{hinweis}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-foreground group-open/bereich:rotate-180" aria-hidden="true" />
      </summary>
      <div className="wdp-content grid w-full min-w-0 grid-cols-1 gap-3 border-t border-border px-3 py-4 [&>p]:max-w-prose">{children}</div>
    </details>
  )
}

function standFuerKunde(status: ReadinessUserStatus, currentness: 'current' | 'stale' | 'not_applicable'): string {
  if (currentness === 'not_applicable') return 'Für diese Reise nicht anwendbar'
  return nutzerstandText(status, currentness)
}

function Vorbereitungspunkt({
  item,
  slots,
  onSetzen,
  onEntfernen,
  setzen,
  setMeldung,
}: {
  item: ReadinessViewItem
  slots: readonly Slot[]
  onSetzen?: (eingabe: {
    clientRef: string
    kind: ReadinessKind
    userStatus: ReadinessUserStatus
    countryCode: string | null
    tripItemId: string | null
    title: string | null
  }) => Promise<string | null>
  onEntfernen?: (clientRef: string) => Promise<string | null>
  setzen: (
    item: {
      clientRef: string
      kind: ReadinessKind
      countryCode: string | null
      tripItemId: string | null
      title: string | null
    },
    userStatus: ReadinessUserStatus,
  ) => Promise<void>
  setMeldung: (meldung: string) => void
}) {
  return (
    <li
      className="wdp-point grid w-full min-w-0 grid-cols-1 gap-2"
      data-readiness-kind={item.kind}
      data-readiness-status={item.userStatus}
      data-readiness-currentness={item.currentness}
    >
      <div className="wdp-point-main flex min-w-0 items-start gap-[12px]">
        <StandSymbol status={item.userStatus} currentness={item.currentness} />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-semibold text-foreground">
            {item.title ?? READINESS_ART_BEZEICHNUNG[item.kind]}
            {item.countryCode ? ` · ${landAnzeigeText(item.countryCode)}` : ''}
            {item.travellerClientRef
              ? ` · ${slots.find((slot) => slot.clientRef === item.travellerClientRef)?.label ?? 'Reisende Person'}`
              : ''}
          </p>
          <p className="mt-0.5 break-words text-xs leading-5 text-muted-foreground">
            {standFuerKunde(item.userStatus, item.currentness)}
            {' · '}
            {officialStatusText(item.official.status)}
          </p>
        </div>
      </div>
      {onSetzen && item.currentness !== 'not_applicable' && (
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2">
          <SegmentedControl<ReadinessUserStatus | ''>
            label="Dein Stand"
            value={item.currentness === 'current' ? item.userStatus : ''}
            options={[
              { id: 'open', label: 'Offen' },
              { id: 'done', label: 'Erledigt' },
              { id: 'skipped', label: 'N/A', accessibleLabel: 'Nicht relevant' },
            ]}
            onChange={status => { if (status) void setzen(item, status) }}
          />
          {item.kind === 'preparation' && onEntfernen && (
            <button
              type="button"
              className="wdp-control flex min-h-11 items-center justify-center break-words rounded-full px-3 text-center text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
              onClick={async () => {
                setMeldung('')
                const fehler = await onEntfernen(item.clientRef)
                if (fehler) setMeldung(fehler)
              }}
            >
              Entfernen
            </button>
          )}
        </div>
      )}
    </li>
  )
}

function StandSymbol({
  status,
  currentness,
}: {
  status: ReadinessUserStatus
  currentness: 'current' | 'stale' | 'not_applicable'
}) {
  if (currentness === 'stale') {
    return (
      <span className="wdp-stand-symbol flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Erneut prüfen</span>
      </span>
    )
  }
  if (status === 'done' && currentness === 'current') {
    return (
      <span className="wdp-stand-symbol flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
        <Check className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Von dir erledigt</span>
      </span>
    )
  }
  return (
    <span className="wdp-stand-symbol flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
      <AlertCircle className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">{standFuerKunde(status, currentness)}</span>
    </span>
  )
}

function staatsbuergerschaftenText(codes: readonly string[]): string {
  const namen = codes.map((code) => landAnzeigeText(code)).filter((name) => name.length > 0)
  if (namen.length === 0) return 'keine hinterlegt'
  return namen.join(', ')
}

function ReisendenZusammenfassung({
  slot,
  tripStart,
  tripEnd,
}: {
  slot: Slot
  tripStart: string | null
  tripEnd: string | null
}) {
  const citizenships = slot.traveller?.citizenships ?? []
  const codes = citizenships.map((eintrag) => eintrag.countryCode)
  const dokumente = slot.traveller?.documents ?? []
  const wohnsitz = slot.traveller?.residenceCountryCode
  const nochNichts = !wohnsitz && codes.length === 0 && dokumente.length === 0
  return (
    <div className="wdp-traveller-summary grid min-w-0 gap-1" data-traveller-summary={slot.clientRef}>
      <h5 tabIndex={-1} className="wdp-traveller-name break-words text-sm font-semibold text-foreground outline-none">{slot.label}</h5>
      {nochNichts ? (
        <p className="break-words text-xs leading-5 text-muted-foreground">Noch keine Angaben hinterlegt.</p>
      ) : (
        <>
          <p className="break-words text-xs leading-5 text-muted-foreground">
            {wohnsitz ? landPraefixText('Wohnsitz', wohnsitz) : 'Wohnsitz nicht hinterlegt'}
          </p>
          <p className="break-words text-xs leading-5 text-muted-foreground">
            Staatsbürgerschaften: {staatsbuergerschaftenText(codes)}
          </p>
        </>
      )}
      {nochNichts ? null : dokumente.length === 0 ? (
        <p className="text-xs leading-5 text-muted-foreground">Keine Reisedokument-Metadaten hinterlegt.</p>
      ) : (
        <ul className="divide-y divide-black/[0.06]">
          {dokumente.map(document => {
            const gebunden = citizenships.find(eintrag => eintrag.clientRef === document.citizenshipClientRef)
            const ablauf = dokumentAblaufGegenReise(document.expiresOn, tripStart, tripEnd)
            const datum = datumSchweiz(document.expiresOn)
            const warnung = dokumentReiseAblaufWarnung(ablauf)
            const Symbol = warnung ? AlertCircle : ablauf.art === 'unknown' ? FileQuestion : CircleCheck
            return (
              <li key={document.clientRef || document.id} className="flex min-w-0 items-start gap-2 py-2 text-meta">
                <Symbol size={16} aria-hidden="true" className={cn('mt-0.5 shrink-0', warnung ? 'text-destructive' : 'text-muted-foreground')} />
                <div>
                  {document.issuingCountryCode && `${document.issuingCountryCode}-`}{DOKUMENT_TYP_LABEL[document.documentType]}
                  {datum && <> · gültig bis <time dateTime={document.expiresOn!}>{datum}</time></>}
                  {!document.issuingCountryCode && ' · Ausstellungsland nicht hinterlegt'}
                  {!gebunden ? ' · Staatsbürgerschaft nicht zugeordnet' : gebunden.countryCode !== document.issuingCountryCode
                    ? ` · Staatsbürgerschaft ${landAnzeigeText(gebunden.countryCode)}` : null}
                  {ablauf.art !== 'expires_on_or_after_trip_end' && (
                    <p className={warnung ? 'text-destructive' : 'text-muted-foreground'}>{dokumentReiseAblaufText(ablauf)}</p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {slot.missingFacts.length > 0 ? (
        <p className="text-xs leading-5 text-muted-foreground">{officialFehlendeAngabenText(slot.missingFacts)}</p>
      ) : (
        <p className="text-xs leading-5 text-muted-foreground">Angaben erfasst</p>
      )}
    </div>
  )
}

function ReisendenKarte({
  slot,
  tripStart,
  tripEnd,
  steuerung,
}: {
  slot: Slot
  tripStart: string | null
  tripEnd: string | null
  steuerung: TripTravellerSteuerung | null
}) {
  const entwurf = steuerung?.entwurf(slot.clientRef) ?? null
  const intent = steuerung?.intent(slot.clientRef)
  const statusRef = React.useRef<HTMLParagraphElement>(null)
  const entfernenRef = React.useRef<HTMLButtonElement>(null)
  const programmFokus = React.useRef(false)
  const focusTarget = steuerung?.focusTarget ?? null
  const phase = intent?.phase ?? null
  const fokusVerbraucht = steuerung?.fokusVerbraucht
  React.useEffect(() => {
    if (!focusTarget || focusTarget !== slot.clientRef || !phase) return
    const ziel = phase === 'idle' ? entfernenRef.current : statusRef.current
    if (!ziel) return
    programmFokus.current = true
    ziel.focus()
    programmFokus.current = false
    if (document.activeElement === ziel) fokusVerbraucht?.()
  }, [focusTarget, fokusVerbraucht, phase, slot.clientRef])

  const zuordnungen = entwurf?.citizenships.map((eintrag, index) => ({
    ref: eintrag.clientRef,
    label: eintrag.countryCode ? landAnzeigeText(eintrag.countryCode) : `Ohne Länderangabe ${index + 1}`,
  })) ?? []
  const gesperrt = steuerung ? steuerung.speichernGesperrt(slot.clientRef) : true
  const abwesend = Boolean(entwurf && entwurf.hadPresent && entwurf.membership === 'absent' && !entwurf.reentry)

  return (
    <article
      data-preparation-traveller={slot.clientRef}
      data-traveller-phase={intent?.phase ?? 'leer'}
      className="wdp-traveller grid w-full min-w-0 max-w-full grid-cols-1 gap-2"
      onFocusCapture={(event) => {
        if (!steuerung || programmFokus.current) return
        if (!event.nativeEvent.isTrusted) return
        steuerung.interaktion()
      }}
    >
      <ReisendenZusammenfassung slot={slot} tripStart={tripStart} tripEnd={tripEnd} />
      {steuerung && entwurf ? (
        <details className="wdp-traveller-editor group/traveller w-full min-w-0">
          <summary className="wdp-editor-toggle flex min-h-11 w-full cursor-pointer list-none items-center justify-between gap-2 rounded-full px-1 text-sm font-semibold break-words text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 [&::-webkit-details-marker]:hidden">
            Angaben bearbeiten
            <ChevronDown className="h-4 w-4 group-open/traveller:rotate-180" aria-hidden="true" />
          </summary>
          <form
            className="wdp-traveller-form mt-2 grid w-full min-w-0 max-w-full grid-cols-1 gap-2 [&>*]:min-w-0 [&>*]:max-w-full [&>p]:max-w-prose [&_.grid]:w-full [&_.grid]:min-w-0 [&_.grid]:max-w-full [&_.grid]:grid-cols-1 [&_select]:max-w-full [&_input]:max-w-full"
            onSubmit={(event) => {
              event.preventDefault()
              steuerung.speichern(slot.clientRef)
            }}
          >
            <p className="text-xs leading-5 text-muted-foreground">
              Offizielle Prüfung noch nicht verfügbar. Angaben werden nur erfasst, nicht bewertet.
              {slot.missingFacts.length === 0 ? ' Angaben erfasst.' : ' Für eine zuverlässige Prüfung fehlen Angaben.'}
            </p>
            <fieldset className="wdp-fieldset grid w-full min-w-0 max-w-full grid-cols-1 gap-2">
              <legend className="text-xs font-medium text-foreground">Staatsbürgerschaften</legend>
              {entwurf.citizenships.map((zeile, index) => (
                <div key={zeile.clientRef} className="grid min-w-0 gap-2">
                  <LandFeld
                    auswahlUmbruch
                    label={`Staatsbürgerschaft ${index + 1}`}
                    value={zeile.countryCode}
                    onChange={(naechsterCode) => steuerung.staatsbuergerschaftSetzen(slot.clientRef, zeile.clientRef, naechsterCode)}
                    optional={false}
                  />
                  {entwurf.citizenships.length > 1 ? (
                    <button
                      type="button"
                      className="wdp-control min-h-11 justify-self-start rounded-full px-3 text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                      onClick={() => steuerung.staatsbuergerschaftEntfernen(slot.clientRef, zeile.clientRef)}
                    >
                      Entfernen
                    </button>
                  ) : null}
                </div>
              ))}
              {entwurf.citizenships.length < 8 ? (
                <button
                  type="button"
                  className="wdp-control min-h-11 justify-self-start rounded-full px-3 text-xs font-semibold text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                  onClick={() => steuerung.staatsbuergerschaftHinzufuegen(slot.clientRef)}
                >
                  Weitere Staatsbürgerschaft
                </button>
              ) : null}
            </fieldset>
            <LandFeld
              auswahlUmbruch
              label="Wohnsitzland, falls relevant"
              value={entwurf.residenceCountryCode ?? ''}
              onChange={(countryCode) => steuerung.wohnsitzSetzen(slot.clientRef, countryCode)}
            />
            <fieldset className="wdp-fieldset grid w-full min-w-0 max-w-full grid-cols-1 gap-2">
              <legend className="text-xs font-medium text-foreground">Reisedokumente</legend>
              {entwurf.documents.map((document, index) => (
                <div key={document.clientRef} className="wdp-document grid w-full min-w-0 gap-2 rounded-card bg-muted px-3 py-3">
                  <label className="grid gap-1 text-xs font-medium text-foreground">
                    Dokument {index + 1}
                    <AuswahlMitUmbruch text={document.documentType ? DOKUMENT_TYP_LABEL[document.documentType] : 'Noch nicht angegeben'}>
                      <select
                        value={document.documentType}
                        onChange={(event) =>
                          steuerung.dokumentSetzen(slot.clientRef, document.clientRef, {
                            documentType: event.target.value as TravellerDocumentType | '',
                          })
                        }
                        className="wdp-field min-h-11 w-full min-w-0 rounded-control border border-input bg-card px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                      >
                        <option value="">Noch nicht angegeben</option>
                        <option value="passport">{DOKUMENT_TYP_LABEL.passport}</option>
                        <option value="national_id">{DOKUMENT_TYP_LABEL.national_id}</option>
                        {document.documentType === 'unknown' ? <option value="unknown">{DOKUMENT_TYP_LABEL.unknown}</option> : null}
                      </select>
                    </AuswahlMitUmbruch>
                  </label>
                  {document.documentType ? (
                    <>
                      <LandFeld
                        auswahlUmbruch
                        label="Ausstellendes Land"
                        value={document.issuingCountryCode}
                        onChange={(issuingCountryCode) =>
                          steuerung.dokumentSetzen(slot.clientRef, document.clientRef, { issuingCountryCode })
                        }
                      />
                      <label className="grid gap-1 text-xs font-medium text-foreground">
                        Ablaufdatum, falls bekannt
                        <input
                          type="date"
                          value={document.expiresOn}
                          onChange={(event) =>
                            steuerung.dokumentSetzen(slot.clientRef, document.clientRef, { expiresOn: event.target.value })
                          }
                          className="wdp-field min-h-11 w-full min-w-0 rounded-control border border-input bg-card px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                        />
                      </label>
                      <DokumentReiseAblaufHinweis
                        expiresOn={document.expiresOn || null}
                        tripStart={tripStart}
                        tripEnd={tripEnd}
                      />
                      <label className="grid gap-1 text-xs font-medium text-foreground">
                        Zugeordnete Staatsbürgerschaft
                        <AuswahlMitUmbruch text={zuordnungen.find(({ ref }) => ref === document.citizenshipClientRef)?.label ?? 'Noch nicht zugeordnet'}>
                          <select
                            value={document.citizenshipClientRef ?? ''}
                            onChange={(event) =>
                              steuerung.dokumentSetzen(slot.clientRef, document.clientRef, {
                                citizenshipClientRef: event.target.value || null,
                              })
                            }
                            className="wdp-field min-h-11 w-full min-w-0 rounded-control border border-input bg-card px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                          >
                            <option value="">Noch nicht zugeordnet</option>
                            {zuordnungen.map(({ ref, label }) => (
                              <option key={ref} value={ref}>{label}</option>
                            ))}
                          </select>
                        </AuswahlMitUmbruch>
                      </label>
                    </>
                  ) : null}
                  {entwurf.documents.length > 1 ? (
                    <button
                      type="button"
                      className="wdp-control min-h-11 justify-self-start rounded-full px-3 text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                      onClick={() => steuerung.dokumentEntfernen(slot.clientRef, document.clientRef)}
                    >
                      Dokument entfernen
                    </button>
                  ) : null}
                </div>
              ))}
              {entwurf.documents.length < 12 ? (
                <button
                  type="button"
                  className="wdp-control min-h-11 justify-self-start rounded-full px-3 text-xs font-semibold text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                  onClick={() => steuerung.dokumentHinzufuegen(slot.clientRef)}
                >
                  Weiteres Dokument
                </button>
              ) : null}
            </fieldset>
            <p className="text-xs leading-5 text-muted-foreground">{SENSITIVE_HINWEIS}</p>
            <div className="grid w-full grid-cols-1 gap-2">
              <button
                type="submit"
                disabled={gesperrt}
                className="wdp-control wdp-primary flex min-h-11 w-full items-center justify-center break-words rounded-full bg-primary px-4 text-center text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground"
              >
                Angaben speichern
              </button>
            </div>
          </form>
          {intent && intent.satz ? (
            <p ref={statusRef} tabIndex={-1} role={intent.phase === 'not_sent' ? 'alert' : 'status'} className="break-words text-sm leading-6 text-muted-foreground outline-none">
              {intent.satz}
              {intent.phase === 'accepted' && intent.refresh === 'unclear' ? ' Ob die Reise neu geladen wurde, ist nicht bekannt.' : ''}
              {intent.phase === 'consistent' ? ' Die geladenen Angaben stimmen mit der letzten Speicherung überein.' : ''}
            </p>
          ) : (
            <p ref={statusRef} tabIndex={-1} className="sr-only outline-none" />
          )}
          {entwurf.conflict ? (
            <div className="grid w-full grid-cols-1 gap-2">
              <p className="break-words text-sm leading-6 text-muted-foreground">Die geladenen Angaben haben sich geändert. Speichern bleibt zu, bis du eine Möglichkeit wählst.</p>
              <button type="button" className="wdp-control min-h-11 rounded-full px-3 text-xs font-semibold text-foreground" onClick={() => steuerung.neuLaden(slot.clientRef)}>
                Neu laden
              </button>
              <button type="button" className="wdp-control min-h-11 rounded-full px-3 text-xs font-semibold text-foreground" onClick={() => steuerung.eingabenBehalten(slot.clientRef)}>
                Meine Eingaben behalten
              </button>
            </div>
          ) : null}
          {abwesend ? (
            <div className="grid w-full grid-cols-1 gap-2">
              <p className="break-words text-sm leading-6 text-muted-foreground">Die gespeicherten Angaben für diesen Reiseplatz sind nicht mehr vorhanden. Der Platz in der Personenzahl bleibt. Eine Person im Konto-Register wurde nicht gelöscht.</p>
              <button type="button" className="wdp-control min-h-11 rounded-full px-3 text-xs font-semibold text-foreground" onClick={() => steuerung.neuErfassen(slot.clientRef)}>
                Angaben für diesen Platz neu erfassen
              </button>
            </div>
          ) : null}
          {intent?.guestBlocked ? (
            <button type="button" className="wdp-control min-h-11 rounded-full px-3 text-xs font-semibold text-foreground" onClick={() => steuerung.gespeicherteReiseLaden()}>
              Gespeicherte Reise laden
            </button>
          ) : null}
          {slot.persisted && entwurf.membership === 'present' ? (
            intent?.phase === 'confirm_remove' ? (
              <div
                className="grid w-full grid-cols-1 gap-2"
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return
                  event.preventDefault()
                  steuerung.entfernenAbbrechen(slot.clientRef)
                  entfernenRef.current?.focus()
                }}
              >
                <p className="break-words text-sm leading-6 text-muted-foreground">{intent.satz}</p>
                <button type="button" className="wdp-control min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => steuerung.entfernenBestaetigen(slot.clientRef)}>
                  Entfernen bestätigen
                </button>
                <button
                  type="button"
                  className="wdp-control min-h-11 rounded-full px-3 text-xs font-semibold text-muted-foreground"
                  onClick={() => {
                    steuerung.entfernenAbbrechen(slot.clientRef)
                    entfernenRef.current?.focus()
                  }}
                >
                  Abbrechen
                </button>
              </div>
            ) : (
              <button
                ref={entfernenRef}
                type="button"
                className="wdp-control min-h-11 rounded-full px-3 text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15"
                onClick={() => steuerung.entfernenAnfragen(slot.clientRef)}
              >
                Angaben entfernen
              </button>
            )
          ) : null}
        </details>
      ) : null}
    </article>
  )
}

function DokumentReiseAblaufHinweis({
  expiresOn,
  tripStart,
  tripEnd,
}: {
  expiresOn: string | null
  tripStart: string | null
  tripEnd: string | null
}) {
  const ablauf = dokumentAblaufGegenReise(expiresOn, tripStart, tripEnd)
  return (
    <p
      role="status"
      className={
        dokumentReiseAblaufWarnung(ablauf)
          ? 'break-words text-sm leading-6 text-red-800'
          : 'break-words text-sm leading-6 text-muted-foreground'
      }
    >
      {dokumentReiseAblaufText(ablauf)}
    </p>
  )
}
