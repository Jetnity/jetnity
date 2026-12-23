'use client'

import * as React from 'react'
import Suchkalender from '@/components/trips/organisieren/auswahl/Suchkalender'
import { CircleAlert, Plane } from 'lucide-react'

import BuchungsSiegel from '@/components/trips/BuchungsSiegel'
import { GespeicherterPreisstand } from '@/components/trips/LeistungsStatus'
import FlugRoute from '@/components/trips/FlugRoute'
import { routeFactsFuerPunkt } from '@/lib/route/ableitung'
import { istManuellerFlug } from '@/lib/trips/flug-manuell'
import { ersteMeldung, flugRouteManuellSchema, type FlugSegmentManuell } from '@/lib/trips/schema'
import { flugRouteItineraryLesen } from '@/lib/route/schema'
import { kannBuchungMarkieren } from '@/lib/trips/buchung'
import {
  BUCHUNG_AKTION_KLASSE,
  BUCHUNG_BEDEUTUNG,
  BUCHUNG_WIRD_GESPEICHERT,
  bookingItemDisappeared,
  bookingTripChanged,
  bookingZeiger,
  bookingZeigerMerken,
  createBookingMemory,
  startBookingAction,
} from '@/components/trips/useBookingActionLifecycle'
import { datumKurz } from '@/lib/trips/datum-anzeige'
import { flugAbdeckung, type FlugAbschnitt } from '@/lib/trips/flug-abdeckung'
import { gleicherEditorKontext } from '@/lib/trips/manual-journey-editor-completion-1'
import { ORGANISIEREN_FLAECHE_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import type { Trip, TripItem } from '@/types/trips'
import EndpunktZeitzonenFelder from '@/components/trips/EndpunktZeitzonenFelder'
import { endpunktzeitzonenAktiv, punktZeitzonen, type Endpunktzeitzonenvertrag, type PlanpunktMitEndpunktzeitzonen } from '@/lib/trips/endpunkt-zeitzonen'
import { flugnummernAktiv, segmentFlugnummer, type Flugnummernvertrag } from '@/lib/trips/flugnummer-segment'
import NutzerpreisFelder from '@/components/trips/NutzerpreisFelder'
import PreiszeitpunktFelder from '@/components/trips/PreiszeitpunktFelder'
import { nutzerpreisBearbeitbar, weitereNutzerpreisSchema, weitereNutzerpreiseAktiv, type WeitereNutzerpreiseVertrag } from '@/lib/trips/weitere-nutzerpreise'
import { preiszeitpunktAktiv, punktPreisnachweis, type PlanpunktMitPreisnachweis, type Preiszeitpunktvertrag } from '@/lib/trips/preiszeitpunkt-herkunft'

type FlugRouteSpeichern = (itemId: string, segments: FlugSegmentManuell[], zonen?: { departureTimeZone: string | null; arrivalTimeZone: string | null }) => Promise<string | null>

function abschnittTitel(abschnitt: FlugAbschnitt): string {
  const route = `${abschnitt.originName} → ${abschnitt.destinationName}`
  return abschnitt.date ? `${route} · ${datumKurz(abschnitt.date)}` : route
}

const FLUGFELDER = [
  { name: 'origin', label: 'Abflugflughafen (IATA)', type: 'text' },
  { name: 'destination', label: 'Ankunftsflughafen (IATA)', type: 'text' },
  { name: 'departureDate', label: 'Abflugdatum', type: 'date' },
  { name: 'departureTime', label: 'Abflugzeit (optional)', type: 'time' },
  { name: 'arrivalDate', label: 'Ankunftsdatum', type: 'date' },
  { name: 'arrivalTime', label: 'Ankunftszeit (optional)', type: 'time' },
] as const
const ROUTE_KNOPF = 'min-h-11 max-w-full rounded-full border border-line-300 px-3 text-sm font-semibold text-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 disabled:opacity-50'

function leeresFlugsegment(mitNummer = false): FlugSegmentManuell {
  return {
    origin: '', destination: '', departureDate: '', departureTime: null, arrivalDate: '', arrivalTime: null,
    ...(mitNummer ? { flightNumber: '' } : {}),
  }
}

function ManuelleFlugRoute({
  item,
  reiseId,
  onSpeichern,
  oberflaeche,
  zeitzonenvertrag,
  flugnummernvertrag,
}: {
  item: TripItem
  reiseId: string
  onSpeichern: FlugRouteSpeichern
  oberflaeche: { readonly current: number }
  zeitzonenvertrag?: Endpunktzeitzonenvertrag
  flugnummernvertrag?: Flugnummernvertrag
}) {
  const id = React.useId()
  const knopf = React.useRef<HTMLButtonElement>(null)
  const formular = React.useRef<HTMLFormElement>(null)
  const fehlerZusammenfassung = React.useRef<HTMLParagraphElement>(null)
  const hinzufuegen = React.useRef<HTMLButtonElement>(null)
  const lebendig = React.useRef(true)
  const schreibt = React.useRef(false)
  const generationFest = React.useRef(0)
  const reiseFest = React.useRef(reiseId)
  const zielFest = React.useRef(item.id)
  const [generation, setGeneration] = React.useState(0)
  const [gesehen, setGesehen] = React.useState({ reiseId, itemId: item.id })
  const [offen, setOffen] = React.useState(false)
  const [segments, setSegments] = React.useState<FlugSegmentManuell[]>([])
  const vorhandeneZonen = punktZeitzonen(item as PlanpunktMitEndpunktzeitzonen)
  const [departureTimeZone, setDepartureTimeZone] = React.useState(vorhandeneZonen.departureTimeZone)
  const [arrivalTimeZone, setArrivalTimeZone] = React.useState(vorhandeneZonen.arrivalTimeZone)
  const zeitzonenAktiv = endpunktzeitzonenAktiv(zeitzonenvertrag)
  const flugnummernAktivJetzt = flugnummernAktiv(flugnummernvertrag)
  const [fehler, setFehler] = React.useState('')
  const [validieren, setValidieren] = React.useState(false)
  const [fokusVersuch, setFokusVersuch] = React.useState(0)
  const [laeuft, setLaeuft] = React.useState(false)
  const [gespeichert, setGespeichert] = React.useState(false)
  if (!gleicherEditorKontext(
    { reiseId: gesehen.reiseId, zielId: gesehen.itemId },
    { reiseId, zielId: item.id },
  )) {
    setGesehen({ reiseId, itemId: item.id })
    setGeneration((bisher) => bisher + 1)
    setOffen(false)
    setSegments([])
    setFehler('')
    setValidieren(false)
    setGespeichert(false)
    setLaeuft(false)
  }
  const route = flugRouteItineraryLesen(item.routeItinerary)
  const hatRoute = route?.legs.some((leg) => leg.segments.some((segment) =>
    segment.origin.airportCode || segment.destination.airportCode))
  // Bestehende grössere/multi-leg Routen niemals unbemerkt abschneiden/zusammenlegen.
  const zuGross = route && (route.legs.length !== 1 || route.legs[0]!.segments.length > 4)
  // Nach dem ersten Fehlversuch immer den aktuellen Entwurf prüfen, auch nach Add/Remove.
  const pruefung = validieren ? flugRouteManuellSchema.safeParse({ segments }) : null
  const validierungsfehler = pruefung && !pruefung.success ? pruefung.error : null
  const meldung = validierungsfehler ? ersteMeldung(validierungsfehler) : fehler
  const feldfehler = new Map<string, string>()
  for (const issue of validierungsfehler?.issues ?? []) {
    const [wurzel, index, feld] = issue.path
    if (issue.path.length !== 3 || wurzel !== 'segments' || typeof index !== 'number'
      || !segments[index] || !(FLUGFELDER.some((eintrag) => eintrag.name === feld) || feld === 'flightNumber')) continue
    const schluessel = `${index}-${feld}`
    if (!feldfehler.has(schluessel)) feldfehler.set(schluessel, issue.message)
  }

  React.useLayoutEffect(() => {
    const gewechselt = generationFest.current !== generation
      || reiseFest.current !== reiseId
      || zielFest.current !== item.id
    generationFest.current = generation
    reiseFest.current = reiseId
    zielFest.current = item.id
    if (gewechselt) schreibt.current = false
  }, [generation, reiseId, item.id])

  React.useEffect(() => {
    lebendig.current = true
    return () => { lebendig.current = false }
  }, [])

  React.useEffect(() => {
    if (offen) formular.current?.querySelector('input')?.focus()
  }, [offen])

  React.useEffect(() => {
    if (fokusVersuch === 0) return
    // Erst nach dem Render sind aktuelle Markierungen und Summary im DOM.
    const ziel = formular.current?.querySelector<HTMLElement>('input[aria-invalid="true"], button[data-invalid="true"]')
      ?? fehlerZusammenfassung.current
    ziel?.focus()
  }, [fokusVersuch])

  const schliessen = () => {
    setOffen(false)
    setFehler('')
    knopf.current?.focus()
  }
  const speichern = async (event: React.FormEvent) => {
    event.preventDefault()
    if (schreibt.current || zuGross) return
    const geprueft = flugRouteManuellSchema.safeParse({ segments })
    if (!geprueft.success) {
      setFehler('')
      setValidieren(true)
      setFokusVersuch((bisher) => bisher + 1)
      return
    }
    const zielReise = reiseFest.current
    const zielItem = zielFest.current
    const generationJetzt = generationFest.current
    const besitzBeimStart = oberflaeche.current
    const segmente = geprueft.data.segments
    const passt = () => lebendig.current && generationFest.current === generationJetzt && gleicherEditorKontext(
      { reiseId: reiseFest.current, zielId: zielFest.current },
      { reiseId: zielReise, zielId: zielItem },
    )
    const fokusGehoert = () => oberflaeche.current === besitzBeimStart
    setValidieren(false)
    schreibt.current = true
    setLaeuft(true)
    setFehler('')
    try {
      const meldung = zeitzonenAktiv
        ? await onSpeichern(zielItem, segmente, { departureTimeZone, arrivalTimeZone })
        : await onSpeichern(zielItem, segmente)
      if (!passt()) return
      if (meldung) {
        setFehler(meldung)
        if (fokusGehoert()) setFokusVersuch((bisher) => bisher + 1)
      } else {
        setOffen(false)
        setFehler('')
        if (fokusGehoert()) knopf.current?.focus()
        setGespeichert(true)
      }
    } catch {
      if (!passt()) return
      setFehler('Die Flugroute konnte nicht gespeichert werden. Bitte versuche es erneut.')
      if (fokusGehoert()) setFokusVersuch((bisher) => bisher + 1)
    } finally {
      if (passt()) {
        schreibt.current = false
        setLaeuft(false)
      }
    }
  }

  return (
    <div className="min-w-0 border-t border-line-100 pt-3" data-flug-editor="" onKeyDown={(event) => {
      if (event.key !== 'Escape' || !offen) return
      event.preventDefault()
      event.stopPropagation()
      if (!schreibt.current) schliessen()
    }}>
      <button ref={knopf} type="button" aria-expanded={offen} aria-controls={offen ? `${id}-formular` : undefined}
        aria-disabled={laeuft} className={ROUTE_KNOPF} onClick={() => {
          if (schreibt.current) return
          if (offen) { schliessen(); return }
          setSegments(route && !zuGross ? route.legs[0]!.segments.map((segment) => ({
            origin: segment.origin.airportCode ?? '', destination: segment.destination.airportCode ?? '',
            departureDate: segment.departureDate ?? '', departureTime: segment.departureTime,
            arrivalDate: segment.arrivalDate ?? '', arrivalTime: segment.arrivalTime,
            ...(flugnummernAktivJetzt ? { flightNumber: segmentFlugnummer(segment) ?? '' } : {}),
          })) : [leeresFlugsegment(flugnummernAktivJetzt)])
          setFehler(''); setValidieren(false); setGespeichert(false); setOffen(true)
        }}>
        {hatRoute ? 'Flugroute ändern' : 'Flugroute ergänzen'}
      </button>
      {offen ? (
        <form ref={formular} id={`${id}-formular`} aria-label={`Flugroute für ${item.title}`} noValidate
          onSubmit={speichern} aria-busy={laeuft} aria-describedby={meldung ? `${id}-fehler` : undefined}
          className="mt-3 grid min-w-0 gap-3">
          {zuGross ? (
            <p role="alert" className="break-words text-sm text-danger-600">Diese gespeicherte Route umfasst mehr als eine Flugstrecke oder vier Segmente und kann hier nicht geändert werden.</p>
          ) : <>
            <p className="text-xs leading-5 text-ink-800">Ein bis vier zusammenhängende Flugsegmente. Verwende die Daten und Ortszeiten deiner Reiseunterlagen.</p>
            {segments.map((segment, index) => (
              <fieldset key={index} disabled={laeuft} className="grid min-w-0 gap-3 rounded-xl border border-line-200 p-3">
                <legend className="px-1 text-sm font-semibold text-brand-800">Segment {index + 1}</legend>
                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                  {FLUGFELDER.map((feld) => {
                    const feldId = `${id}-${index}-${feld.name}`
                    const feldmeldung = feldfehler.get(`${index}-${feld.name}`)
                    return (
                      <div key={feld.name} className="grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-1">
                        {feld.type === 'date' ? <Suchkalender start={segment[feld.name]} ende="" startLabel={feld.label} endeLabel="" einzeln
                          startId={feldId} min="1900-01-01" max="9999-12-31" minTage={0} disabled={laeuft}
                          kontext={`Segment ${index + 1} · Ortsdatum`} startFehler={Boolean(feldmeldung)} startBeschrieben={feldmeldung ? `${feldId}-fehler` : undefined}
                          setzen={wert => setSegments(bisher => bisher.map((eintrag, stelle) =>
                            stelle === index ? { ...eintrag, [feld.name]: wert } : eintrag))} /> : <>
                        <label htmlFor={feldId} className="min-w-0 max-w-full break-words text-sm font-medium text-brand-800">{feld.label}</label>
                        <input id={feldId} type={feld.type} value={segment[feld.name] ?? ''}
                          required={feld.type !== 'time'} maxLength={feld.type === 'text' ? 3 : undefined}
                          autoCapitalize={feld.type === 'text' ? 'characters' : undefined} spellCheck={false}
                          aria-invalid={Boolean(feldmeldung) || undefined} aria-describedby={feldmeldung ? `${feldId}-fehler` : undefined}
                          onChange={(event) => setSegments((bisher) => bisher.map((eintrag, stelle) =>
                            stelle === index ? { ...eintrag, [feld.name]: event.target.value } : eintrag))}
                          className={`min-h-11 min-w-0 w-full max-w-full rounded-xl border px-3 text-base focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 ${feldmeldung ? 'border-danger-600 bg-surface-50' : 'border-line-300 bg-white'}`} />
                        </>}
                        {feldmeldung ? <p id={`${feldId}-fehler`} role="alert" className="flex min-w-0 gap-1 text-sm text-danger-600">
                          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="min-w-0 break-words">{feldmeldung}</span>
                        </p> : null}
                      </div>
                    )
                  })}
                </div>
                {flugnummernAktivJetzt ? (() => {
                  const feldId = `${id}-${index}-flightNumber`
                  const feldmeldung = feldfehler.get(`${index}-flightNumber`)
                  return (
                    <div className="grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-1" data-flugnummer-feld="">
                      <label htmlFor={feldId} className="min-w-0 max-w-full break-words text-sm font-medium text-brand-800">Flugnummer, optional</label>
                      <input id={feldId} type="text" value={typeof segment.flightNumber === 'string' ? segment.flightNumber : ''} maxLength={16}
                        autoCapitalize="characters" spellCheck={false} autoComplete="off"
                        aria-invalid={Boolean(feldmeldung) || undefined} aria-describedby={feldmeldung ? `${feldId}-fehler` : `${feldId}-hinweis`}
                        onChange={(event) => setSegments((bisher) => bisher.map((eintrag, stelle) =>
                          stelle === index ? { ...eintrag, flightNumber: event.target.value } : eintrag))}
                        className={`min-h-11 min-w-0 w-full max-w-full rounded-xl border px-3 text-base focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 ${feldmeldung ? 'border-danger-600 bg-surface-50' : 'border-line-300 bg-white'}`} />
                      <p id={`${feldId}-hinweis`} className="text-xs leading-5 text-ink-800">Nutzerangabe für diesen Teilflug. Keine Anbieterbestätigung.</p>
                      {feldmeldung ? <p id={`${feldId}-fehler`} role="alert" className="flex min-w-0 gap-1 text-sm text-danger-600">
                        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 break-words">{feldmeldung}</span>
                      </p> : null}
                    </div>
                  )
                })() : null}
                <button type="button" disabled={segments.length <= 1 || laeuft} className={`${ROUTE_KNOPF} justify-self-start`}
                  aria-label={`Segment ${index + 1} entfernen`} onClick={() => {
                    setSegments((bisher) => bisher.filter((_, stelle) => stelle !== index))
                    // Nach dem Commit ist der bei vier Segmenten gesperrte Knopf wieder fokussierbar.
                    queueMicrotask(() => hinzufuegen.current?.focus())
                  }}>Segment entfernen</button>
              </fieldset>
            ))}
            <button ref={hinzufuegen} type="button" disabled={segments.length >= 4 || laeuft} className={`${ROUTE_KNOPF} justify-self-start`}
              onClick={() => setSegments((bisher) => bisher.length < 4 ? [...bisher, leeresFlugsegment(flugnummernAktivJetzt)] : bisher)}>Segment hinzufügen</button>
            {zeitzonenAktiv ? <EndpunktZeitzonenFelder departureTimeZone={departureTimeZone} arrivalTimeZone={arrivalTimeZone} disabled={laeuft}
              punkt={{ ...item, departureTimeZone, arrivalTimeZone }}
              onChange={(next) => { setDepartureTimeZone(next.departureTimeZone); setArrivalTimeZone(next.arrivalTimeZone) }} /> : null}
          </>}
          {meldung ? <p ref={fehlerZusammenfassung} id={`${id}-fehler`} role={feldfehler.size === 0 ? 'alert' : undefined} tabIndex={-1}
            className="break-words rounded text-sm text-danger-600 focus:outline-none focus:ring-4 focus:ring-brand-600/15">{meldung}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={laeuft || Boolean(zuGross)} className="min-h-11 rounded-full bg-brand-800 px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/20 disabled:opacity-50">
              {laeuft ? 'Wird gespeichert …' : 'Speichern'}
            </button>
            <button type="button" disabled={laeuft} className={ROUTE_KNOPF} onClick={schliessen}>Abbrechen</button>
          </div>
        </form>
      ) : null}
      {gespeichert ? <p role="status" className="mt-2 text-sm text-brand-700">Flugroute gespeichert.</p> : null}
    </div>
  )
}

type FlugPreisSpeichern = (itemId: string, preis: { priceAmount: number | null; priceCurrency: string | null }, nachweis?: { priceAsOf: string | null }) => Promise<string | null>

function ManuellerFlugPreis({
  item,
  onSpeichern,
  preiszeitpunktvertrag,
}: {
  item: TripItem
  onSpeichern: FlugPreisSpeichern
  preiszeitpunktvertrag?: Preiszeitpunktvertrag
}) {
  const [betrag, setBetrag] = React.useState(item.priceAmount)
  const [waehrung, setWaehrung] = React.useState(item.priceCurrency)
  const vorhandenerStand = punktPreisnachweis(item as PlanpunktMitPreisnachweis)
  const [priceAsOf, setPriceAsOf] = React.useState(vorhandenerStand.priceAsOf && /^\d{4}-\d{2}-\d{2}$/.test(vorhandenerStand.priceAsOf) ? vorhandenerStand.priceAsOf : '')
  const [fehler, setFehler] = React.useState('')
  const [laeuft, setLaeuft] = React.useState(false)
  const speichern = async (event: React.FormEvent) => {
    event.preventDefault()
    const geprueft = weitereNutzerpreisSchema.safeParse({ priceAmount: betrag, priceCurrency: waehrung })
    if (!geprueft.success) {
      setFehler('Bitte prüfe Betrag und Währung. Ohne Betrag bleibt der Preis offen. 0 bedeutet kostenlos.')
      return
    }
    setLaeuft(true)
    setFehler('')
    const meldung = await onSpeichern(item.id, geprueft.data, preiszeitpunktAktiv(preiszeitpunktvertrag) ? { priceAsOf: priceAsOf || null } : undefined)
    setLaeuft(false)
    if (meldung) setFehler(meldung)
  }
  return <form className="mt-3 grid min-w-0 gap-3" data-flug-nutzerpreis="" onSubmit={speichern}>
    <NutzerpreisFelder betrag={betrag} waehrung={waehrung} disabled={laeuft} onChange={(next) => { setBetrag(next.priceAmount); setWaehrung(next.priceCurrency) }} />
    {preiszeitpunktAktiv(preiszeitpunktvertrag) && <PreiszeitpunktFelder priceAsOf={priceAsOf} disabled={laeuft} onChange={setPriceAsOf} />}
    {fehler ? <p role="alert" className="text-sm text-danger-600">{fehler}</p> : null}
    <button type="submit" disabled={laeuft} className={ROUTE_KNOPF}>{laeuft ? 'Preis wird gespeichert …' : 'Eigenen Gesamtpreis speichern'}</button>
  </form>
}

export default function FlugBestand({
  reise,
  ohneTag = [],
  onBuchungsstatus,
  onFlugRouteManuell,
  onFlugPreisManuell,
  zeitzonenvertrag,
  flugnummernvertrag,
  weitereNutzerpreiseVertrag,
  preiszeitpunktvertrag,
}: {
  onFlugRouteManuell?: FlugRouteSpeichern
  onFlugPreisManuell?: FlugPreisSpeichern
  reise: Trip
  ohneTag?: readonly TripItem[]
  onBuchungsstatus?: (itemId: string, gebucht: boolean) => Promise<string | null>
  zeitzonenvertrag?: Endpunktzeitzonenvertrag
  flugnummernvertrag?: Flugnummernvertrag
  weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag
  preiszeitpunktvertrag?: Preiszeitpunktvertrag
}) {
  const abdeckung = flugAbdeckung(reise, ohneTag)
  const aktionIds = [
    ...abdeckung.abschnitte.flatMap((abschnitt) => (abschnitt.item ? [abschnitt.item.id] : [])),
    ...abdeckung.unzugeordnet.map((item) => item.id),
  ]
  const [memory] = React.useState(createBookingMemory())
  const [pendingId, setPendingId] = React.useState<string | null>(null)
  const [meldung, setMeldung] = React.useState('')
  const [seenTripId, setSeenTripId] = React.useState(reise.id)
  if (bookingTripChanged(memory, seenTripId, reise.id)) {
    setSeenTripId(reise.id)
    setPendingId(null)
    setMeldung('')
  }
  if (bookingItemDisappeared(memory, aktionIds)) setPendingId(null)
  const [saved, setSaved] = React.useState<{ itemId: string; reiseId: string; segments: FlugSegmentManuell[]; context: string; besitz: number } | null>(null)
  const [saveStatus, setSaveStatus] = React.useState('')
  const [oberflaeche, setOberflaeche] = React.useState(0)
  const oberflaecheRef = React.useRef(0)
  if (saved && (saved.reiseId !== reise.id || saved.besitz !== oberflaeche)) setSaved(null)
  const root = React.useRef<HTMLElement>(null)
  const writeOrder = React.useRef(0)
  const reiseIdRef = React.useRef(reise.id)
  const editorBeruehrt = (event: React.SyntheticEvent) => {
    const ziel = event.target
    if (!(ziel instanceof Element) || !ziel.closest('[data-flug-editor]')) return
    oberflaecheRef.current += 1
    setOberflaeche(oberflaecheRef.current)
  }
  React.useLayoutEffect(() => {
    reiseIdRef.current = reise.id
    if (!saved || saved.reiseId !== reise.id || saved.besitz !== oberflaecheRef.current) return
    if (window.location.href !== saved.context || root.current?.closest('[hidden], [inert]')) return
    const row = root.current?.querySelector<HTMLElement>(`[data-flug-punkt="${CSS.escape(saved.itemId)}"]`)
    if (root.current?.querySelector('[data-flug-editor] [aria-expanded="true"]')) {
      setSaved(null)
      return
    }
    const item = [...reise.days.flatMap(day => day.items), ...ohneTag, ...reise.ohneTag].find(p => p.id === saved.itemId)
    const segments = flugRouteItineraryLesen(item?.routeItinerary)?.legs[0]?.segments
    if (!segments || JSON.stringify(segments.map(segment => ({ origin: segment.origin.airportCode, destination: segment.destination.airportCode,
      departureDate: segment.departureDate, departureTime: segment.departureTime, arrivalDate: segment.arrivalDate, arrivalTime: segment.arrivalTime,
      ...(saved.segments.some((eintrag) => eintrag.flightNumber !== undefined)
        ? { flightNumber: segmentFlugnummer(segment) ?? '' } : {}) }))) !== JSON.stringify(saved.segments.map((eintrag) => ({
          origin: eintrag.origin, destination: eintrag.destination, departureDate: eintrag.departureDate, departureTime: eintrag.departureTime,
          arrivalDate: eintrag.arrivalDate, arrivalTime: eintrag.arrivalTime,
          ...(eintrag.flightNumber !== undefined ? { flightNumber: typeof eintrag.flightNumber === 'string' ? eintrag.flightNumber : '' } : {}),
        })))) return
    const target = row?.querySelector<HTMLElement>('button')
    if (target) {
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'center', behavior: 'instant' })
      setSaveStatus('Flugroute gespeichert. Der gespeicherte Flug ist ausgewählt.')
      setSaved(null)
    }
  }, [reise, ohneTag, saved])
  const routeSpeichern: FlugRouteSpeichern = async (itemId, segments, zonen) => {
    if (!onFlugRouteManuell) return 'Die Flugroute kann hier nicht gespeichert werden.'
    const request = ++writeOrder.current
    const context = window.location.href
    const reiseId = reiseIdRef.current
    const besitz = oberflaecheRef.current
    setSaveStatus('')
    const error = zonen === undefined
      ? await onFlugRouteManuell(itemId, segments)
      : await onFlugRouteManuell(itemId, segments, zonen)
    if (!error && request === writeOrder.current && window.location.href === context && reiseIdRef.current === reiseId && oberflaecheRef.current === besitz) {
      setSaved({ itemId, reiseId, segments, context, besitz })
    }
    return error
  }

  const setzen = (itemId: string, gebucht: boolean, button: HTMLButtonElement | null, zeiger = bookingZeiger(null)) => {
    if (!onBuchungsstatus) return
    startBookingAction(memory, onBuchungsstatus, itemId, gebucht, button, (nextPending, nextMessage) => {
      setPendingId(nextPending)
      setMeldung(nextMessage)
    }, zeiger)
  }

  return (
    <section
      ref={root}
      aria-label="Deine Flüge"
      aria-busy={pendingId !== null}
      data-organisieren-flaeche="bestand"
      className={ORGANISIEREN_FLAECHE_KLASSE}
      onClickCapture={editorBeruehrt}
      onChangeCapture={editorBeruehrt}
      onKeyDownCapture={editorBeruehrt}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-kicker uppercase text-brand-600">Deine Flüge</p>
          <h2 className="mt-1 text-title text-brand-800">
            Bestand und Status
          </h2>
          <p className="mt-1 text-sm leading-6 text-ink-800">{abdeckung.zusammenfassung}</p>
        </div>
        <Plane className="h-5 w-5 text-brand-600" aria-hidden="true" />
      </div>

      {abdeckung.abschnitte.length === 0 && abdeckung.unzugeordnet.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-surface-25 px-4 py-3 text-sm leading-6 text-ink-800">
          {abdeckung.bestimmbar
            ? 'Für diese Reise ist kein Flugabschnitt erforderlich, oder es liegt noch keiner vor.'
            : 'Die benötigten Flugabschnitte sind aus den vorliegenden Reisedaten noch nicht vollständig bestimmbar.'}
        </p>
      ) : (
        <ul className="mt-5 grid gap-2">
          {abdeckung.abschnitte.map((abschnitt) => (
            <li
              key={abschnitt.id}
              data-flug-punkt={abschnitt.item?.id}
              className="grid min-w-0 gap-3 rounded-2xl border border-line-200 px-3 py-3"
            >
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-brand-800 break-words">{abschnittTitel(abschnitt)}</p>
                  {abschnitt.item ? (
                    <div className="mt-2">
                      <FlugRoute facts={routeFactsFuerPunkt(abschnitt.item)} />
                    </div>
                  ) : null}
                </div>
                <div className="flex min-h-11 flex-wrap items-center gap-2">
                  <BuchungsSiegel status={abschnitt.status} punkt={abschnitt.item} />
                  {abschnitt.item && <GespeicherterPreisstand punkt={abschnitt.item} />}
                  {abschnitt.item && kannBuchungMarkieren(abschnitt.item) && onBuchungsstatus ? (
                    <button
                      type="button"
                      disabled={pendingId !== null && pendingId !== abschnitt.item.id}
                      aria-disabled={pendingId !== null}
                      onPointerDown={bookingZeigerMerken}
                      onClick={(event) => setzen(abschnitt.item!.id, abschnitt.status !== 'booked', event?.currentTarget ?? null, bookingZeiger(event))}
                      className={`${BUCHUNG_AKTION_KLASSE}${pendingId !== null ? ' opacity-50' : ''}`}
                    >
                      {pendingId === abschnitt.item.id ? 'Wird gespeichert …' : abschnitt.status === 'booked' ? 'Buchung korrigieren' : 'Als gebucht markieren'}
                    </button>
                  ) : null}
                </div>
              </div>
              {abschnitt.item && onFlugRouteManuell && istManuellerFlug(abschnitt.item) ? (
                <ManuelleFlugRoute key={`${reise.id}:${abschnitt.item.id}`} reiseId={reise.id} item={abschnitt.item} onSpeichern={routeSpeichern} oberflaeche={oberflaecheRef} zeitzonenvertrag={zeitzonenvertrag} flugnummernvertrag={flugnummernvertrag} />
              ) : null}
              {abschnitt.item && onFlugPreisManuell && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) && nutzerpreisBearbeitbar(abschnitt.item) ? (
                <ManuellerFlugPreis item={abschnitt.item} onSpeichern={onFlugPreisManuell} preiszeitpunktvertrag={preiszeitpunktvertrag} />
              ) : null}
            </li>
          ))}
          {abdeckung.unzugeordnet.map((item) => (
            <li
              key={item.id}
              data-flug-punkt={item.id}
              className="grid min-w-0 gap-3 rounded-2xl border border-line-200 px-3 py-3"
            >
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-brand-800 break-words">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-5 text-ink-800">
                    Noch keinem Reiseabschnitt sicher zuordenbar
                  </p>
                  <div className="mt-2">
                    <FlugRoute facts={routeFactsFuerPunkt(item)} />
                  </div>
                </div>
                <div className="flex min-h-11 flex-wrap items-center gap-2">
                  <BuchungsSiegel status={item.bookingStatus === 'booked' ? 'booked' : 'selected'} punkt={item} />
                  <GespeicherterPreisstand punkt={item} />
                  {kannBuchungMarkieren(item) && onBuchungsstatus ? (
                    <button
                      type="button"
                      disabled={pendingId !== null && pendingId !== item.id}
                      aria-disabled={pendingId !== null}
                      onPointerDown={bookingZeigerMerken}
                      onClick={(event) => setzen(item.id, item.bookingStatus !== 'booked', event?.currentTarget ?? null, bookingZeiger(event))}
                      className={`${BUCHUNG_AKTION_KLASSE}${pendingId !== null ? ' opacity-50' : ''}`}
                    >
                      {pendingId === item.id ? 'Wird gespeichert …' : item.bookingStatus === 'booked' ? 'Buchung korrigieren' : 'Als gebucht markieren'}
                    </button>
                  ) : null}
                </div>
              </div>
              {onFlugRouteManuell && istManuellerFlug(item) ? (
                <ManuelleFlugRoute key={`${reise.id}:${item.id}`} reiseId={reise.id} item={item} onSpeichern={routeSpeichern} oberflaeche={oberflaecheRef} zeitzonenvertrag={zeitzonenvertrag} flugnummernvertrag={flugnummernvertrag} />
              ) : null}
              {onFlugPreisManuell && weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) && nutzerpreisBearbeitbar(item) ? (
                <ManuellerFlugPreis item={item} onSpeichern={onFlugPreisManuell} preiszeitpunktvertrag={preiszeitpunktvertrag} />
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {onBuchungsstatus && [...abdeckung.abschnitte.flatMap((abschnitt) => (abschnitt.item ? [abschnitt.item] : [])), ...abdeckung.unzugeordnet].some(kannBuchungMarkieren) ? (
        <p className="mt-3 text-meta text-ink-700">{BUCHUNG_BEDEUTUNG}</p>
      ) : null}
      {saveStatus ? <p role="status" className="mt-3 text-sm text-brand-700">{saveStatus}</p> : null}
      {pendingId ? <p role="status" className="mt-4 text-sm text-ink-800">{BUCHUNG_WIRD_GESPEICHERT}</p> : null}
      {meldung ? (
        <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {meldung}
        </p>
      ) : null}
    </section>
  )
}
