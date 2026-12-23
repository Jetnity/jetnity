'use client'

import * as React from 'react'
import UnterkunftPreisFelder from './UnterkunftPreisFelder'
import { preisEingabe, preisBearbeitbar, vorbereiteterPreisvertrag, type Preisvertrag, type PlanpunktMitNutzerpreis } from '@/lib/trips/unterkunft-nutzerpreis'
import { type Autofahrtvertrag } from '@/lib/trips/eigene-autofahrt'
import EndpunktZeitzonenFelder from '@/components/trips/EndpunktZeitzonenFelder'
import PreiszeitpunktFelder from '@/components/trips/PreiszeitpunktFelder'
import NutzerpreisFelder from '@/components/trips/NutzerpreisFelder'
import { nutzerpreisBearbeitbar, weitereNutzerpreiseAktiv, type WeitereNutzerpreiseVertrag } from '@/lib/trips/weitere-nutzerpreise'
import { endpunktzeitzonenAktiv, punktZeitzonen, type Endpunktzeitzonenvertrag, type PlanpunktMitEndpunktzeitzonen } from '@/lib/trips/endpunkt-zeitzonen'
import { preisnachweisErlaubtFuer, preiszeitpunktAktiv, punktPreisnachweis, type PlanpunktMitPreisnachweis, type Preiszeitpunktvertrag } from '@/lib/trips/preiszeitpunkt-herkunft'
import Suchkalender from '@/components/trips/organisieren/auswahl/Suchkalender'
import ReisedatenFelder from '@/components/trips/ReisedatenFelder'
import { reisedatenLesen, type ManuelleReisedaten } from '@/lib/trips/manuelle-reisedaten'
import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { datumMitWochentag } from '@/lib/trips/datum-anzeige'
import { GRENZEN, planpunktFormularSchema, type PlanpunktFormular } from '@/lib/trips/schema'
import { KONFLIKT, allePlanpunkte, manuellBearbeitbar, manuellerInhaltSchema, punktAendern, type PlanAenderung } from '@/lib/trips/trip-plan-integrated/manual'
import { aenderungsAuswirkung, planSnapshot } from '@/lib/trips/trip-plan-integrated/day'
import { sichtbaresZielUrteil } from '@/lib/trips/trip-plan-editing-placement-recovery-1'
import { TRIP_ITEM_KINDS, type Trip, type TripItem, type TripItemKind } from '@/types/trips'

const feld = 'min-h-11 w-full min-w-0 max-w-full rounded-xl border border-line-200 bg-white px-3 py-2 text-base focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10'
const knopf = 'min-w-0 max-w-full whitespace-normal [overflow-wrap:anywhere] min-h-11 rounded-full border border-line-300 px-4 py-2 text-sm font-semibold text-brand-800 focus-visible:ring-4 focus-visible:ring-brand-600/15'

function textfeldSichtbarHalten(event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
  const element = event.currentTarget
  // Safari can stop scrolling when the caret is visible but the field still extends below it.
  requestAnimationFrame(() => {
    if (document.activeElement !== element) return
    const box = element.getBoundingClientRect()
    const stil = getComputedStyle(element)
    // Both text fields use focus:ring-4 in addition to the theme's outline.
    const rand = Math.max(4, parseFloat(stil.outlineWidth) + parseFloat(stil.outlineOffset))
    const sichtbereich = window.visualViewport
    const hoehe = sichtbereich?.height ?? window.innerHeight
    if (box.height + 2 * rand > hoehe) return
    const unten = Math.ceil(box.bottom + rand - ((sichtbereich?.offsetTop ?? 0) + hoehe))
    if (unten > 0) window.scrollBy({ top: unten, behavior: 'instant' })
  })
}

function entwurfLesen(werte: {
  title: string
  note: string
  startsOn: string
  startsAt: string
  endsOn: string
  endsAt: string
  dayId: string
  reisedaten: ManuelleReisedaten
  betrag: string
  waehrung: string
  nutzerpreis: { priceAmount: number | null; priceCurrency: string | null }
  priceAsOf: string
}) {
  return JSON.stringify(werte)
}

/** Mounted per trip/item/day/editor generation. A late response cannot close another form. */
export default function PlanpunktEditor({
  reise,
  tagId,
  item,
  generation,
  initialKind = 'activity',
  preisvertrag,
  autofahrtvertrag,
  zeitzonenvertrag,
  preiszeitpunktvertrag,
  weitereNutzerpreiseVertrag,
  onAnlegen,
  onBearbeiten,
  onFertig,
  onAbbrechen,
  operationBeginnen,
  operationAktuell,
}: {
  reise: Trip
  tagId: string
  item?: PlanpunktMitNutzerpreis
  generation: number
  preisvertrag?: Preisvertrag
  autofahrtvertrag?: Autofahrtvertrag
  zeitzonenvertrag?: Endpunktzeitzonenvertrag
  preiszeitpunktvertrag?: Preiszeitpunktvertrag
  weitereNutzerpreiseVertrag?: WeitereNutzerpreiseVertrag
  initialKind?: TripItemKind
  onAnlegen: (tagId: string, values: PlanpunktFormular) => Promise<string | null>
  onBearbeiten?: (original: TripItem, change: PlanAenderung) => Promise<string | null>
  onFertig: () => void
  onAbbrechen: () => void
  operationBeginnen: () => number
  operationAktuell: (id: number) => boolean
}) {
  const [original] = React.useState(item)
  const [clientRef] = React.useState(() => crypto.randomUUID())
  const [kind, setKind] = React.useState<TripItemKind>(item?.kind ?? initialKind)
  const [betrag, setBetrag] = React.useState(() => item?.userStayPrice ? String(item.userStayPrice.amountMinor / 100) : '')
  const [waehrung, setWaehrung] = React.useState(item?.userStayPrice?.currency ?? '')
  const [preisfehler, setPreisfehler] = React.useState(false)
  const preisAktiv = preisvertrag === vorbereiteterPreisvertrag && original && preisBearbeitbar(original)
  const preis = preisEingabe(betrag, waehrung)
  const [title, setTitle] = React.useState(item?.title ?? '')
  const [note, setNote] = React.useState(item?.note ?? '')
  const [reisedaten, setReisedaten] = React.useState(() => reisedatenLesen(item))
  const [nutzerpreis, setNutzerpreis] = React.useState(() => ({
    priceAmount: item && (item.kind === 'activity' || item.kind === 'flight') ? item.priceAmount : null,
    priceCurrency: item && (item.kind === 'activity' || item.kind === 'flight') ? item.priceCurrency : null,
  }))
  const weiterePreisAktiv = weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) && (
    original
      ? nutzerpreisBearbeitbar(original)
      : kind === 'activity' || kind === 'flight'
  )
  const flugpreisNur = Boolean(original && original.kind === 'flight' && weiterePreisAktiv)
  // Only NEW forms visibly suggest the selected date. Existing null stays null.
  const [startsOn, setStartsOn] = React.useState(item ? item.startsOn ?? '' : reise.days.find(day => day.id === tagId)?.dayDate ?? '')
  const [startsAt, setStartsAt] = React.useState(item?.startsAt ?? '')
  const [endsOn, setEndsOn] = React.useState(item?.endsOn ?? '')
  const [endsAt, setEndsAt] = React.useState(item?.endsAt ?? '')
  const vorhandeneZonen = punktZeitzonen(item ?? { kind: 'note' } as PlanpunktMitEndpunktzeitzonen)
  const [departureTimeZone, setDepartureTimeZone] = React.useState(vorhandeneZonen.departureTimeZone)
  const [arrivalTimeZone, setArrivalTimeZone] = React.useState(vorhandeneZonen.arrivalTimeZone)
  const zeitzonenAktiv = endpunktzeitzonenAktiv(zeitzonenvertrag) && kind === 'transfer'
  const vorhandenerPreisstand = punktPreisnachweis(item as PlanpunktMitPreisnachweis | undefined)
  const [priceAsOf, setPriceAsOf] = React.useState(vorhandenerPreisstand.priceAsOf && /^\d{4}-\d{2}-\d{2}$/.test(vorhandenerPreisstand.priceAsOf) ? vorhandenerPreisstand.priceAsOf : '')
  const preiszeitpunktAktivJetzt = preiszeitpunktAktiv(preiszeitpunktvertrag) && (preisnachweisErlaubtFuer(kind) || (weiterePreisAktiv && kind === 'activity'))
  const [dayId, setDayId] = React.useState(item ? item.dayId ?? '' : tagId)
  const [fehler, setFehler] = React.useState('')
  const [phase, setPhaseState] = React.useState<'bereit' | 'speichert' | 'warteAufBestaetigung' | 'beobachte'>('bereit')
  const [operationId, setOperationId] = React.useState(0)
  const [eingefroren, setEingefroren] = React.useState<string | null>(null)
  const [erwartet, setErwartet] = React.useState<TripItem | null>(null)
  const phaseRef = React.useRef(phase)
  const lebendig = React.useRef(true)
  const schreibt = React.useRef(false)
  const gemeldet = React.useRef(false)
  const operationRef = React.useRef(0)
  const entwurfBeiSubmit = React.useRef<string | null>(null)
  const erwartetRef = React.useRef<TripItem | null>(null)
  const reiseRef = React.useRef(reise)
  const generationRef = React.useRef(generation)
  const onFertigRef = React.useRef(onFertig)
  const operationAktuellRef = React.useRef(operationAktuell)
  const formular = React.useRef<HTMLFormElement>(null)
  React.useLayoutEffect(() => {
    phaseRef.current = phase
    if (phase !== 'speichert' && phase !== 'warteAufBestaetigung') schreibt.current = false
    reiseRef.current = reise
    generationRef.current = generation
    onFertigRef.current = onFertig
    operationAktuellRef.current = operationAktuell
  }, [phase, reise, generation, onFertig, operationAktuell])
  const laeuft = phase === 'speichert' || phase === 'warteAufBestaetigung'
  const setPhase = (naechste: typeof phase) => {
    phaseRef.current = naechste
    setPhaseState(naechste)
  }
  const entwurfJetzt = () => entwurfLesen({
    title, note, startsOn, startsAt, endsOn, endsAt, dayId, reisedaten, betrag, waehrung, nutzerpreis, priceAsOf,
  })
  const entwurfGleich = () => entwurfBeiSubmit.current !== null && entwurfBeiSubmit.current === entwurfJetzt()
  const besitzt = (operationId: number) =>
    lebendig.current && operationAktuellRef.current(operationId) && generationRef.current === generation && operationRef.current === operationId
  const urteil = (graph: Trip, ziel: TripItem | null) => {
    if (!original || !ziel) return 'fremd' as const
    return sichtbaresZielUrteil(
      allePlanpunkte(graph).filter((punkt) => punkt.id === original.id),
      original,
      ziel,
    )
  }
  const fertig = () => {
    if (gemeldet.current) return
    gemeldet.current = true
    onFertigRef.current()
  }
  const entwurfGleichState = eingefroren !== null && eingefroren === entwurfJetzt()
  const eigene = original != null && operationId !== 0 && operationAktuell(operationId)
  if (eigene && (phase === 'warteAufBestaetigung' || phase === 'beobachte')) {
    const stand = urteil(reise, erwartet)
    if (phase === 'warteAufBestaetigung' && !(stand === 'erwartet' && entwurfGleichState)) {
      if (stand !== 'original') setFehler(KONFLIKT)
      setPhaseState('beobachte')
    } else if (phase === 'beobachte' && !entwurfGleichState) {
      setPhaseState('bereit')
    } else if (phase === 'beobachte' && (stand === 'version' || stand === 'fremd') && fehler !== KONFLIKT) {
      setFehler(KONFLIKT)
    }
  }

  React.useEffect(() => {
    lebendig.current = true
    formular.current?.querySelector<HTMLElement>('input,select')?.focus()
    return () => { lebendig.current = false }
  }, [])
  React.useEffect(() => {
    if (fehler) formular.current?.querySelector<HTMLElement>('[role="alert"]')?.focus()
  }, [fehler])
  React.useEffect(() => {
    if (!eigene || !entwurfGleichState || !original || !erwartet) return
    if (phase !== 'warteAufBestaetigung' && phase !== 'beobachte') return
    const stand = sichtbaresZielUrteil(
      allePlanpunkte(reise).filter((punkt) => punkt.id === original.id),
      original,
      erwartet,
    )
    if (stand !== 'erwartet') return
    if (gemeldet.current) return
    gemeldet.current = true
    onFertigRef.current()
  }, [eigene, entwurfGleichState, phase, reise, erwartet, original])

  const inhaltErlaubt = original ? manuellBearbeitbar(original) : kind !== 'flight'
  const inhaltSpeicherbar = inhaltErlaubt || flugpreisNur
  const zeiten = kind === 'stay' ? ['Check-in', 'Check-out'] : kind === 'rental_car' ? ['Abholung', 'Rückgabe'] : kind === 'transfer' ? ['Abfahrt', 'Ankunft'] : ['Anfang', 'Ende']
  const values = flugpreisNur && original ? {
    kind: 'flight' as const,
    title: original.title,
    note: original.note,
    startsOn: original.startsOn,
    startsAt: original.startsAt,
    endsOn: original.endsOn,
    endsAt: original.endsAt,
    nutzerpreis,
    ...(preiszeitpunktAktivJetzt ? {
      priceAsOf: priceAsOf || null,
      ...(vorhandenerPreisstand.priceOrigin ? { priceOrigin: vorhandenerPreisstand.priceOrigin } : {}),
    } : {}),
  } : {
    kind,
    ...(preisAktiv && preis.ok && (original.userStayPrice || preis.preis) ? { userStayPrice: preis.preis } : {}),
    title,
    note: note || null,
    startsOn: inhaltErlaubt ? startsOn || null : null,
    startsAt: inhaltErlaubt ? startsAt || null : null,
    endsOn: inhaltErlaubt ? endsOn || null : null,
    endsAt: inhaltErlaubt ? endsAt || null : null,
    ...(inhaltErlaubt && (kind === 'transfer' || kind === 'rental_car') ? { reisedaten } : {}),
    ...(weiterePreisAktiv ? { nutzerpreis } : {}),
    ...(zeitzonenAktiv ? { departureTimeZone, arrivalTimeZone } : {}),
    ...(preiszeitpunktAktivJetzt ? {
      priceAsOf: priceAsOf || null,
      ...(vorhandenerPreisstand.priceOrigin ? { priceOrigin: vorhandenerPreisstand.priceOrigin } : {}),
    } : {}),
  }
  let preview: ReturnType<typeof aenderungsAuswirkung> = null
  if (original && (!preisAktiv || preis.ok)) {
    try {
      const change: PlanAenderung = inhaltSpeicherbar
        ? { art: 'inhalt', inhalt: manuellerInhaltSchema.parse(values), dayId: dayId || null }
        : { art: 'platzierung', dayId: dayId || null }
      preview = aenderungsAuswirkung(planSnapshot(reise), planSnapshot(punktAendern(reise, original, change, preisvertrag, autofahrtvertrag, zeitzonenvertrag, preiszeitpunktvertrag, weitereNutzerpreiseVertrag)))
    } catch { /* Invalid or stale draft has no authoritative preview. Save still reports the error. */ }
  }
  const speichern = async (event: React.FormEvent) => {
    event.preventDefault()
    if (schreibt.current) return
    if (preisAktiv && !preis.ok) {
      setPreisfehler(true)
      formular.current?.querySelector<HTMLInputElement>(`[data-preisfeld="${preis.feld}"]`)?.focus()
      return
    }
    const parsed = (inhaltSpeicherbar ? manuellerInhaltSchema : planpunktFormularSchema).safeParse(values)
    if (!parsed.success) {
      setFehler(parsed.error.issues[0]?.message ?? 'Bitte prüfe deine Angaben.')
      return
    }
    const naechsteOperation = operationBeginnen()
    operationRef.current = naechsteOperation
    setOperationId(naechsteOperation)
    const snapshot = entwurfJetzt()
    entwurfBeiSubmit.current = snapshot
    setEingefroren(snapshot)
    gemeldet.current = false
    schreibt.current = true
    setPhase('speichert')
    setFehler('')
    try {
      let error: string | null
      if (original) {
        if (!onBearbeiten) {
          setPhase('bereit')
          return
        }
        const change: PlanAenderung = inhaltSpeicherbar
          ? { art: 'inhalt', inhalt: manuellerInhaltSchema.parse(values), dayId: dayId || null }
          : { art: 'platzierung', dayId: dayId || null }
        let erwartet: TripItem
        try {
          const nachher = punktAendern(reiseRef.current, original, change, preisvertrag, autofahrtvertrag, zeitzonenvertrag, preiszeitpunktvertrag, weitereNutzerpreiseVertrag)
          const treffer = allePlanpunkte(nachher).filter((punkt) => punkt.id === original.id)
          if (treffer.length !== 1) throw new Error(KONFLIKT)
          erwartet = treffer[0]!
        } catch (ursache) {
          setFehler(ursache instanceof Error ? ursache.message : KONFLIKT)
          setPhase('bereit')
          return
        }
        erwartetRef.current = erwartet
        setErwartet(erwartet)
        error = await onBearbeiten(original, change)
      } else {
        if (!tagId) {
          setPhase('bereit')
          return
        }
        error = await onAnlegen(tagId, { ...parsed.data, clientRef })
      }
      if (!besitzt(naechsteOperation)) return
      if (!original) {
        if (error) setFehler(error)
        else fertig()
        setPhase('bereit')
        return
      }
      if (error) {
        const stand = urteil(reiseRef.current, erwartetRef.current)
        setFehler(stand === 'fremd' ? KONFLIKT : error)
        setPhase('bereit')
        return
      }
      const stand = urteil(reiseRef.current, erwartetRef.current)
      if (stand === 'erwartet' && entwurfGleich()) {
        fertig()
        setPhase('bereit')
        return
      }
      if (stand === 'original') {
        setPhase('warteAufBestaetigung')
        return
      }
      setFehler(KONFLIKT)
      setPhase('beobachte')
    } catch {
      if (besitzt(naechsteOperation)) {
        setFehler('Der Punkt konnte nicht gespeichert werden. Deine Eingabe bleibt erhalten.')
        setPhase('bereit')
      }
    } finally {
      if (phaseRef.current !== 'warteAufBestaetigung') schreibt.current = false
    }
  }
  return <form ref={formular} aria-label={item ? `Punkt bearbeiten: ${item.title}` : 'Punkt hinzufügen'} aria-busy={laeuft}
    onSubmit={speichern} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); if (!laeuft) onAbbrechen() } }}
    data-planpunkt-editor=""
    className="mt-4 grid min-w-0 grid-cols-1 gap-4 py-4 [overflow-wrap:anywhere] sm:rounded-2xl sm:border sm:border-line-200 sm:bg-surface-50 sm:p-4">
    <h4 className="text-lg font-semibold text-brand-800">{original ? 'Punkt bearbeiten' : 'Neuer Punkt'}</h4>
    {!original && <label className="grid min-w-0 gap-1 text-sm">Art<select disabled={laeuft} className={feld} value={kind} onChange={e => { setKind(e.target.value as TripItemKind); setReisedaten(reisedatenLesen()) }}>
      {TRIP_ITEM_KINDS.map(value => <option key={value} value={value}>{ART_BEZEICHNUNG[value]}</option>)}
    </select></label>}
    {(!original || inhaltErlaubt) && <>
      <label className="grid min-w-0 gap-1 text-sm">{kind === 'activity' || kind === 'note' ? 'Ort oder Aktivität' : 'Bezeichnung'}<input disabled={laeuft} className={feld} value={title} maxLength={GRENZEN.titel} required onFocus={textfeldSichtbarHalten} onChange={e => setTitle(e.target.value)} /></label>
      <label className="grid min-w-0 gap-1 text-sm">Notiz, optional<textarea disabled={laeuft} className={feld} value={note} maxLength={GRENZEN.notiz} rows={3} onFocus={textfeldSichtbarHalten} onChange={e => setNote(e.target.value)} /></label>
    </>}
    {inhaltErlaubt ? <>
      <p className="text-xs leading-5 text-ink-900">Ortszeiten laut deinem Plan. Leere Felder bleiben unbekannt. Ein vorbelegtes Datum wird erst beim Speichern übernommen; die Tageszuordnung ersetzt kein Datum.</p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Suchkalender start={startsOn} ende="" startLabel={kind === 'activity' || kind === 'note' ? 'Anfangsdatum, optional' : `${zeiten[0]}: Datum, optional`} endeLabel="" einzeln optional
          min="1900-01-01" max="9999-12-31" minTage={0} disabled={laeuft} kontext="Dein Planpunkt" setzen={wert => setStartsOn(wert)} />
        <label className="grid min-w-0 gap-1 text-sm">{kind === 'activity' || kind === 'note' ? 'Anfangszeit, optional' : `${zeiten[0]}: Uhrzeit, optional`}<input disabled={laeuft} className={feld} type="time" value={startsAt} onChange={e => setStartsAt(e.target.value)} /></label>
        <Suchkalender start={endsOn} ende="" startLabel={kind === 'activity' || kind === 'note' ? 'Enddatum, optional' : `${zeiten[1]}: Datum, optional`} endeLabel="" einzeln optional
          min="1900-01-01" max="9999-12-31" minTage={0} disabled={laeuft} kontext="Dein Planpunkt" setzen={wert => setEndsOn(wert)} />
        <label className="grid min-w-0 gap-1 text-sm">{kind === 'activity' || kind === 'note' ? 'Endzeit, optional' : `${zeiten[1]}: Uhrzeit, optional`}<input disabled={laeuft} className={feld} type="time" value={endsAt} onChange={e => setEndsAt(e.target.value)} /></label>
      </div>
      {preisAktiv && <UnterkunftPreisFelder betrag={betrag} waehrung={waehrung}
        aendern={(feld, wert) => feld === 'betrag' ? setBetrag(wert) : setWaehrung(wert)}
        fehlerZeigen={preisfehler} disabled={laeuft} />}
      {kind === 'transfer' && !zeitzonenAktiv && <p className="text-sm">Zeitzonen sind noch nicht hinterlegt. Eine Reisedauer ist deshalb nicht bestimmt.</p>}
      {zeitzonenAktiv && <EndpunktZeitzonenFelder departureTimeZone={departureTimeZone} arrivalTimeZone={arrivalTimeZone} disabled={laeuft}
        punkt={{ kind, startsOn: startsOn || null, startsAt: startsAt || null, endsOn: endsOn || null, endsAt: endsAt || null }}
        onChange={(next) => { setDepartureTimeZone(next.departureTimeZone); setArrivalTimeZone(next.arrivalTimeZone) }} />}
      {(kind === 'transfer' || kind === 'rental_car') && <ReisedatenFelder kind={kind} value={reisedaten} onChange={setReisedaten} disabled={laeuft} autofahrtvertrag={autofahrtvertrag} />}
      {weiterePreisAktiv && <NutzerpreisFelder betrag={nutzerpreis.priceAmount} waehrung={nutzerpreis.priceCurrency} disabled={laeuft} onChange={setNutzerpreis} />}
      {preiszeitpunktAktivJetzt && <PreiszeitpunktFelder priceAsOf={priceAsOf} disabled={laeuft} onChange={setPriceAsOf} />}
    </> : <>
      <p className="text-sm leading-6 text-ink-900">Flugroute, Unterkunftszeitraum und Mobilitätsangaben bearbeitest du in der jeweiligen Detailansicht. Die Tageszuordnung ändert diese Angaben nicht.</p>
      {flugpreisNur && <NutzerpreisFelder betrag={nutzerpreis.priceAmount} waehrung={nutzerpreis.priceCurrency} disabled={laeuft} onChange={setNutzerpreis} />}
      {flugpreisNur && preiszeitpunktAktivJetzt && <PreiszeitpunktFelder priceAsOf={priceAsOf} disabled={laeuft} onChange={setPriceAsOf} />}
    </>}
    {original && <label className="grid min-w-0 gap-1 text-sm">Zuordnung im Tagesplan<select disabled={laeuft} className={feld} value={dayId} onChange={e => setDayId(e.target.value)}>
      <option value="">Noch nicht eingeplant</option>{reise.days.map(day => <option key={day.id} value={day.id}>Tag {day.dayIndex}{day.dayDate ? ` · ${datumMitWochentag(day.dayDate) ?? 'Datum noch offen'}` : ''}</option>)}
    </select></label>}
    {preview && preview.changed.length > 0 && <p data-plan-preview className="text-xs leading-5 text-ink-900">
      Nach dem Speichern werden die Tagesinformationen neu ausgewertet. {preview.count} nachweislich verknüpfte Vorbereitungspunkte wären zu prüfen. Weitere Beziehungen sind nicht belegt. Es werden keine anderen Punkte verschoben.
    </p>}
    {laeuft && <p role="status" className="text-sm text-ink-900">Planpunkt wird gespeichert …</p>}
    {fehler && <p role="alert" tabIndex={-1} className="rounded text-sm text-danger-600 focus-visible:ring-4 focus-visible:ring-brand-600/15">{fehler}</p>}
    <div className="flex flex-wrap justify-end gap-2"><button type="button" className={knopf} disabled={laeuft} onClick={onAbbrechen}>Abbrechen</button>
      <button type="submit" disabled={laeuft} className={`${knopf} bg-brand-800 text-white`}>{laeuft ? 'Speichern …' : 'Speichern'}</button></div>
  </form>
}
