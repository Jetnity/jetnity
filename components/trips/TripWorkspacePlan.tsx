'use client'

import { GespeicherterPreisstand, PlanpunktStatus } from '@/components/trips/LeistungsStatus'

import * as React from 'react'
import { tripMapEntryVisible } from '@/lib/maps/config'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import Etappenplan from './reiseplan/Etappenplan'
import TripWorkspaceMap from '@/components/trips/TripWorkspaceMap'
import type { MobilityManuellEingabe } from '@/lib/mobility/schema'
import TripIntegratedDay from '@/components/trips/TripIntegratedDay'
import { vorbereitungenFuerPunkt } from '@/lib/trips/trip-plan-integrated/day'
import type { ReadinessViewItem } from '@/lib/readiness/domain'
import type { PreparationZiel } from '@/lib/readiness/preparation-premium-experience-5'
import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import { planFokusZurueck, usePlanEditorLifecycle } from '@/components/trips/usePlanEditorLifecycle'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import type { PlanAenderung } from '@/lib/trips/trip-plan-integrated/manual'
import TripTimelineZeitpruefung from '@/components/trips/TripTimelineZeitpruefung'
import {
  BedDouble,
  Car,
  ChevronLeft,
  ChevronRight,
  Plane,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
} from 'lucide-react'

import { abdeckungsKante, type AbdeckungsBand } from '@/lib/trips/cross-device-interaction-1'
import { istGebucht, kannBuchungMarkieren } from '@/lib/trips/buchung'
import {
  ART_BEZEICHNUNG,
} from '@/lib/trips/bezeichnungen'
import {
  reisehinweisText,
  chronologischeLaeufe,
} from '@/lib/trips/n12-chronology-1/laeufe'
import {
  planTagNavigator,
  planTageFolgen,
  tagUnterKanteZiel,
} from '@/lib/trips/trip-plan-premium-experience-4'
import { planNavigatorInsights } from '@/lib/trips/plan-navigator-insight'
import { type PlanpunktFormular } from '@/lib/trips/schema'
import { timelineAbleiten } from '@/lib/trips/timeline'
import { kanteAufloesen, routeModell } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import { KanteDetail, KanteHinweis, RouteListe, Tageswahl } from '@/components/trips/TripWorkspaceRoute'
import { lokalePlanzeit } from '@/lib/trips/trip-timeline-core-1'
import { darfFokussieren } from '@/lib/trips/ux-u1b-route-detail-1/anordnung'
import { hinweisText, type Hinweis } from '@/lib/trips/ux-u1b-route-detail-1/hinweis'
import { cn } from '@/lib/utils'
import { type Trip, type TripItem, type TripItemKind, type TripSource } from '@/types/trips'

const langesDatum = new Intl.DateTimeFormat('de-CH', {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const kurzesDatum = new Intl.DateTimeFormat('de-CH', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
})

function alsDatum(wert: string) {
  return new Date(`${wert}T00:00:00Z`)
}

const ART_SYMBOL: Record<TripItemKind, React.ComponentType<{ className?: string }>> = {
  flight: Plane,
  stay: BedDouble,
  activity: Sparkles,
  transfer: Car,
  rental_car: Car,
  note: StickyNote,
}

const fokusRing =
  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 motion-reduce:transition-none'

function sichtbarerTag(tagId: string): HTMLElement | null {
  const liste = document.querySelectorAll<HTMLElement>(`[data-timeline-tag="${CSS.escape(tagId)}"]`)
  for (const el of liste) {
    if (el.getClientRects().length > 0) return el
  }
  return null
}

function klebendeKante(): number {
  const baender = ['header', '[data-workspace-mode-nav]', 'nav[aria-label="Reise"]'].flatMap((selektor) => {
    const el = document.querySelector(selektor)
    if (!(el instanceof HTMLElement)) return []
    const stil = getComputedStyle(el)
    if (stil.position !== 'sticky' && stil.position !== 'fixed') return []
    if (stil.display === 'none' || stil.visibility === 'hidden') return []
    const rand = el.getBoundingClientRect()
    if (rand.height <= 0 || rand.width <= 0) return []
    const band: AbdeckungsBand = { top: rand.top, bottom: rand.bottom, height: rand.height }
    return [band]
  })
  return abdeckungsKante(baender)
}

function gewaehltenTagSichtbarHalten(tagId: string) {
  const knopf = sichtbarerTag(tagId)
  if (!knopf) return
  const nachher = knopf.getBoundingClientRect()
  const delta = tagUnterKanteZiel({
    top: nachher.top,
    bottom: nachher.bottom,
    kante: klebendeKante(),
    viewportHeight: window.innerHeight,
  })
  if (delta == null || Math.abs(delta) <= 1) return
  window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: 'instant' })
}

export default function TripWorkspacePlan({
  reise,
  ohneTag,
  quelle,
  onReiseGespeichert,
  aktiverTag,
  kompakt,
  eingebettet = false,
  mapsActive = true,
  onTagWechseln,
  onPunktAnlegen,
  onPunktBearbeiten,
  readinessItems = [],
  onPreparation,
  onVerbindungAnlegen,
  onPunktEntfernen,
  onPunktOeffnen,
  gewaehlterPunktId,
  steuerung = 'stapel-kompatibel',
  anordnung = 'schmal',
  routeBetont = false,
  hinweis = null,
  kanonischerTagId = null,
  onZurRoute,
  onRouteZeigenVorbereiten,
  onEditorAktiv,
  kanteId = null,
  kanteUnlesbar = false,
  onKanteWaehlen,
  onAlleVerbindungen,
  onEtappensuche,
  eintragAnfrage = null,
  onEintragGeoeffnet,
}: {
  /** «Selbst eintragen» aus der Übersicht. Jede neue Nummer öffnet den Editor einmal. */
  eintragAnfrage?: { nummer: number; vorgabe: EintragVorgabe } | null
  /** Die Anfrage ist übernommen. Ohne diese Meldung ginge der Editor beim nächsten Besuch des Reiseplans wieder auf. */
  onEintragGeoeffnet?: () => void
  readinessItems?: readonly ReadinessViewItem[]
  onPreparation?: (ziel: PreparationZiel) => void
  onVerbindungAnlegen?: (values: MobilityManuellEingabe) => Promise<string | null>
  reise: Trip
  quelle?: TripSource
  onReiseGespeichert?: (graph: Trip) => void
  ohneTag: TripItem[]
  aktiverTag: string
  kompakt: boolean
  eingebettet?: boolean
  mapsActive?: boolean
  onTagWechseln: (tagId: string) => void
  onPunktAnlegen: (tagId: string, eingabe: PlanpunktFormular) => Promise<string | null>
  onPunktBearbeiten?: (original: TripItem, change: PlanAenderung) => Promise<string | null>
  onPunktEntfernen: (tagId: string, punktId: string) => Promise<string | null>
  onPunktOeffnen?: (punktId: string) => void
  gewaehlterPunktId?: string
  steuerung?: 'gemessen' | 'stapel-kompatibel'
  anordnung?: 'neben' | 'schmal'
  routeBetont?: boolean
  hinweis?: Hinweis | null
  kanonischerTagId?: string | null
  onZurRoute?: () => void
  onRouteZeigenVorbereiten?: (ziel: EventTarget | null) => void
  onEditorAktiv?: (aktiv: boolean) => void
  kanteId?: string | null
  kanteUnlesbar?: boolean
  onKanteWaehlen?: (kanteId: string, tagId: string) => void
  onAlleVerbindungen?: () => void
  onEtappensuche?: (kategorie: 'fluege' | 'unterkunft' | 'aktivitaeten', etappeId: string, hotelOrtKey?: string) => void
}) {
  const root = React.useRef<HTMLElement>(null)
  const editorTrigger = React.useRef<HTMLElement | null>(null)
  const meldungRef = React.useRef<HTMLParagraphElement>(null)
  const meldungOp = React.useRef<number | null>(null)
  const meldungFokus = React.useRef<number | null>(null)
  const leben = usePlanEditorLifecycle(aktiverTag)
  const tripIdRef = React.useRef(reise.id)
  const [geseheneReise, setGeseheneReise] = React.useState(reise.id)
  const [formularTag, setFormularTag] = React.useState(aktiverTag)
  const [initialKind, setInitialKind] = React.useState<TripItemKind>('activity')
  const [vorgabe, setVorgabe] = React.useState<EintragVorgabe | undefined>()
  const [erledigteAnfrage, setErledigteAnfrage] = React.useState(0)
  const [formularOffen, setFormularOffen] = React.useState(false)
  const [bearbeiten, setBearbeiten] = React.useState<TripItem | undefined>()
  const [meldung, setMeldung] = React.useState('')
  const [erfolg, setErfolg] = React.useState('')
  if (geseheneReise !== reise.id) {
    setGeseheneReise(reise.id)
    leben.fremdeReise()
    setFormularTag(aktiverTag)
    setFormularOffen(false)
    setBearbeiten(undefined)
    setMeldung('')
    setErfolg('')
  }
  if (eintragAnfrage && eintragAnfrage.nummer !== erledigteAnfrage) {
    setErledigteAnfrage(eintragAnfrage.nummer)
    setBearbeiten(undefined)
    setFormularTag(eintragAnfrage.vorgabe.tagId)
    setInitialKind(eintragAnfrage.vorgabe.kind)
    setVorgabe(eintragAnfrage.vorgabe)
    setFormularOffen(true)
    setErfolg('')
  }
  if (steuerung !== 'gemessen' && formularTag !== aktiverTag) {
    setFormularTag(aktiverTag)
    setFormularOffen(false)
    setBearbeiten(undefined)
    setMeldung('')
    setErfolg('')
  }
  const loeschungAktuellRef = React.useRef(leben.loeschungAktuell)
  const fokusAktuellRef = React.useRef(leben.fokusAktuell)
  React.useLayoutEffect(() => {
    tripIdRef.current = reise.id
    loeschungAktuellRef.current = leben.loeschungAktuell
    fokusAktuellRef.current = leben.fokusAktuell
  }, [reise.id, leben.loeschungAktuell, leben.fokusAktuell])
  const editorOeffnen = leben.oeffnen
  React.useLayoutEffect(() => {
    if (!erledigteAnfrage) return
    editorTrigger.current = null
    editorOeffnen()
    onEintragGeoeffnet?.()
  }, [erledigteAnfrage, editorOeffnen, onEintragGeoeffnet])
  React.useEffect(() => {
    if (!meldung || meldungOp.current == null || meldungFokus.current == null) return
    if (!loeschungAktuellRef.current(meldungOp.current)) return
    if (!fokusAktuellRef.current(meldungFokus.current)) return
    if (!darfFokussieren(meldungRef.current)) return
    meldungRef.current.focus({ preventScroll: true })
  }, [meldung])
  React.useEffect(() => {
    const stop = (event: FocusEvent) => {
      const ziel = event.target
      if (!(ziel instanceof HTMLElement)) return
      if (!ziel.closest('[hidden], [inert]')) return
      ziel.blur()
    }
    document.addEventListener('focusin', stop, true)
    return () => document.removeEventListener('focusin', stop, true)
  }, [])
  React.useEffect(() => {
    onEditorAktiv?.(formularOffen || leben.loescht)
  }, [formularOffen, leben.loescht, onEditorAktiv])

  const timeline = timelineAbleiten(reise, ohneTag, aktiverTag)
  const chronologie = chronologischeLaeufe(reise)
  const gemessen = steuerung === 'gemessen'
  const tagFehlt = hinweis?.art === 'tag-fehlt'
  const defaultId = gemessen && anordnung === 'neben' && !hinweis && !kanonischerTagId ? (reise.days[0]?.id ?? '') : ''
  const bodyId = gemessen ? (tagFehlt ? '' : (kanonischerTagId || defaultId)) : timeline.gewaehlterTagId
  const tagesansicht = bodyId && bodyId !== aktiverTag ? timelineAbleiten(reise, ohneTag, bodyId) : timeline
  const tag = bodyId && tagesansicht.gewaehlterTagId === bodyId ? tagesansicht.gewaehlterTag : null
  const highlightId = gemessen ? (kanonischerTagId ?? '') : timeline.gewaehlterTagId
  const laeufe = chronologie.gueltig ? chronologie.laeufe : []
  const route = routeModell(reise)
  const navigatorInsights = React.useMemo(() => planNavigatorInsights(reise), [reise])
  const kanteWahl = kanteAufloesen(route.zeilen, kanteId)
  const folge = planTageFolgen(laeufe)
  const navigator = planTagNavigator(folge, tag?.id ?? '')
  const itemSichtbar = Boolean(gewaehlterPunktId) && hinweis?.art !== 'punkt-fehlt' && !tagFehlt
  const atlasModus = !!quelle && gemessen && !hinweis && !kanteUnlesbar && !itemSichtbar
  const kanteSichtbar = Boolean(kanteId) || kanteUnlesbar
  const routeVerborgen = gemessen && anordnung === 'schmal' && !routeBetont && Boolean(kanonischerTagId || hinweis || gewaehlterPunktId || kanteSichtbar)
  // A stable map sibling must not inherit the route panel's hidden/inert state.
  // Source gate stays authoritative: mapsActive alone must never render map canvas.
  const mapCanvasVisible = tripMapEntryVisible(mapsActive, false)
  const dayVerborgen = gemessen && (itemSichtbar || (anordnung === 'schmal' && (routeBetont || (!kanonischerTagId && !hinweis && !gewaehlterPunktId && !kanteSichtbar))))
  const routeDrawer = gemessen && anordnung === 'schmal' && mapCanvasVisible
  const laufDesTags = chronologie.gueltig
    ? chronologie.laeufe.find((lauf) => lauf.tage.some((eintrag) => eintrag.id === tag?.id))
    : undefined
  const hinweise = chronologie.gueltig && tag
    ? chronologie.hinweise.filter((hinweis) => hinweis.sichtbarAufTagId === tag.id)
    : []

  React.useEffect(() => {
    if (!kanonischerTagId || !formularTag || formularTag === kanonischerTagId) return
    setFormularOffen(false)
    setBearbeiten(undefined)
  }, [kanonischerTagId, formularTag])
  React.useLayoutEffect(() => {
    if (gemessen) return
    if (!timeline.gewaehlterTagId) return
    gewaehltenTagSichtbarHalten(timeline.gewaehlterTagId)
  }, [timeline.gewaehlterTagId, gemessen])

  const listenpunktBearbeiten = onPunktBearbeiten
    ? (punkt: TripItem, ausloeser: HTMLButtonElement) => {
      leben.oeffnen()
      editorTrigger.current = ausloeser
      setBearbeiten(punkt)
      setFormularOffen(true)
      setErfolg('')
    }
    : undefined

  const zurueck = (punktId: string | null) => {
    const fokusId = leben.editorFokus()
    // Aus der Übersicht geöffnet gibt es hier keinen Auslöser. Dann führt der Fokus zum Reisetag des Eintrags.
    const ausloeser = editorTrigger.current ?? root.current?.querySelector<HTMLElement>(`[data-timeline-tag="${CSS.escape(formularTag)}"]`) ?? null
    setFormularOffen(false)
    setVorgabe(undefined)
    setBearbeiten(undefined)
    planFokusZurueck(root.current, ausloeser, punktId, () => leben.fokusAktuell(fokusId))
  }

  const gespeichert = (punktId: string | null) => {
    if (!leben.generationPasst(leben.editorGeneration)) return
    setErfolg('Planpunkt gespeichert.')
    zurueck(punktId)
  }

  const tagNochDa = (tagId: string) => tagId === '' || reise.days.some((eintrag) => eintrag.id === tagId)
  const anlegenSicher = async (tagId: string, eingabe: PlanpunktFormular) => {
    if (!tagNochDa(tagId)) return 'Dieser Tag ist nicht mehr in der Reise.'
    return onPunktAnlegen(tagId, eingabe)
  }
  const bearbeitenSicher = onPunktBearbeiten
    ? async (original: TripItem, change: PlanAenderung) => {
      if (original.dayId && !reise.days.some((eintrag) => eintrag.id === original.dayId)) {
        return 'Dieser Tag ist nicht mehr in der Reise.'
      }
      return onPunktBearbeiten(original, change)
    }
    : undefined
  const punktLiegtAufTag = (tagId: string, punktId: string) => {
    const punkt = [...reise.days.flatMap((eintrag) => eintrag.items), ...ohneTag].find((eintrag) => eintrag.id === punktId)
    return Boolean(punkt) && (punkt?.dayId ?? '') === tagId
  }
  const entfernen = async (tagId: string, punktId: string) => {
    if (!tagNochDa(tagId) || !punktLiegtAufTag(tagId, punktId)) {
      setMeldung('Dieser Tag ist nicht mehr in der Reise.')
      return
    }
    const op = leben.loeschungBeginnen()
    if (op == null) return
    const fokusId = leben.loeschFokus()
    const tripId = reise.id
    meldungOp.current = null
    meldungFokus.current = null
    setMeldung('')
    try {
      const fehler = await onPunktEntfernen(tagId, punktId)
      if (!leben.loeschungAktuell(op) || tripIdRef.current !== tripId) return
      if (fehler) {
        meldungOp.current = op
        meldungFokus.current = fokusId
        setMeldung(fehler)
      }
    } catch {
      if (leben.loeschungAktuell(op) && tripIdRef.current === tripId) {
        meldungOp.current = op
        meldungFokus.current = fokusId
        setMeldung('Der Punkt konnte nicht entfernt werden. Bitte versuche es erneut.')
      }
    } finally {
      leben.loeschungBeenden(op)
    }
  }

  const editorProps = {
    reise,
    generation: leben.editorGeneration,
    onAnlegen: anlegenSicher,
    onBearbeiten: bearbeitenSicher,
    operationBeginnen: leben.editorBeginnen,
    operationAktuell: leben.editorAktuell,
  }
  const editorHalt = (
    <div data-u1b-editor-halt="">
      {formularOffen && !bearbeiten && formularTag ? (
        <PlanpunktEditor
          key={`${reise.id}:${formularTag}:new:${leben.editorGeneration}:${vorgabe ? erledigteAnfrage : ''}`}
          {...editorProps}
          initialKind={initialKind}
          vorgabe={vorgabe}
          tagId={formularTag}
          onAbbrechen={() => zurueck(null)}
          onFertig={() => gespeichert(null)}
        />
      ) : null}
      {formularOffen && bearbeiten && (bearbeiten.dayId || atlasModus) ? (
        <PlanpunktEditor
          key={`${reise.id}:${bearbeiten.id}:edit:${leben.editorGeneration}`}
          {...editorProps}
          tagId={bearbeiten.dayId ?? ''}
          item={bearbeiten}
          onAbbrechen={() => zurueck(bearbeiten.id)}
          onFertig={() => gespeichert(bearbeiten.id)}
        />
      ) : null}
    </div>
  )

  const tagesKopf = tag && (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-kicker uppercase text-brand-600">
          {laufDesTags ? (laufDesTags.lesart === 'ziel' ? gespeicherteEtappeAnzeigen(laufDesTags) : laufDesTags.name) : `Tag ${tag.dayIndex}`}
        </p>
        <h3 className="mt-1 text-title text-brand-800">
          {tag.dayDate ? langesDatum.format(alsDatum(tag.dayDate)) : (tag.title ?? 'Noch ohne Datum')}
        </h3>
        {tag.items.length > 0 ? (
          <p className="mt-1 text-xs text-ink-700">
            {tag.items.length === 1 ? '1 Punkt' : `${tag.items.length} Punkte`}
          </p>
        ) : null}
        {hinweise.length > 0 ? (
          <ul data-plan-reisehinweise className="mt-2 space-y-1">
            {hinweise.map((hinweis) => (
              <li
                key={`${hinweis.rolle}:${hinweis.itemId}`}
                data-plan-reisehinweis={hinweis.rolle}
                data-plan-reisehinweis-punkt={hinweis.itemId}
                className="text-xs leading-5 text-ink-700 [overflow-wrap:anywhere]"
              >
                {reisehinweisText(hinweis)}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <button
        type="button"
        data-plan-hinzufuegen
        onClick={(event) => { leben.oeffnen(); editorTrigger.current = event.currentTarget; setBearbeiten(undefined); setVorgabe(undefined); setInitialKind('activity'); setFormularTag(tag.id); setFormularOffen((offen) => !offen); setErfolg('') }}
        aria-expanded={formularOffen}
        className={cn(
          'inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-brand-800 px-4 text-sm font-semibold text-white transition hover:bg-brand-900 sm:w-auto',
          fokusRing,
        )}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Punkt hinzufügen
      </button>
    </div>
  )

  const tagesFelder = tag && (
    <>
      {tag.items.length === 0 ? (
        <p data-plan-leer className="mt-3 text-sm leading-6 text-ink-700">
          Noch nichts an diesem Tag.
        </p>
      ) : (
        <div data-plan-tages-timeline className="mt-5 min-w-0 space-y-5">
          {tagesansicht.tagesplan.map((gruppe) => (
            <section
              key={gruppe.id}
              aria-label={gruppe.titel}
              data-plan-gruppe={gruppe.id}
              className={cn('min-w-0', gruppe.id === 'flexibel' && 'border-t border-dashed border-line-300 pt-4')}
            >
              <h4 className="text-sm font-semibold text-brand-800">{gruppe.titel}</h4>
              {gruppe.id === 'flexibel' && (
                <p className="mt-1 text-xs leading-5 text-ink-800">Für diese Punkte ist keine gültige Uhrzeit hinterlegt.</p>
              )}
              <ol data-plan-timeline className="ml-1 mt-3 min-w-0 space-y-2 border-l border-line-300 pl-3 sm:pl-4">
                {gruppe.punkte.map(({ punkt, zeit }) => (
                  <Planpunkt
                    key={punkt.id}
                    punkt={punkt}
                    hinweis={vorbereitungenFuerPunkt(punkt.id,readinessItems)[0]}
                    onPreparation={onPreparation}
                    zeit={zeit}
                    gesperrt={leben.loescht}
                    gewaehlt={gewaehlterPunktId === punkt.id}
                    onOeffnen={onPunktOeffnen ? () => onPunktOeffnen(punkt.id) : undefined}
                    onBearbeiten={listenpunktBearbeiten}
                    onEntfernen={() => { if (punkt.dayId === tag.id) entfernen(tag.id, punkt.id) }}
                    mutationTag={tag.id}
                  />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  )

  const ungeplant = (timeline.ungeplante.length > 0 || (formularOffen && bearbeiten?.dayId == null)) && (
        <div className="mt-5 border-t border-line-200 pt-5">
          <p tabIndex={-1} data-plan-ungeplant className={cn('rounded text-kicker uppercase text-ink-700', fokusRing)}>
            Noch nicht eingeplant
          </p>
          <ol data-plan-timeline className="ml-1 mt-3 min-w-0 space-y-2 border-l border-line-300 pl-3 sm:pl-4">
            {timeline.ungeplante.map((punkt) => (
              <Planpunkt
                key={punkt.id}
                punkt={punkt}
                zeit={lokalePlanzeit(punkt.startsAt)}
                gesperrt={leben.loescht}
                gewaehlt={gewaehlterPunktId === punkt.id}
                onOeffnen={onPunktOeffnen ? () => onPunktOeffnen(punkt.id) : undefined}
                onBearbeiten={listenpunktBearbeiten}
                onEntfernen={() => entfernen('', punkt.id)}
                mutationTag=""
              />
            ))}
          </ol>
          {formularOffen && bearbeiten && bearbeiten.dayId == null && !atlasModus ? (
            <PlanpunktEditor
              key={`${reise.id}:${bearbeiten.id}:edit:${leben.editorGeneration}`}
              {...editorProps}
              tagId=""
              item={bearbeiten}
              onAbbrechen={() => zurueck(bearbeiten.id)}
              onFertig={() => gespeichert(bearbeiten.id)}
            />
          ) : null}
        </div>
      )

  const tagesDetails = <>
        {kanteWahl.art !== 'eindeutig' && tag && !tagFehlt ? (
          <details className="mt-4 overflow-hidden rounded-[20px] border border-line-200 bg-white">
            <summary className={cn('flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-brand-800', fokusRing)}>
              Zusätzliche Tagesdetails
            </summary>
            <div className="border-t border-line-200 p-3 sm:p-4">
              <TripIntegratedDay
                reise={{ ...reise, ohneTag }}
                dayId={tag.id}
                ordered={tagesansicht.gewaehlterTagId === tag.id ? tagesansicht.tagesplan.flatMap((group) => group.punkte.map((entry) => entry.punkt)) : []}
                selected={gewaehlterPunktId}
                tasks={readinessItems}
                onItem={onPunktOeffnen}
                onPreparation={onPreparation}
                onVerbindungAnlegen={onVerbindungAnlegen}
              />
            </div>
          </details>
        ) : null}
        {kanteWahl.art !== 'eindeutig' && tag && !tagFehlt ? (
          <details className="mt-3 overflow-hidden rounded-[20px] border border-line-200 bg-white">
            <summary className={cn('flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-brand-800', fokusRing)}>
              Zeit- und Konfliktprüfung
            </summary>
            <div className="border-t border-line-200 p-3 sm:p-4">
              <TripTimelineZeitpruefung reise={reise} ohneTag={ohneTag} tagId={tag.id} onPunktOeffnen={onPunktOeffnen} gesperrt={leben.loescht} />
            </div>
          </details>
        ) : null}
  </>
  const routeInhalt = (
    <div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Tagesplan</p>
        <p className="mt-1 text-sm text-ink-900">{timeline.planText}</p>
      </div>
      {erfolg && <p role="status" data-plan-erfolg className="mt-3 text-sm text-brand-800">{erfolg}</p>}
      {meldung && (
        <p ref={meldungRef} role="alert" tabIndex={-1} data-plan-meldung className={cn('mt-3 rounded-2xl bg-white px-4 py-3 text-sm text-danger-600', fokusRing)}>
          {meldung}
        </p>
      )}

      {!timeline.hatTage ? (
        <p tabIndex={-1} data-plan-keine-tage className={cn('mt-4 rounded text-sm leading-6 text-ink-700', fokusRing)}>
          Diese Reise hat noch keine Tage. Sie entstehen, sobald ein Zeitraum feststeht.
        </p>
      ) : route.gueltig ? (
        <RouteListe
          zeilen={route.zeilen}
          ausgewaehlterTagId={highlightId}
          aufloesung={kanteWahl}
          insights={navigatorInsights}
          onLauf={onTagWechseln}
          onKante={onKanteWaehlen}
        />
      ) : (
        <p data-plan-chronologie-hinweis className="mt-3 text-sm leading-6 text-ink-700">
          Die Tagesreihenfolge ist nicht eindeutig.
        </p>
      )}

      {ungeplant}
    </div>
  )

  if (quelle && gemessen && !hinweis && !kanteUnlesbar && !itemSichtbar) {
    return <section ref={root} className="col-span-full min-w-0" aria-label="Reiseplan" data-tagesplan-modul="ein" data-plan-premium="4">
      <Etappenplan key={reise.id} reise={reise} quelle={quelle} route={route.zeilen} tagId={kanonischerTagId}
        focusRoute={routeBetont} onRoute={onZurRoute} onDay={onTagWechseln} onItem={onPunktOeffnen}
        onEdit={onPunktBearbeiten ? (punkt, trigger) => {
          leben.oeffnen()
          editorTrigger.current = trigger
          setFormularTag(kanonischerTagId || aktiverTag)
          setBearbeiten(punkt)
          setFormularOffen(true)
          setErfolg('')
        } : undefined}
        onEtappensuche={onEtappensuche}
        verbindung={!routeBetont && kanteWahl.art === 'eindeutig' ? kanteWahl.zeile : undefined}
        onEdge={onKanteWaehlen} onSaved={onReiseGespeichert} editor={editorHalt} editorOffen={formularOffen && (!!formularTag || !!bearbeiten)}
        edge={routeBetont || !kanteId ? null : kanteWahl.art === 'eindeutig' ? <KanteDetail zeile={kanteWahl.zeile} onAlleVerbindungen={onAlleVerbindungen}/> :
          kanteWahl.art === 'mehrdeutig' || kanteWahl.art === 'nicht-verfuegbar' ? <KanteHinweis art={kanteWahl.art}/> : null}
        day={<>{tagesKopf}{tagesFelder}{tagesDetails}</>} unassigned={ungeplant}
        status={<>{erfolg && <p role="status">{erfolg}</p>}{meldung && <p ref={meldungRef} tabIndex={-1} role="alert">{meldung}</p>}</>}
        onAdd={(dayId,kind) => {
          leben.oeffnen()
          editorTrigger.current = document.activeElement as HTMLElement
          setBearbeiten(undefined)
          setVorgabe(undefined)
          setFormularTag(dayId)
          setInitialKind(kind)
          setFormularOffen(true)
          setErfolg('')
        }}
      />
    </section>
  }

  return (
    <section ref={root}
      aria-label="Tagesplan"
      tabIndex={-1}
      data-tagesplan-modul="ein"
      data-plan-premium="4"
      data-plan-chronologie={chronologie.gueltig ? 'tag-zuerst' : 'ungueltig'}
      data-plan-kompakt={kompakt ? 'ja' : 'nein'}
      data-u1b-steuerung={steuerung}
      className={cn(
        gemessen ? 'contents' : 'min-w-0 max-w-full rounded-[24px] border border-line-200 bg-white p-3 shadow-[0_12px_32px_rgba(15,46,42,0.06)] sm:p-4',
        !gemessen && fokusRing,
        !gemessen && (eingebettet ? 'mt-1' : 'mt-5'),
      )}
    >
      <div
        data-u1b-route
        onPointerDown={(event) => onRouteZeigenVorbereiten?.(event.target)}
        tabIndex={-1}
        hidden={routeVerborgen}
        inert={routeVerborgen}
        style={gemessen && anordnung === 'neben' ? { gridColumn: 1, gridRow: 2, minWidth: 0 } : undefined}
        className={cn('min-w-0 max-w-full [overflow-wrap:anywhere]', gemessen && (anordnung === 'neben' ? 'min-w-0 border-r border-line-200/80 pr-3 sm:pr-5' : 'rounded-[24px] border border-line-200 bg-white p-3 sm:p-4'), gemessen && anordnung === 'schmal' && mapCanvasVisible && 'order-2')}
      >
        {routeDrawer ? (
          <details data-plan-route-drawer open className="overflow-hidden rounded-[20px] border border-line-200 bg-white">
            <summary className={cn('flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-brand-800', fokusRing)}>
              Routenübersicht
            </summary>
            <div className="border-t border-line-200 p-3 sm:p-4">
              {routeInhalt}
            </div>
          </details>
        ) : routeInhalt}
      </div>
      {mapCanvasVisible ? (
        <div
          data-plan-map-canvas="ein"
          style={gemessen && anordnung === 'neben' ? { gridColumn: 2, gridRow: '2 / span 2', minWidth: 0, alignSelf: 'start' } : undefined}
          className={cn('min-w-0 max-w-full', gemessen && anordnung === 'neben' && 'sticky top-24 z-0', gemessen && anordnung === 'schmal' && 'order-1 mt-3')}
        >
          <TripWorkspaceMap key={reise.id} trip={reise} selectedDay={kanteWahl.art === 'eindeutig' ? '' : highlightId} onDay={onTagWechseln} presentation="canvas" />
        </div>
      ) : null}
      <div
        data-u1b-day
        hidden={dayVerborgen}
        inert={dayVerborgen}
        data-u1b-default-tag={gemessen && defaultId !== '' && bodyId === defaultId ? 'ja' : undefined}
        style={gemessen && anordnung === 'neben' ? { gridColumn: mapCanvasVisible ? 1 : 2, gridRow: mapCanvasVisible ? 3 : 2, minWidth: 0 } : undefined}
        className={cn('min-w-0 max-w-full [overflow-wrap:anywhere]', gemessen && (anordnung === 'neben' ? 'rounded-2xl bg-surface-50/75 p-3 sm:p-4' : 'rounded-[24px] border border-line-200 bg-white p-3 sm:p-4'), gemessen && anordnung === 'schmal' && mapCanvasVisible && 'order-3')}
      >
        {hinweis ? <p data-u1b-hinweis={hinweis.art} className="text-sm leading-6 text-ink-800">{hinweisText(hinweis)}</p> : null}
        {kanteUnlesbar ? <KanteHinweis art="unlesbar" /> : null}
        {kanteWahl.art === 'mehrdeutig' || kanteWahl.art === 'nicht-verfuegbar' ? <KanteHinweis art={kanteWahl.art} /> : null}
        {onZurRoute ? (
          <button type="button" data-u1b-zur-route onClick={onZurRoute} className={cn('mt-3 inline-flex min-h-11 items-center rounded-full border border-line-200 bg-white px-4 text-sm font-semibold text-brand-800', fokusRing)}>
            Zur Route
          </button>
        ) : null}
        {kanteWahl.art === 'eindeutig' ? (
          <KanteDetail zeile={kanteWahl.zeile} onAlleVerbindungen={onAlleVerbindungen} />
        ) : null}
        {editorHalt}
        {kanteWahl.art !== 'eindeutig' && tag && !tagFehlt ? (
          <div className="mt-4 min-w-0 max-w-full rounded-[20px] border border-line-200 bg-surface-50 p-3 sm:p-4">
            {navigator ? (
              <div data-plan-navigator="schritt" className="flex min-w-0 flex-col gap-3">
                <div className="min-w-0 max-w-full">
                  <p data-plan-tag-zaehler className={gemessen ? 'min-w-0 max-w-full text-sm font-semibold text-brand-800 [overflow-wrap:anywhere]' : 'whitespace-nowrap text-sm font-semibold text-brand-800'}>{navigator.text}</p>
                  <p data-plan-tag-datum className="mt-0.5 min-w-0 max-w-full text-xs leading-5 text-ink-700 [overflow-wrap:anywhere]">
                    {tag.dayDate ? kurzesDatum.format(alsDatum(tag.dayDate)) : (tag.title ?? 'Noch ohne Datum')}
                    {laufDesTags ? ` · ${laufDesTags.lesart === 'ziel' ? gespeicherteEtappeAnzeigen(laufDesTags) : laufDesTags.name}` : ''}
                  </p>
                </div>
                <div className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 md:justify-center">
                  <button type="button" data-plan-tag-vorher aria-label="Vorheriger Tag" disabled={!navigator.vorherId || leben.loescht} onClick={() => navigator.vorherId && onTagWechseln(navigator.vorherId)} className={cn('inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-line-200 bg-white text-brand-800 transition hover:border-line-500 disabled:pointer-events-none disabled:opacity-40', fokusRing)}>
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button type="button" data-plan-tag-naechster aria-label="Nächster Tag" disabled={!navigator.naechsterId || leben.loescht} onClick={() => navigator.naechsterId && onTagWechseln(navigator.naechsterId)} className={cn('inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-line-200 bg-white text-brand-800 transition hover:border-line-500 disabled:pointer-events-none disabled:opacity-40', fokusRing)}>
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : null}
            {laufDesTags ? <Tageswahl tage={laufDesTags.tage} gewaehltId={tag.id} onWaehlen={onTagWechseln} /> : null}
            <div id="plan-tag-kontext" data-plan-tag-kontext className={navigator ? 'mt-4 border-t border-line-200 pt-4' : undefined}>
              {tagesKopf}
              {tagesFelder}
            </div>
          </div>
        ) : null}
        {tagesDetails}
      </div>
    </section>
  )
}

function Planpunkt({
  punkt,
  zeit,
  gesperrt,
  gewaehlt,
  onOeffnen,
  onEntfernen,
  onBearbeiten,
  hinweis,
  onPreparation,
  mutationTag = '',
}: {
  hinweis?: ReturnType<typeof vorbereitungenFuerPunkt>[number]
  onPreparation?: (ziel: PreparationZiel) => void
  punkt: TripItem
  zeit: string | null
  gesperrt: boolean
  gewaehlt?: boolean
  onOeffnen?: () => void
  onEntfernen: () => void
  onBearbeiten?: (punkt: TripItem, ausloeser: HTMLButtonElement) => void
  mutationTag?: string
}) {
  const Symbol = ART_SYMBOL[punkt.kind]
  const [fragen, setFragen] = React.useState(false)
  const entfernenKnopf = React.useRef<HTMLButtonElement>(null)
  const abbrechenKnopf = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (fragen) abbrechenKnopf.current?.focus()
  }, [fragen])
  const nichtEntfernen = () => {
    setFragen(false)
    entfernenKnopf.current?.focus()
  }
  const inhalt = (
    <>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {zeit !== null ? (
            <time dateTime={zeit} data-plan-zeit className="text-base font-semibold tabular-nums text-brand-800">
              {zeit}
            </time>
          ) : (
            <span data-plan-flexibel className="text-sm font-medium text-ink-800">Flexibel</span>
          )}
          <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-ink-800">
            <Symbol className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
            {ART_BEZEICHNUNG[punkt.kind]}
          </span>
        </span>
        <strong className="mt-1 block hyphens-auto break-words text-base font-semibold leading-snug text-brand-800">
          {punkt.title}
        </strong>
        {punkt.kind === 'note' ? null : <span className="mt-1.5 block min-w-0"><PlanpunktStatus punkt={punkt} /></span>}
        {punkt.note && (
          <span className="mt-1 block hyphens-auto break-words text-sm leading-6 text-ink-800">
            {punkt.note}
          </span>
        )}
        {punkt.kind !== 'note' && <GespeicherterPreisstand punkt={punkt} />}
      </span>
    </>
  )

  return (
    <li data-plan-punkt={punkt.id} data-plan-gewaehlt={gewaehlt ? 'ja' : 'nein'} className="relative min-w-0 py-1">
      <span
        aria-hidden="true"
        className={cn(
          'absolute -left-[1.05rem] top-6 h-2.5 w-2.5 rounded-full border-2 border-brand-600 ring-4 ring-surface-50 sm:-left-[1.3rem]',
          zeit === null ? 'bg-surface-50' : 'bg-brand-600',
        )}
      />
      <div
        className={cn(
          'flex min-w-0 flex-wrap items-start gap-1 rounded-2xl border bg-white px-2 py-2 sm:px-3',
          gewaehlt ? 'border-brand-600 ring-2 ring-brand-600/15' : 'border-line-200',
        )}
      >
        {onOeffnen ? (
          <button
            type="button"
            aria-expanded={gewaehlt || false}
            onClick={onOeffnen}
            className={cn(
              'flex min-h-11 min-w-0 flex-1 basis-[10rem] items-start rounded-xl py-1 text-left',
              fokusRing,
            )}
          >
            {inhalt}
          </button>
        ) : (
          <div className="flex min-h-11 min-w-0 flex-1 basis-[10rem] items-start py-1">{inhalt}</div>
        )}
        <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end">
        {hinweis && onPreparation && <button type="button" className={cn('min-h-11 min-w-0 max-w-full rounded-full px-3 text-left text-sm text-brand-800 underline underline-offset-4 [overflow-wrap:anywhere]',fokusRing)}
          onClick={()=>onPreparation(hinweis.ziel)}>{hinweis.title}</button>}
        {onBearbeiten && <button type="button" onClick={event => onBearbeiten(punkt, event.currentTarget)} aria-label={`${punkt.title} bearbeiten`}
          className={cn('min-h-11 min-w-0 max-w-full rounded-full px-3 text-sm font-semibold text-brand-800 [overflow-wrap:anywhere]', fokusRing)}>Bearbeiten</button>}
        <button
          ref={entfernenKnopf}
          type="button"
          onClick={() => setFragen((offen) => !offen)}
          data-plan-entfernen={`${mutationTag}:${punkt.id}`}
          disabled={gesperrt}
          aria-label={`${punkt.title} entfernen`}
          aria-expanded={fragen}
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-600 transition hover:bg-white hover:text-danger-600 disabled:pointer-events-none disabled:opacity-40',
            fokusRing,
          )}
        >
          <Trash2 className="h-4 w-4" />
        </button>
        </div>
        {fragen ? (
          <div
            role="group"
            aria-label={`Diesen Punkt entfernen: ${punkt.title}?`}
            data-plan-entfernen-frage={punkt.id}
            className="grid min-w-0 basis-full gap-2 border-t border-line-200 px-1 pb-1 pt-3"
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              event.stopPropagation()
              nichtEntfernen()
            }}
          >
            <div className="break-words text-sm font-semibold text-brand-800">Diesen Punkt entfernen: {punkt.title}?</div>
            <div className="text-meta text-ink-800">
              Er verschwindet aus deiner Reise. Das lässt sich nicht rückgängig machen.
              {istGebucht(punkt) && kannBuchungMarkieren(punkt) ? ' Eine Buchung beim Anbieter bleibt davon unberührt.' : ''}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={gesperrt}
                onClick={() => {
                  setFragen(false)
                  onEntfernen()
                }}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full bg-danger-600 px-4 text-sm font-semibold text-white disabled:opacity-50',
                  fokusRing,
                )}
              >
                Endgültig entfernen
              </button>
              <button
                ref={abbrechenKnopf}
                type="button"
                onClick={nichtEntfernen}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full border border-line-300 px-4 text-sm font-semibold text-brand-800',
                  fokusRing,
                )}
              >
                Abbrechen
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </li>
  )
}
