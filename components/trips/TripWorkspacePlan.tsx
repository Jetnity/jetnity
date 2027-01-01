'use client'

// Der Reiseplan: Route, Aufenthalt, Tag und Strecke in einer Fläche, daneben die Karte.
//
// Anlegen, Bearbeiten, Verschieben und Löschen laufen hier zusammen, auch wenn sie im
// Detail eines Eintrags beginnen. Der Editor ersetzt den Inhalt der Fläche. Ein
// unveränderter Editor schliesst beim Verlassen, ein angefangener Entwurf bleibt.

import * as React from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Check, Plus } from 'lucide-react'

import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import { planFokusZurueck, usePlanEditorLifecycle } from '@/components/trips/usePlanEditorLifecycle'
import Aufenthalt from '@/components/trips/reiseplan/Aufenthalt'
import EintragSchnellwahl from '@/components/trips/reiseplan/EintragSchnellwahl'
import InDeinerReise from '@/components/trips/reiseplan/InDeinerReise'
import PlanEintrag, { FlughafenWechsel } from '@/components/trips/reiseplan/PlanEintrag'
import OrtHinzufuegen from '@/components/trips/reiseplan/OrtHinzufuegen'
import PlanRahmen from '@/components/trips/reiseplan/PlanRahmen'
import { ReiseRahmenKontext } from '@/components/trips/reiseplan/ReiseRahmen'
import Reiseablauf, { zumTag } from '@/components/trips/reiseplan/Reiseablauf'
import Route from '@/components/trips/reiseplan/Route'
import StoppForm from '@/components/trips/reiseplan/StoppForm'
import Strecke, { StreckenHinweis } from '@/components/trips/reiseplan/Strecke'
import Tagesansicht from '@/components/trips/reiseplan/Tagesansicht'
import Tagesleiste from '@/components/trips/reiseplan/Tagesleiste'
import { useOrtHinzufuegen } from '@/components/trips/reiseplan/useOrtHinzufuegen'
import { HAUPTKNOPF, NEBENKNOPF, RUECKWEG, TEXTKNOPF } from '@/components/trips/reiseplan/knoepfe'
import { StadtbildMiniatur, StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import Tageswetter from '@/components/trips/wetter/Tageswetter'
import { landName } from '@/lib/country/darstellung'
import type { MobilityManuellEingabe } from '@/lib/mobility/schema'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import type { ReadinessViewItem } from '@/lib/readiness/domain'
import type { PreparationZiel } from '@/lib/readiness/preparation-premium-experience-5'
import { mitSatzpunkt, tagKurz } from '@/lib/trips/datum-anzeige'
import { istManuellerFlug } from '@/lib/trips/flug-manuell'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import { offenInReise } from '@/lib/trips/organisieren/offen'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import {
  alleEintragIds,
  aufenthaltText,
  neuerEintrag,
  planStrecken,
  streckeVorgabe,
  streckenUmAufenthalt,
  tageText,
  ueberschneidungenJeEintrag,
  verschiebeAenderung,
  type PlanStrecke,
} from '@/lib/trips/reiseplan'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import type { PlanpunktFormular } from '@/lib/trips/schema'
import { gespeicherteKosten, vorbereitungenFuerPunkt } from '@/lib/trips/trip-plan-integrated/day'
import { manuellBearbeitbar, type PlanAenderung } from '@/lib/trips/trip-plan-integrated/manual'
import { tripMovements } from '@/lib/trips/trip-plan-integrated/movements'
import { tagesvorschauLesen } from '@/lib/trips/rp02-tagesnavigation-1/modell'
import { planTagNavigator, planTageFolgen } from '@/lib/trips/trip-plan-premium-experience-4'
import { lokalePlanzeit, tagesTimelineAbleiten } from '@/lib/trips/trip-timeline-core-1'
import { tripZeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import { darfFokussieren } from '@/lib/trips/ux-u1b-route-detail-1/anordnung'
import { hinweisText, type Hinweis } from '@/lib/trips/ux-u1b-route-detail-1/hinweis'
import { kanteAufloesen, routeModell } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import type { Trip, TripDay, TripItem, TripItemKind, TripSource } from '@/types/trips'

/** Was das Detail eines Eintrags im Reiseplan auslöst. */
export type PlanAktionen = {
  bearbeiten: (punkt: TripItem, ausloeser: HTMLElement) => void
  verschieben: (punkt: TripItem, tagId: string) => Promise<string | null>
  loeschen: (punkt: TripItem) => void
}

/** `flugroute` öffnet im Detail gleich Flughäfen und Zeiten, `ersetzen` tritt an die Stelle des Formulars. */
export type PunktOeffnen = { flugroute?: Pick<EintragVorgabe, 'von' | 'nach'>; ersetzen?: boolean }

type Auftrag = { nummer: number; ort: string } & (
  | { art: 'neu'; vorgabe: EintragVorgabe }
  | { art: 'bearbeiten'; punkt: TripItem }
)
type Erfolg = {
  ort: string
  text: string
  tagId?: string | null
  /** Im Ablauf steht die Meldung an diesem Tag statt über dem ganzen Plan. */
  anTag?: string | null
  /** Der eben hinzugefügte Ort, für «Bearbeiten» gleich daneben. */
  punktId?: string
}

/** «Ort hinzufügen» dieses Tages. */
const ortKnopf = (wurzel: HTMLElement | null, tagId: string) => wurzel?.querySelector<HTMLElement>(`[data-ablauf-tag="${CSS.escape(tagId)}"] [data-plan-ort]`) ?? null

/** Die Adresse, an der ein Editor geöffnet wurde. Nur dort steht er offen da. */
const ortSchluessel = (tagId: string | null, kanteId: string | null, punktId?: string) => JSON.stringify([tagId, kanteId, punktId ?? null])

export default function TripWorkspacePlan({
  reise,
  ohneTag,
  quelle,
  onReiseGespeichert,
  Reihenfolge,
  onTagWechseln,
  onPunktAnlegen,
  onPunktBearbeiten,
  onPunktEntfernen,
  onPunktOeffnen,
  onVerbindungAnlegen,
  readinessItems = [],
  onPreparation,
  gewaehlterPunktId,
  detail,
  detailHerkunft,
  detailFokusRef,
  onDetailSchliessen,
  hinweis = null,
  kanonischerTagId = null,
  onZurRoute,
  onEditorAktiv,
  onZurUebersicht,
  kanteId = null,
  kanteUnlesbar = false,
  onKanteWaehlen,
  onAlleVerbindungen,
  onStreckeSuchen,
  onEtappensuche,
  onAendern,
  eintragAnfrage = null,
  onAnfrageUebernommen,
  aktionen,
}: {
  reise: Trip
  ohneTag: TripItem[]
  quelle?: TripSource
  onReiseGespeichert?: (graph: Trip) => void
  /** Optionaler Verbraucher im vorbereiteten Plan. Im regulären Arbeitsbereich nicht gesetzt. */
  Reihenfolge?: React.ComponentType<{
    reise: Trip; tagId: string; quelle: TripSource
    onBestaetigt: (graph: Trip) => void; onOffen: (offen: boolean) => void
  }>
  onTagWechseln: (tagId: string) => void
  onPunktAnlegen: (tagId: string, eingabe: PlanpunktFormular) => Promise<string | null>
  onPunktBearbeiten?: (original: TripItem, change: PlanAenderung) => Promise<string | null>
  onPunktEntfernen: (tagId: string, punktId: string) => Promise<string | null>
  onPunktOeffnen?: (punktId: string, optionen?: PunktOeffnen) => void
  onVerbindungAnlegen?: (values: MobilityManuellEingabe) => Promise<string | null>
  readinessItems?: readonly ReadinessViewItem[]
  onPreparation?: (ziel: PreparationZiel) => void
  /** Offenes Detail. Der Plan bleibt dahinter an seiner Stelle. */
  gewaehlterPunktId?: string
  detail?: React.ReactNode
  /** Rückweg, wenn das Detail nicht aus dem Reiseplan geöffnet wurde. */
  detailHerkunft?: string
  detailFokusRef?: React.Ref<HTMLButtonElement>
  onDetailSchliessen?: () => void
  hinweis?: Hinweis | null
  kanonischerTagId?: string | null
  onZurRoute?: () => void
  /** `true`, solange ein Entwurf oder ein Vorgang verloren ginge. */
  onEditorAktiv?: (aktiv: boolean) => void
  /** Nur gesetzt, wenn dieser Ort aus der Übersicht geöffnet wurde. */
  onZurUebersicht?: () => void
  kanteId?: string | null
  kanteUnlesbar?: boolean
  onKanteWaehlen?: (kanteId: string, tagId: string) => void
  onAlleVerbindungen?: () => void
  /** Öffnet «Organisieren» an dieser Strecke. Die Suche selbst beginnt erst dort. */
  onStreckeSuchen?: (strecke: PlanStrecke) => void
  onEtappensuche?: (kategorie: 'fluege' | 'unterkunft' | 'aktivitaeten', etappeId: string, hotelOrtKey?: string) => void
  onAendern?: (bereich: 'zeitraum' | 'etappen') => void
  /** «Selbst eintragen» aus der Übersicht. Jede neue Nummer öffnet den Editor einmal. */
  eintragAnfrage?: { nummer: number; vorgabe: EintragVorgabe } | null
  onAnfrageUebernommen?: () => void
  aktionen?: React.Ref<PlanAktionen>
}) {
  const root = React.useRef<HTMLElement>(null)
  const panel = React.useRef<HTMLDivElement>(null)
  const editorTrigger = React.useRef<HTMLElement | null>(null)
  const erfolgRef = React.useRef<HTMLDivElement>(null)
  const meldungRef = React.useRef<HTMLParagraphElement>(null)
  const meldungOp = React.useRef<number | null>(null)
  const meldungFokus = React.useRef<number | null>(null)
  const tripIdRef = React.useRef(reise.id)

  // Hinter einem offenen Detail bleibt der Plan stehen, wie er war. So führt der Weg zurück genau dorthin.
  const [stand, setStand] = React.useState({ tagId: kanonischerTagId, kanteId })
  const detailOffen = Boolean(gewaehlterPunktId)
  if (!detailOffen && (stand.tagId !== kanonischerTagId || stand.kanteId !== kanteId)) setStand({ tagId: kanonischerTagId, kanteId })
  const tagId = detailOffen && reise.days.some((tag) => tag.id === stand.tagId) ? stand.tagId : kanonischerTagId
  const kante = detailOffen ? stand.kanteId : kanteId
  const ort = ortSchluessel(kanonischerTagId, kanteId, gewaehlterPunktId)
  const ortRef = React.useRef(ort)
  React.useLayoutEffect(() => { ortRef.current = ort })

  const leben = usePlanEditorLifecycle(tagId ?? '')
  const [geseheneReise, setGeseheneReise] = React.useState(reise.id)
  const [auftrag, setAuftrag] = React.useState<Auftrag | null>(null)
  const [begonnen, setBegonnen] = React.useState(false)
  const [folgeOffen, setFolgeOffen] = React.useState(false)
  const [nummer, setNummer] = React.useState(0)
  const [erledigteAnfrage, setErledigteAnfrage] = React.useState(0)
  const [ueberblickTag, setUeberblickTag] = React.useState<string | null>(null)
  const [zielOhneTage, setZielOhneTage] = React.useState<string | null>(null)
  const [zielForm, setZielForm] = React.useState<{ ort: string } | null>(null)
  const [position, setPosition] = React.useState<{ lat: number; lng: number } | null>(null)
  const [platzieren, setPlatzieren] = React.useState(false)
  const [meldung, setMeldung] = React.useState('')
  const [erfolg, setErfolg] = React.useState<Erfolg | null>(null)
  /** Einträge vor dem Speichern. Der eine, der danach dazukommt, ist der neue. */
  const [bekannt, setBekannt] = React.useState<{ ids: ReadonlySet<string>; vorgabe: EintragVorgabe | null; alsOrt?: boolean } | null>(null)
  const [neuerFlug, setNeuerFlug] = React.useState<{ id: string; flugroute: PunktOeffnen['flugroute'] } | null>(null)
  const [schnellwahl, setSchnellwahl] = React.useState<{ tagId: string; ort: string; amTag?: boolean } | null>(null)
  const [sprung, setSprung] = React.useState(0)
  /** Nach einem Fehler beim Löschen: der Tag, an dem die Meldung steht. */
  const [meldungTag, setMeldungTag] = React.useState<string | null>(null)
  const rahmen = React.useContext(ReiseRahmenKontext)
  const schnellwahlOrt = `${ort}:${ueberblickTag ?? ''}:${zielOhneTage ?? ''}`

  const ortWahl = useOrtHinzufuegen({
    reise,
    anlegen: async (zielTag, eingabe) => {
      if (!reise.days.some((eintrag) => eintrag.id === zielTag)) return 'Dieser Tag ist nicht mehr in der Reise.'
      const vorher = alleEintragIds(reise)
      const fehler = await onPunktAnlegen(zielTag, eingabe)
      if (!fehler) setBekannt({ ids: vorher, vorgabe: null, alsOrt: true })
      return fehler
    },
    onGespeichert: (zielTag) => zumOrtKnopf(zielTag),
  })
  /** Der Fokus kehrt zum Tag zurück, auch wenn die Fläche selbst schon weg ist. */
  const zumOrtKnopf = (zielTag: string) => requestAnimationFrame(() => {
    const knopf = ortKnopf(root.current, zielTag)
    if (!knopf || knopf.getClientRects().length === 0) return
    knopf.focus({ preventScroll: true })
    knopf.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  })
  const ortSchliessen = () => {
    if (!ortWahl.stand || ortWahl.laeuft) return
    zumOrtKnopf(ortWahl.stand.tagId)
    ortWahl.schliessen()
  }

  const oeffnen = (neu: { art: 'neu'; vorgabe: EintragVorgabe } | { art: 'bearbeiten'; punkt: TripItem }, anOrt: string) => {
    setNummer(nummer + 1)
    setAuftrag({ ...neu, nummer: nummer + 1, ort: anOrt })
    setBegonnen(false)
    setErfolg(null)
    setMeldung('')
    setZielForm(null)
    setSchnellwahl(null)
  }

  if (geseheneReise !== reise.id) {
    setGeseheneReise(reise.id)
    leben.fremdeReise()
    setAuftrag(null)
    setBegonnen(false)
    setZielForm(null)
    setZielOhneTage(null)
    setUeberblickTag(null)
    setBekannt(null)
    setMeldung('')
    setErfolg(null)
    setSchnellwahl(null)
    ortWahl.zuruecksetzen()
  } else {
    if (eintragAnfrage && eintragAnfrage.nummer !== erledigteAnfrage) {
      setErledigteAnfrage(eintragAnfrage.nummer)
      setSchnellwahl(null)
      oeffnen({ art: 'neu', vorgabe: eintragAnfrage.vorgabe }, ortSchluessel(eintragAnfrage.vorgabe.tagId, null))
    } else if (auftrag && auftrag.ort !== ort && !begonnen) {
      setAuftrag(null)
    }
    if (erfolg && erfolg.ort !== ort) setErfolg(null)
    if (zielForm && zielForm.ort !== ort) setZielForm(null)
    if (zielOhneTage && (tagId || kante)) setZielOhneTage(null)
    if (schnellwahl && schnellwahl.ort !== schnellwahlOrt) setSchnellwahl(null)
    // Ein anderer Tag oder ein Formular: Die Eingabe schliesst, der angefangene Text bleibt für diesen Tag stehen.
    if (ortWahl.stand && !ortWahl.laeuft && (ortWahl.stand.ort !== schnellwahlOrt || auftrag || zielForm || schnellwahl)) ortWahl.schliessen()
  }

  const editorSichtbar = auftrag !== null && auftrag.ort === ort
  const geparkt = auftrag !== null && !editorSichtbar

  const loeschungAktuellRef = React.useRef(leben.loeschungAktuell)
  const fokusAktuellRef = React.useRef(leben.fokusAktuell)
  React.useLayoutEffect(() => {
    tripIdRef.current = reise.id
    loeschungAktuellRef.current = leben.loeschungAktuell
    fokusAktuellRef.current = leben.fokusAktuell
  }, [reise.id, leben.loeschungAktuell, leben.fokusAktuell])
  // Jeder geöffnete Editor gehört zu einer eigenen Generation, auch der aus der Übersicht.
  const { oeffnen: generationOeffnen } = leben
  React.useLayoutEffect(() => {
    if (auftrag) generationOeffnen()
  }, [auftrag?.nummer, generationOeffnen]) // eslint-disable-line react-hooks/exhaustive-deps -- nur ein neuer Auftrag zählt
  React.useEffect(() => {
    if (eintragAnfrage && eintragAnfrage.nummer === erledigteAnfrage) onAnfrageUebernommen?.()
  }, [eintragAnfrage, erledigteAnfrage, onAnfrageUebernommen])
  React.useEffect(() => {
    onEditorAktiv?.(folgeOffen || (auftrag !== null && begonnen) || leben.loescht || ortWahl.offen)
  }, [auftrag, begonnen, leben.loescht, onEditorAktiv, folgeOffen, ortWahl.offen])
  React.useEffect(() => {
    if (!meldung || meldungOp.current == null || meldungFokus.current == null) return
    if (!loeschungAktuellRef.current(meldungOp.current) || !fokusAktuellRef.current(meldungFokus.current)) return
    if (darfFokussieren(meldungRef.current)) meldungRef.current.focus({ preventScroll: true })
  }, [meldung])
  React.useEffect(() => {
    const stop = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('[hidden], [inert]')) event.target.blur()
    }
    document.addEventListener('focusin', stop, true)
    return () => document.removeEventListener('focusin', stop, true)
  }, [])

  const chronologie = React.useMemo(() => chronologischeLaeufe(reise), [reise])
  const tagesvorschau = React.useMemo(() => tagesvorschauLesen(reise), [reise])
  const routeTage: readonly TripDay[] = tagesvorschau.chronologieGueltig
    ? tagesvorschau.tage.map((eintrag) => eintrag.kanonisch)
    : reise.days
  const route = React.useMemo(() => routeModell(reise), [reise])
  const strecken = React.useMemo(() => planStrecken(reise, ohneTag), [reise, ohneTag])
  const konflikte = React.useMemo(() => ueberschneidungenJeEintrag(
    tripZeitpruefung(reise, ohneTag), [...reise.days.flatMap((tag) => tag.items), ...ohneTag], reise.days,
  ), [reise, ohneTag])
  const flughafenWechsel = React.useMemo(() => {
    const bewegungen = tripMovements(reise)
    return bewegungen.results.flatMap((ergebnis) => {
      const bedarf = bewegungen.needs.find((kandidat) => kandidat.id === ergebnis.id)
      return ergebnis.state === 'missing_in_plan' && bedarf?.from && bedarf.to ? [{ punktId: ergebnis.sourceItemId, von: bedarf.from, nach: bedarf.to }] : []
    })
  }, [reise])

  const tag = tagId ? reise.days.find((kandidat) => kandidat.id === tagId) ?? null : null
  const lauf = tag && chronologie.gueltig ? chronologie.laeufe.find((kandidat) => kandidat.tage.some((eintrag) => eintrag.id === tag.id)) : undefined
  const etappe = reise.stages.find((kandidat) => kandidat.id === (zielOhneTage ?? lauf?.stageId ?? tag?.stageId)) ?? null
  const tage: readonly TripDay[] = zielOhneTage ? [] : lauf?.tage ?? (tag ? reise.days : [])
  const kanteWahl = kanteAufloesen(route.zeilen, kante)
  const strecke = kanteWahl.art === 'eindeutig' ? strecken.find((kandidat) => kandidat.kante.id === kanteWahl.zeile.kanteId) : undefined
  const kanteHinweis = kanteUnlesbar ? 'unlesbar' as const : kanteWahl.art === 'mehrdeutig' || kanteWahl.art === 'nicht-verfuegbar' ? kanteWahl.art : null
  const ueberblick = Boolean(etappe) && (zielOhneTage !== null || tag === null || ueberblickTag === tag.id)
  const navigator = tag && chronologie.gueltig ? planTagNavigator(planTageFolgen(chronologie.laeufe), tag.id) : null
  const ansicht = strecke ? 'strecke' : zielOhneTage || tag ? 'aufenthalt' : 'route'
  // Im Rahmen der Reise stehen alle Tage untereinander. Ohne Rahmen oder bei doppelten Tagesnummern bleibt es bei einem Tag.
  const durchgehend = rahmen !== null && chronologie.gueltig && reise.days.length > 0
  const ablauf = durchgehend && ansicht !== 'strecke' && !zielOhneTage && !(ueberblick && tag)
  const naechteOffen = React.useMemo(() => durchgehend ? offenInReise(reise, ohneTag, heutigesDatum()).naechte : [], [durchgehend, reise, ohneTag])
  const mehrfach = Boolean(etappe) && chronologie.gueltig && chronologie.laeufe.filter((kandidat) => kandidat.stageId === etappe?.id).length > 1

  // Ein anderer Inhalt beginnt oben. Beim Wechsel zwischen Tagen bleibt die Lage stehen.
  const inhaltSchluessel = `${editorSichtbar ? `editor:${auftrag.nummer}` : zielForm ? 'ziel' : detailOffen ? `eintrag:${gewaehlterPunktId}` : ablauf ? 'ablauf' : ansicht}:${ablauf ? '' : ansicht === 'aufenthalt' ? lauf?.schluessel ?? zielOhneTage ?? '' : kante ?? ''}`
  const letzterInhalt = React.useRef(inhaltSchluessel)
  React.useLayoutEffect(() => {
    if (letzterInhalt.current === inhaltSchluessel) return
    letzterInhalt.current = inhaltSchluessel
    const flaeche = panel.current
    if (!flaeche || !darfFokussieren(flaeche)) return
    if (ablauf && tagId && !detailOffen && zumTag(flaeche, tagId)) return
    const oben = flaeche.getBoundingClientRect().top
    const kopf = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
    if (oben < kopf || oben > window.innerHeight * 0.6) window.scrollBy({ top: oben - kopf - 20, behavior: 'instant' })
  }, [inhaltSchluessel, ablauf, tagId, detailOffen])

  const punktVon = (punktId: string) => [...reise.days.flatMap((eintrag) => eintrag.items), ...ohneTag].find((punkt) => punkt.id === punktId)
  const tagNochDa = (id: string) => id === '' || reise.days.some((eintrag) => eintrag.id === id)

  const eintragen = (vorgabe: EintragVorgabe, ausloeser: HTMLElement | null) => {
    editorTrigger.current = ausloeser
    setSchnellwahl(null)
    oeffnen({ art: 'neu', vorgabe }, ort)
  }
  const hinzufuegen = (ausloeser: HTMLElement | null = null) => {
    const ziel = tag ?? tage[0] ?? reise.days[0]
    if (!ziel) return
    editorTrigger.current = ausloeser ?? (document.activeElement as HTMLElement | null)
    setErfolg(null)
    setMeldung('')
    setSchnellwahl({ tagId: ziel.id, ort: schnellwahlOrt })
  }
  /** Aus der Tagesleiste, von der Karte oder aus einer Meldung: den Tag wählen und dorthin springen. */
  const springen = (id: string) => {
    setUeberblickTag(null)
    setZielOhneTage(null)
    setSprung((stand) => stand + 1)
    onTagWechseln(id)
  }
  const tagWahl = durchgehend ? rahmen.tagWahl : null
  React.useLayoutEffect(() => {
    if (!tagWahl || (!ablauf && ansicht !== 'strecke')) return
    tagWahl(springen)
    return () => tagWahl(null)
  })
  const ortOeffnen = (zielTag: string, ausloeser: HTMLElement) => {
    editorTrigger.current = ausloeser
    setErfolg(null)
    setMeldung('')
    setSchnellwahl(null)
    ortWahl.oeffnen(zielTag, schnellwahlOrt)
  }
  const schnellwahlSchliessen = () => {
    const trigger = editorTrigger.current
    setSchnellwahl(null)
    requestAnimationFrame(() => {
      if (trigger?.isConnected && trigger.getClientRects().length > 0) {
        trigger.focus()
        trigger.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
    })
  }
  const schnellwahlWaehlen = (kind: TripItemKind) => {
    if (!schnellwahl) return
    const zielTag = schnellwahl.tagId
    setSchnellwahl(null)
    eintragen({ kind, tagId: zielTag }, editorTrigger.current)
  }
  const schnellwahlLabel = (() => {
    if (!schnellwahl) return ''
    const ziel = reise.days.find((eintrag) => eintrag.id === schnellwahl.tagId)
    return ziel ? `Für ${tagKurz(ziel.dayDate) ?? `Tag ${ziel.dayIndex}`}` : 'Für diesen Reisetag'
  })()
  const schnellwahlFlaeche = schnellwahl && !editorSichtbar ? (
    <EintragSchnellwahl
      tagLabel={schnellwahlLabel}
      onWaehlen={schnellwahlWaehlen}
      onAbbrechen={schnellwahlSchliessen}
    />
  ) : null
  const streckeOeffnen = (ziel: PlanStrecke) => {
    if (ziel.eintrag) return onPunktOeffnen?.(ziel.eintrag.id)
    const vorgabe = streckeVorgabe(reise, ziel, (ziel.art === 'return' ? reise.days.at(-1) : tage[0] ?? reise.days[0])?.id)
    if (vorgabe) eintragen(vorgabe, document.activeElement as HTMLElement | null)
  }
  const bearbeiten = (punkt: TripItem, ausloeser: HTMLElement) => {
    if (punkt.kind === 'flight' && onPunktOeffnen) return onPunktOeffnen(punkt.id, { flugroute: {} })
    editorTrigger.current = ausloeser
    oeffnen({ art: 'bearbeiten', punkt }, ort)
  }
  const kannBearbeiten = (punkt: TripItem) => Boolean(onPunktBearbeiten) && (punkt.kind === 'flight' ? istManuellerFlug(punkt) : manuellBearbeitbar(punkt))

  const fokusZurueck = (punktId: string | null) => {
    const fokusId = leben.editorFokus()
    planFokusZurueck(root.current, editorTrigger.current, punktId, () => leben.fokusAktuell(fokusId))
  }
  const schliessen = () => {
    setAuftrag(null)
    setBegonnen(false)
    fokusZurueck(auftrag?.art === 'bearbeiten' ? auftrag.punkt.id : null)
  }
  const fertig = (nummerFertig: number) => {
    if (auftrag?.nummer !== nummerFertig) return
    setAuftrag(null)
    setBegonnen(false)
    if (auftrag.art === 'bearbeiten') setErfolg({ ort, text: 'Änderung gespeichert.', anTag: auftrag.punkt.dayId })
    fokusZurueck(auftrag.art === 'bearbeiten' ? auftrag.punkt.id : null)
  }

  // Der neue Eintrag steht erst im nächsten Reisestand. Dann ist klar, wo er liegt und wie es weitergeht.
  const neu = bekannt && !auftrag ? neuerEintrag(reise, bekannt.ids) : null
  if (bekannt && neu) {
    setBekannt(null)
    const zielTag = reise.days.find((eintrag) => eintrag.id === neu.dayId)
    const hier = ablauf ? Boolean(zielTag) : ansicht === 'aufenthalt' && !ueberblick && zielTag?.id === tagId
    // Ein Flug braucht noch Flughäfen und Zeiten. Die stehen in seinem Detail.
    if (istManuellerFlug(neu) && onPunktOeffnen) setNeuerFlug({ id: neu.id, flugroute: { von: bekannt.vorgabe?.von, nach: bekannt.vorgabe?.nach } })
    else setErfolg({ ort, text: mitSatzpunkt(`«${neu.title}» ist gespeichert${zielTag && !hier ? `, am ${tagKurz(zielTag.dayDate) ?? `Tag ${zielTag.dayIndex}`}` : ''}`), tagId: hier ? null : zielTag?.id, anTag: zielTag?.id, punktId: bekannt.alsOrt ? neu.id : undefined })
  }
  const punktOeffnenRef = React.useRef(onPunktOeffnen)
  React.useLayoutEffect(() => { punktOeffnenRef.current = onPunktOeffnen })
  React.useLayoutEffect(() => {
    if (!neuerFlug) return
    // Der Fokus gehört dem Formular im Detail, nicht mehr dem Knopf, der den Editor geöffnet hat.
    generationOeffnen()
    punktOeffnenRef.current?.(neuerFlug.id, { flugroute: neuerFlug.flugroute, ersetzen: true })
  }, [neuerFlug, generationOeffnen])
  // Die Bestätigung bleibt im Blick. Aus der Übersicht geöffnet, liegt der Weg zurück gleich auf der Tastatur.
  const zurUebersicht = Boolean(onZurUebersicht)
  React.useEffect(() => {
    if (!erfolg) return
    let rahmen = requestAnimationFrame(() => {
      rahmen = requestAnimationFrame(() => {
        const flaeche = erfolgRef.current
        if (!darfFokussieren(flaeche)) return
        const verloren = !document.activeElement || document.activeElement === document.body
        if (zurUebersicht || verloren) flaeche.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
        flaeche.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      })
    })
    return () => cancelAnimationFrame(rahmen)
  }, [erfolg, zurUebersicht])

  const anlegenSicher = async (zielTag: string, eingabe: PlanpunktFormular) => {
    if (!tagNochDa(zielTag)) return 'Dieser Tag ist nicht mehr in der Reise.'
    const vorher = alleEintragIds(reise)
    const fehler = await verbindungOderEintrag(zielTag, eingabe)
    if (!fehler) setBekannt({ ids: vorher, vorgabe: auftrag?.art === 'neu' ? auftrag.vorgabe : null })
    return fehler
  }
  /** Zwischen zwei Flughäfen bleiben deren Kennungen erhalten, solange Start und Ziel nicht geändert wurden. */
  const verbindungOderEintrag = (zielTag: string, eingabe: PlanpunktFormular) => {
    const { von, nach } = auftrag?.art === 'neu' ? auftrag.vorgabe : {}
    const daten = eingabe.reisedaten
    if (!von?.placeId?.startsWith('airport:') || !nach?.placeId?.startsWith('airport:') || !daten || !onVerbindungAnlegen
      || daten.originName !== von.name || daten.destinationName !== nach.name) return onPunktAnlegen(zielTag, eingabe)
    return onVerbindungAnlegen({
      mode: daten.mobilityMode ?? 'transfer', title: eingabe.title, note: eingabe.note, dayId: zielTag, stageId: null,
      originName: von.name, destinationName: nach.name, originPlaceId: von.placeId ?? null, destinationPlaceId: nach.placeId ?? null,
      startsOn: eingabe.startsOn ?? null, startsAt: eingabe.startsAt, endsOn: eingabe.endsOn ?? null, endsAt: eingabe.endsAt ?? null,
      connectionRef: daten.connectionRef, mobilityChanges: daten.mobilityChanges, priceAmount: daten.priceAmount, priceCurrency: daten.priceCurrency,
    })
  }
  const bearbeitenSicher = onPunktBearbeiten
    ? async (original: TripItem, change: PlanAenderung) => {
      if (original.dayId && !tagNochDa(original.dayId)) return 'Dieser Tag ist nicht mehr in der Reise.'
      return onPunktBearbeiten(original, change)
    }
    : undefined

  const verschieben = async (punkt: TripItem, nachId: string) => {
    const nach = reise.days.find((eintrag) => eintrag.id === nachId)
    if (!bearbeitenSicher || !nach) return 'Dieser Tag ist nicht mehr in der Reise.'
    setMeldung('')
    const tripId = reise.id
    const fehler = await bearbeitenSicher(punkt, verschiebeAenderung(punkt, reise.days.find((eintrag) => eintrag.id === punkt.dayId) ?? null, nach))
    if (fehler || tripIdRef.current !== tripId) return fehler
    setErfolg({ ort: ortRef.current, text: mitSatzpunkt(`«${punkt.title}» steht jetzt am ${tagKurz(nach.dayDate) ?? `Tag ${nach.dayIndex}`}`), tagId: nach.id, anTag: punkt.dayId })
    return null
  }

  const entfernen = async (punkt: TripItem) => {
    const eigenerTag = punkt.dayId ?? ''
    if (!tagNochDa(eigenerTag) || (punktVon(punkt.id)?.dayId ?? '') !== eigenerTag || !punktVon(punkt.id)) {
      setMeldung('Dieser Eintrag ist nicht mehr in der Reise.')
      return
    }
    const op = leben.loeschungBeginnen()
    if (op == null) return
    const fokusId = leben.loeschFokus()
    const tripId = reise.id
    meldungOp.current = null
    meldungFokus.current = null
    setMeldung('')
    setErfolg(null)
    setMeldungTag(punkt.dayId)
    const melden = (text: string) => {
      meldungOp.current = op
      meldungFokus.current = fokusId
      setMeldung(text)
    }
    try {
      const fehler = await onPunktEntfernen(eigenerTag, punkt.id)
      if (!leben.loeschungAktuell(op) || tripIdRef.current !== tripId) return
      if (fehler) return melden(fehler)
      setErfolg({ ort: ortRef.current, text: `«${punkt.title}» ist gelöscht.`, anTag: punkt.dayId })
      planFokusZurueck(root.current, (punkt.dayId ? ortKnopf(root.current, punkt.dayId) : null) ?? root.current?.querySelector<HTMLElement>('[data-plan-hinzufuegen]') ?? null, null, () => leben.fokusAktuell(fokusId))
    } catch {
      if (leben.loeschungAktuell(op) && tripIdRef.current === tripId) melden('Der Eintrag konnte nicht gelöscht werden. Bitte versuche es erneut.')
    } finally {
      leben.loeschungBeenden(op)
    }
  }
  React.useImperativeHandle(aktionen, () => ({ bearbeiten, verschieben, loeschen: (punkt) => void entfernen(punkt) }))

  const aufenthaltOeffnen = (stageId: string, tagDesLaufs?: string) => {
    if (tagDesLaufs) {
      setUeberblickTag(stageId ? tagDesLaufs : null)
      onTagWechseln(tagDesLaufs)
    } else if (stageId) setZielOhneTage(stageId)
  }
  const zurRoute = () => {
    setZielOhneTage(null)
    setZielForm(null)
    if (onZurRoute) onZurRoute()
    else onTagWechseln('')
  }
  const zielHinzufuegen = quelle && onReiseGespeichert ? () => {
    setPosition(null)
    setPlatzieren(false)
    setErfolg(null)
    setZielForm({ ort })
  } : undefined

  const eintrag = (punkt: TripItem, zeit: string | null, tagesdatum: string | null) => (
    <PlanEintrag
      key={punkt.id}
      reise={reise}
      punkt={punkt}
      zeit={zeit}
      tagesdatum={tagesdatum}
      konflikte={konflikte.get(punkt.id)}
      vorbereitung={vorbereitungenFuerPunkt(punkt.id, readinessItems)[0]}
      gesperrt={leben.loescht}
      ruhig={ablauf}
      onOeffnen={onPunktOeffnen ? () => onPunktOeffnen(punkt.id) : undefined}
      onBearbeiten={kannBearbeiten(punkt) ? bearbeiten : undefined}
      onVerschieben={onPunktBearbeiten ? verschieben : undefined}
      onLoeschen={() => void entfernen(punkt)}
      onVorbereitung={onPreparation}
    >
      {flughafenWechsel.filter((wechsel) => wechsel.punktId === punkt.id).map(({ von, nach }) => (
        <FlughafenWechsel key={`${von.id}:${nach.id}`} von={von.id} nach={nach.id} onEintragen={punkt.dayId ? (ausloeser) => eintragen({
          kind: 'transfer', tagId: punkt.dayId!, titel: `Transfer ${von.id} → ${nach.id}`,
          von: { name: von.id, placeId: von.sourceRef }, nach: { name: nach.id, placeId: nach.sourceRef },
        }, ausloeser) : undefined} />
      ))}
    </PlanEintrag>
  )
  const ohneTagListe = (punkte: readonly TripItem[], titel: string) => punkte.length > 0 ? (
    <section className="mt-10 min-w-0 first:mt-0" aria-label={titel}>
      <h3 tabIndex={-1} data-plan-ungeplant className="text-subtitle text-foreground">{titel}</h3>
      <ol data-plan-timeline data-ohne-zeit className="et-achse mt-3">{punkte.map((punkt) => eintrag(punkt, lokalePlanzeit(punkt.startsAt), null))}</ol>
    </section>
  ) : null

  const rueckweg = (
    <button type="button" data-u1b-zur-route onClick={zurRoute} className={RUECKWEG}>
      <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />Ganze Route
    </button>
  )
  const land = etappe?.countryCode ? landName(etappe.countryCode, 'de') : ''
  const name = etappe ? gespeicherteEtappeAnzeigen(etappe) : 'Tage ohne Ziel'
  /** Wohin das Detail zurückführt: genau die Stelle, die dahinter stehen geblieben ist. */
  const herkunftImPlan = strecke ? `${strecke.von} → ${strecke.nach}` : ueberblick && etappe ? name : tag ? tagKurz(tag.dayDate) ?? `Tag ${tag.dayIndex}` : 'Ganze Route'

  const erfolgFlaeche = erfolg ? (
    <div ref={erfolgRef} role="status" data-plan-erfolg className="mb-5 flex min-w-0 flex-wrap items-center justify-between gap-x-4 rounded-control bg-status-ok-soft px-4 py-2 text-status-ok">
      <p className="flex min-w-0 items-start gap-2 py-1.5 text-body font-semibold [overflow-wrap:anywhere]"><Check className="mt-1 h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />{erfolg.text}</p>
      <span className="flex flex-wrap gap-x-4">
        {erfolg.punktId && punktVon(erfolg.punktId) && onPunktBearbeiten ? <button type="button" onClick={(ereignis) => {
          const punkt = punktVon(erfolg.punktId!)
          if (punkt) bearbeiten(punkt, ortKnopf(root.current, punkt.dayId ?? '') ?? ereignis.currentTarget)
        }} className={`${TEXTKNOPF} text-status-ok decoration-current`}>Bearbeiten</button> : null}
        {erfolg.tagId ? <button type="button" onClick={() => { if (durchgehend) return springen(erfolg.tagId!); setUeberblickTag(null); onTagWechseln(erfolg.tagId!) }} className={`${TEXTKNOPF} text-status-ok decoration-current`}>Tag ansehen</button> : null}
        {onZurUebersicht ? <button type="button" onClick={onZurUebersicht} className={`${TEXTKNOPF} text-status-ok decoration-current`}>Zur Übersicht</button> : null}
      </span>
    </div>
  ) : null
  const meldungFlaeche = meldung ? <p ref={meldungRef} role="alert" tabIndex={-1} data-plan-meldung className="mb-5 rounded-control border border-destructive px-4 py-3 text-body text-destructive">{meldung}</p> : null
  const erfolgAmTag = ablauf && erfolg?.anTag && reise.days.some((eintrag) => eintrag.id === erfolg.anTag) ? erfolg.anTag : null
  const meldungAmTag = ablauf && meldung && meldungTag && reise.days.some((eintrag) => eintrag.id === meldungTag) ? meldungTag : null

  const formularOffen = editorSichtbar || zielForm !== null
  const planVerborgen = formularOffen || detailOffen
  const ortTag = ortWahl.stand ? reise.days.find((eintrag) => eintrag.id === ortWahl.stand?.tagId) ?? null : null
  const ortLauf = ortTag && chronologie.gueltig ? chronologie.laeufe.find((kandidat) => kandidat.tage.some((eintrag) => eintrag.id === ortTag.id)) : undefined
  const ortEtappe = reise.stages.find((kandidat) => kandidat.id === ortLauf?.stageId) ?? null
  const ortForm = rahmen?.ortForm === 'karte' && !rahmen.flaeche ? 'inline' : rahmen?.ortForm ?? 'inline'
  const ortFlaeche = ortTag && ablauf && !planVerborgen ? (
    <OrtHinzufuegen form={ortForm} reise={reise} ohneTag={ohneTag} tag={ortTag} etappe={ortEtappe} text={ortWahl.text} laeuft={ortWahl.laeuft} fehler={ortWahl.fehler}
      onText={ortWahl.setText} onEintragen={(titel, idee) => void ortWahl.eintragen(titel, idee)} onSchliessen={ortSchliessen}
      onAnderes={() => { ortWahl.schliessen(); setSchnellwahl({ tagId: ortTag.id, ort: schnellwahlOrt, amTag: true }) }}
      onSuche={ortEtappe && onEtappensuche ? () => { ortWahl.schliessen(); onEtappensuche('aktivitaeten', ortEtappe.id) } : undefined} />
  ) : null
  const flaecheBelegen = rahmen?.belegen
  const ortUeberKarte = ortFlaeche !== null && ortForm === 'karte'
  React.useLayoutEffect(() => {
    if (!flaecheBelegen || !ortUeberKarte) return
    flaecheBelegen(true)
    return () => flaecheBelegen(false)
  }, [flaecheBelegen, ortUeberKarte])

  const ablaufInhalt = ablauf ? (
    <Reiseablauf reise={reise} route={route.zeilen} strecken={strecken} luecken={naechteOffen} gewaehlt={tag?.id ?? null} sprung={sprung}
      zeigen={[erfolgAmTag, meldungAmTag, ortWahl.stand?.tagId, schnellwahl?.amTag ? schnellwahl.tagId : null, gewaehlterPunktId ? punktVon(gewaehlterPunktId)?.dayId : null].flatMap((id) => id ?? [])}
      konflikte={konflikte} ankuenfte={chronologie.gueltig ? chronologie.hinweise : []} gesperrt={leben.loescht} ortOffen={ortWahl.stand?.tagId ?? null}
      oben={ohneTagListe(ohneTag, 'Noch nicht eingeplant')} kosten={(id) => gespeicherteKosten({ ...reise, ohneTag }, id)}
      onTag={onTagWechseln} onUeberblick={(_stageId, id) => { setUeberblickTag(id); onTagWechseln(id) }} onItem={onPunktOeffnen}
      onStrecke={(ziel, zeile) => {
        if (ziel.stand === 'unklar' && zeile && onKanteWaehlen) return onKanteWaehlen(zeile.kanteId, zeile.rueckTagId)
        if (ziel.eintrag) return onPunktOeffnen?.(ziel.eintrag.id)
        const vorgabe = streckeVorgabe(reise, ziel, zeile?.rueckTagId ?? (ziel.art === 'return' ? reise.days.at(-1) : reise.days[0])?.id)
        if (vorgabe) eintragen(vorgabe, document.activeElement as HTMLElement | null)
      }}
      onStreckeSuchen={onStreckeSuchen} onUnterkunft={eintragen} onUnterkunftSuchen={onEtappensuche ? (id) => onEtappensuche('unterkunft', id) : undefined}
      onVerteilen={onAendern ? () => onAendern('etappen') : undefined} onOrt={ortOeffnen}
      extras={(eintragTag) => {
        const ort = reise.stages.find((kandidat) => kandidat.id === lauf?.stageId)
        return (
          <>
            {ort && eintragTag.dayDate ? <Tageswetter ort={ort} datum={eintragTag.dayDate} aktivitaeten={eintragTag.items} /> : null}
            {Reihenfolge && quelle && onReiseGespeichert && !leben.loescht && !schnellwahl && !planVerborgen
              ? <Reihenfolge key={JSON.stringify([quelle, reise.id, eintragTag.id])} quelle={quelle} reise={{ ...reise, ohneTag }}
                  tagId={eintragTag.id} onOffen={setFolgeOffen} onBestaetigt={onReiseGespeichert} /> : null}
          </>
        )
      }}
      flaeche={(eintragTag) => (
        <>
          {erfolgAmTag === eintragTag.id ? <div className="mt-3">{erfolgFlaeche}</div> : null}
          {meldungAmTag === eintragTag.id ? <div className="mt-3">{meldungFlaeche}</div> : null}
          {schnellwahl?.amTag && schnellwahl.tagId === eintragTag.id ? schnellwahlFlaeche : null}
          {ortTag?.id === eintragTag.id && ortForm === 'inline' ? ortFlaeche : null}
        </>
      )}
      eintrag={({ punkt, zeit }, eintragTag) => eintrag(punkt, zeit, eintragTag.dayDate)} />
  ) : null

  const inhalt = ablauf ? (
    <>
      {tag ? rueckweg : (
        <div className="ablauf-route">
          <Route reise={reise} route={route.zeilen} strecken={strecken} onHalt={aufenthaltOeffnen} onStrecke={streckeOeffnen} onEdge={onKanteWaehlen}
            onEintrag={hinzufuegen} schnellwahlOffen={Boolean(schnellwahl && !schnellwahl.amTag)} schnellwahl={schnellwahl?.amTag ? null : schnellwahlFlaeche} onZiel={zielHinzufuegen} onVerteilen={onAendern ? () => onAendern('etappen') : undefined} />
        </div>
      )}
      {ablaufInhalt}
      {ortForm === 'karte' && rahmen?.flaeche ? createPortal(ortFlaeche, rahmen.flaeche) : ortForm === 'voll' ? ortFlaeche : null}
    </>
  ) : ansicht === 'strecke' && strecke && kanteWahl.art === 'eindeutig' ? (
    <>
      {rueckweg}
      <Strecke strecke={strecke} schluessel={kanteWahl.occurrenceKey} onItem={onPunktOeffnen} onSuchen={onAlleVerbindungen}
        onEintragen={(ausloeser) => { const vorgabe = streckeVorgabe(reise, strecke, kanteWahl.zeile.rueckTagId); if (vorgabe) eintragen(vorgabe, ausloeser) }} />
    </>
  ) : ansicht === 'aufenthalt' ? (
    <>
      {rueckweg}
      <div className="mt-2 flex min-w-0 items-center gap-4">
        {etappe ? (
          <span className="et-kopfbild" data-motiv={reise.stages.indexOf(etappe) % 4}>
            <StadtbildMiniatur className="et-thumb detail" ziel={etappe} />
            <StadtbildNachweis ziel={etappe} />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-title text-foreground [overflow-wrap:anywhere]">{name}</h2>
          <p className="mt-0.5 text-meta text-muted-foreground">{[land && land !== name ? land : null, etappe ? aufenthaltText(etappe, tage, mehrfach) : tageText(tage.length)].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {tage.length > 0 ? (
        <div className="mt-5">
          <Tagesleiste reise={reise} tage={tage} gewaehlt={ueberblick ? null : tag?.id ?? null} onUeberblick={etappe ? () => setUeberblickTag(tag?.id ?? null) : undefined}
            onTag={(id) => { setUeberblickTag(null); onTagWechseln(id) }} />
        </div>
      ) : null}
      <div data-u1b-day>
        {ueberblick && etappe ? (
            <Aufenthalt reise={reise} etappe={etappe} tagId={tag?.id ?? null} tage={tage} {...streckenUmAufenthalt(route.zeilen, strecken, etappe.id, tag?.id ?? null)}
              konflikte={konflikte} ohneTag={ohneTagListe(ohneTag.filter((punkt) => punkt.stageId === etappe.id), 'Noch ohne Tag')}
              onTag={(id) => { setUeberblickTag(null); onTagWechseln(id) }} onItem={(id) => {
                const punkt = [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag].find((eintrag) => eintrag.id === id)
                const ausloeser = document.querySelector<HTMLElement>(`[data-aufenthalt-bearbeiten="${CSS.escape(id)}"]`)
                if (punkt && ausloeser && kannBearbeiten(punkt)) bearbeiten(punkt, ausloeser)
                else onPunktOeffnen?.(id)
              }} onStrecke={streckeOeffnen} onUnterkunft={eintragen}
              onSuche={onEtappensuche} onVerteilen={onAendern ? () => onAendern('etappen') : undefined}
              aktion={tage.length > 0 ? <button type="button" data-plan-hinzufuegen aria-expanded={Boolean(schnellwahl)} aria-controls={schnellwahl ? 'rp02-p3-schnellwahl' : undefined} onClick={(ereignis) => hinzufuegen(ereignis.currentTarget)} className={HAUPTKNOPF}><Plus className="h-4 w-4" aria-hidden="true" />Eintrag hinzufügen</button> : null}
              schnellwahl={schnellwahlFlaeche} />
        ) : tag ? (
          <div className="mt-6">
            <Tagesansicht tag={tag} navigator={navigator} gruppen={tagesTimelineAbleiten(tag.items)} gesperrt={leben.loescht} schnellwahlOffen={Boolean(schnellwahl)} schnellwahl={schnellwahlFlaeche}
              zusatz={Reihenfolge && quelle && onReiseGespeichert && !leben.loescht && !schnellwahl && !planVerborgen
                ? <Reihenfolge key={JSON.stringify([quelle, reise.id, tag.id])} quelle={quelle} reise={{ ...reise, ohneTag }}
                    tagId={tag.id} onOffen={setFolgeOffen} onBestaetigt={onReiseGespeichert} /> : null}
              ankuenfte={chronologie.hinweise.filter((ankunft) => ankunft.sichtbarAufTagId === tag.id && ankunft.rolle === 'fortsetzung')}
              kosten={gespeicherteKosten({ ...reise, ohneTag }, tag.id)}
              onTag={(id) => { setUeberblickTag(null); onTagWechseln(id) }} onHinzufuegen={hinzufuegen} onItem={onPunktOeffnen}
              onEntdecken={etappe && onEtappensuche ? () => onEtappensuche('aktivitaeten', etappe.id) : undefined}
              wetter={etappe && tag.dayDate ? <Tageswetter ort={etappe} datum={tag.dayDate} aktivitaeten={tag.items} /> : null}
              eintrag={({ punkt, zeit }) => eintrag(punkt, zeit, tag.dayDate)} />
          </div>
        ) : null}
      </div>
    </>
  ) : (
    <>
      {reise.days.length > 0 && route.gueltig ? (
        <div className="mb-5" data-rp02-route-tage>
          <Tagesleiste reise={reise} tage={routeTage} gewaehlt={null} onTag={onTagWechseln} />
        </div>
      ) : null}
      <Route reise={reise} route={route.zeilen} strecken={strecken} onHalt={aufenthaltOeffnen} onStrecke={streckeOeffnen} onEdge={onKanteWaehlen}
        onEintrag={hinzufuegen} schnellwahlOffen={Boolean(schnellwahl)} schnellwahl={schnellwahlFlaeche} onZiel={zielHinzufuegen} onVerteilen={onAendern ? () => onAendern('etappen') : undefined}>
        {reise.days.length === 0 ? (
          <div tabIndex={-1} data-plan-keine-tage className="mt-8 flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-card border border-dashed border-input p-5 sm:p-6">
            <p className="min-w-0 text-body text-muted-foreground">Leg deinen Reisezeitraum fest. Danach planst du hier jeden Tag.</p>
            {onAendern ? <button type="button" onClick={() => onAendern('zeitraum')} className={NEBENKNOPF}>Zeitraum festlegen</button> : null}
          </div>
        ) : !route.gueltig ? (
          <div className="mt-8">
            <p data-plan-chronologie-hinweis className="text-body text-muted-foreground">Einige Reisetage haben dieselbe Nummer. Du kannst jeden Tag einzeln öffnen.</p>
            <div className="mt-3"><Tagesleiste reise={reise} tage={reise.days} gewaehlt={null} onTag={onTagWechseln} /></div>
          </div>
        ) : null}
        {ohneTagListe(ohneTag, 'Noch nicht eingeplant')}
      </Route>
    </>
  )

  return (
    <section ref={root} tabIndex={-1} aria-label="Reiseplan" data-tagesplan-modul="ein" data-plan-premium="4"
      data-plan-chronologie={chronologie.gueltig ? 'tag-zuerst' : 'ungueltig'} className="col-span-full min-w-0 overflow-x-clip outline-none">
      <PlanRahmen reise={reise} route={route.zeilen} strecken={strecken} etappeId={etappe?.id ?? null} tagId={tag?.id} setzen={platzieren}
        verbindung={kanteWahl.art === 'eindeutig' ? kanteWahl.zeile : undefined} umschalten={ansicht === 'route' && !planVerborgen} onAuswahl={(id, tagDesLaufs) => {
          setZielForm(null)
          // Von der Karte zum Tag. Liegt der gewählte schon an diesem Ziel, bleibt er gewählt.
          if (durchgehend && tagDesLaufs) springen(tag && lauf?.stageId === id ? tag.id : tagDesLaufs)
          else aufenthaltOeffnen(id, tagDesLaufs)
        }} ablauf={ablauf && !planVerborgen}
        onEdge={onKanteWaehlen} onSuche={onEtappensuche} onAbbrechen={() => setPlatzieren(false)} onPosition={(punkt) => { setPosition(punkt); setPlatzieren(false) }}>
        <div ref={panel} data-u1b-route tabIndex={-1} className="min-w-0 outline-none">
          {hinweis ? <p role="status" data-u1b-hinweis={hinweis.art} className="mb-5 rounded-control bg-muted px-4 py-3 text-body text-foreground">{hinweisText(hinweis)}</p> : null}
          {kanteHinweis && ansicht !== 'strecke' ? <div className="mb-5"><StreckenHinweis art={kanteHinweis} /></div> : null}
          {geparkt ? (
            <div role="status" data-plan-entwurf className="mb-5 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-control bg-muted px-4 py-3">
              <p className="min-w-0 text-body font-medium text-foreground">Du hast einen Eintrag angefangen.</p>
              <span className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setAuftrag({ ...auftrag, ort })} className={NEBENKNOPF}>Weiter bearbeiten</button>
                <button type="button" onClick={() => { setAuftrag(null); setBegonnen(false) }} className={TEXTKNOPF}>Verwerfen</button>
              </span>
            </div>
          ) : null}
          {erfolgAmTag ? null : erfolgFlaeche}
          {meldungAmTag ? null : meldungFlaeche}

          {formularOffen && ansicht !== 'route' ? rueckweg : null}
          <div hidden={planVerborgen} inert={planVerborgen}>
            <InDeinerReise reise={reise} ohneTag={ohneTag} onItem={onPunktOeffnen} />
            {inhalt}
          </div>
          <div hidden={!detailOffen || formularOffen} inert={!detailOffen || formularOffen}>
            {onDetailSchliessen ? (
              <button ref={detailFokusRef} type="button" data-detail-rueckkehr onClick={onDetailSchliessen} className={RUECKWEG}>
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{detailHerkunft ?? herkunftImPlan}
              </button>
            ) : null}
            {detail}
          </div>
          {zielForm && quelle && onReiseGespeichert ? (
            <div hidden={editorSichtbar}>
              <StoppForm trip={reise} quelle={quelle} nach={etappe?.id ?? null} position={position} onPosition={setPosition} onKarte={() => setPlatzieren(true)}
                onClose={() => { setZielForm(null); setPlatzieren(false) }}
                onSaved={(graph) => { setZielForm(null); setPlatzieren(false); onReiseGespeichert(graph); zurRoute() }} />
            </div>
          ) : null}
          <div data-u1b-editor-halt hidden={!editorSichtbar} inert={!editorSichtbar}>
            {auftrag ? (
              <PlanpunktEditor
                key={`${reise.id}:${auftrag.nummer}`}
                reise={reise}
                generation={leben.editorGeneration}
                tagId={auftrag.art === 'neu' ? auftrag.vorgabe.tagId : auftrag.punkt.dayId ?? ''}
                item={auftrag.art === 'bearbeiten' ? auftrag.punkt : undefined}
                initialKind={auftrag.art === 'neu' ? auftrag.vorgabe.kind : undefined}
                vorgabe={auftrag.art === 'neu' ? auftrag.vorgabe : undefined}
                onAnlegen={anlegenSicher}
                onBearbeiten={bearbeitenSicher}
                onBegonnen={setBegonnen}
                onAbbrechen={schliessen}
                onFertig={() => fertig(auftrag.nummer)}
                operationBeginnen={leben.editorBeginnen}
                operationAktuell={leben.editorAktuell}
              />
            ) : null}
          </div>
        </div>
      </PlanRahmen>
    </section>
  )
}
