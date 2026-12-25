'use client'

import * as React from 'react'
import { ArrowRightLeft, BedDouble, Car, ChevronDown, Plane, StickyNote, Ticket } from 'lucide-react'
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
import { AUSWAHL, EINGABE, FELD, FELDPAAR, HAUPTKNOPF, NEBENKNOPF } from '@/components/trips/reiseplan/knoepfe'
import { reisedatenLesen, type ManuelleReisedaten } from '@/lib/trips/manuelle-reisedaten'
import { ortKurz } from '@/lib/trips/reisetitel'
import { tageNachAufenthalt, tagText } from '@/lib/trips/reiseplan'
import { GRENZEN, planpunktFormularSchema, type PlanpunktFormular } from '@/lib/trips/schema'
import { datumVerschieben, kalendertagUtc } from '@/lib/trips/tage'
import { KONFLIKT, allePlanpunkte, manuellBearbeitbar, manuellerInhaltSchema, punktAendern, type PlanAenderung } from '@/lib/trips/trip-plan-integrated/manual'
import { sichtbaresZielUrteil } from '@/lib/trips/trip-plan-editing-placement-recovery-1'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import { type Trip, type TripItem, type TripItemKind } from '@/types/trips'

const ARTEN = [
  { kind: 'activity', name: 'Aktivität', Symbol: Ticket },
  { kind: 'stay', name: 'Unterkunft', Symbol: BedDouble },
  { kind: 'flight', name: 'Flug', Symbol: Plane },
  { kind: 'transfer', name: 'Verbindung', Symbol: ArrowRightLeft },
  { kind: 'rental_car', name: 'Mietwagen', Symbol: Car },
  { kind: 'note', name: 'Notiz', Symbol: StickyNote },
] as const satisfies readonly { kind: TripItemKind; name: string; Symbol: React.ComponentType<{ className?: string }> }[]

const TITELFELD: Record<TripItemKind, { label: string; beispiel: string }> = {
  activity: { label: 'Titel', beispiel: 'z. B. Altstadt zu Fuss' },
  stay: { label: 'Name der Unterkunft', beispiel: 'z. B. Hotel Central' },
  flight: { label: 'Bezeichnung', beispiel: 'z. B. Hinflug nach Panama' },
  transfer: { label: 'Bezeichnung', beispiel: 'z. B. Nachtzug nach Hamburg' },
  rental_car: { label: 'Bezeichnung', beispiel: 'z. B. Mietwagen für die Küste' },
  note: { label: 'Titel', beispiel: 'z. B. Sonnencreme besorgen' },
}
const ZEITFELD: Record<TripItemKind, { beginn: string; beginnZeit: string; ende: string; endeZeit: string }> = {
  activity: { beginn: 'Datum', beginnZeit: 'Beginn', ende: 'Enddatum', endeZeit: 'Ende' },
  note: { beginn: 'Datum', beginnZeit: 'Beginn', ende: 'Enddatum', endeZeit: 'Ende' },
  stay: { beginn: 'Check-in', beginnZeit: 'Check-in-Zeit', ende: 'Check-out', endeZeit: 'Check-out-Zeit' },
  transfer: { beginn: 'Abfahrt', beginnZeit: 'Abfahrtszeit', ende: 'Ankunft', endeZeit: 'Ankunftszeit' },
  flight: { beginn: 'Abflug', beginnZeit: 'Abflugzeit', ende: 'Ankunft', endeZeit: 'Ankunftszeit' },
  rental_car: { beginn: 'Abholung', beginnZeit: 'Abholzeit', ende: 'Rückgabe', endeZeit: 'Rückgabezeit' },
}

function textfeldSichtbarHalten(event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
  const element = event.currentTarget
  // Safari can stop scrolling when the caret is visible but the field still extends below it.
  requestAnimationFrame(() => {
    if (document.activeElement !== element) return
    const box = element.getBoundingClientRect()
    const stil = getComputedStyle(element)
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
  weitere: unknown
}) {
  return JSON.stringify(werte)
}

/** «Panama-Stadt → Cartagena», solange die Person nichts Eigenes schreibt. */
function verbindungsTitel({ originName, destinationName }: ManuelleReisedaten): string {
  const enden = [originName, destinationName].map((ort) => ort ? ortKurz(ort, null) : null)
  return enden[0] && enden[1] ? enden.join(' → ').slice(0, GRENZEN.titel) : ''
}

/** Ein Vorschlag für den Check-out: das Ende des Aufenthalts, zu dem der Tag gehört. */
function checkoutVorschlag(reise: Trip, tagId: string, beginn: string): string {
  const etappe = reise.stages.find((stage) => stage.id === reise.days.find((tag) => tag.id === tagId)?.stageId)
  return etappe?.departureDate && beginn && etappe.departureDate > beginn ? etappe.departureDate : ''
}

/** Mounted per trip/item/day/editor generation. A late response cannot close another form. */
export default function PlanpunktEditor({
  reise,
  tagId,
  item,
  generation,
  initialKind = 'activity',
  vorgabe,
  preisvertrag,
  autofahrtvertrag,
  zeitzonenvertrag,
  preiszeitpunktvertrag,
  weitereNutzerpreiseVertrag,
  onAnlegen,
  onBearbeiten,
  onFertig,
  onAbbrechen,
  onBegonnen,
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
  /** Bekannte Angaben für einen neuen Eintrag, z. B. Start und Ziel einer offenen Strecke. Alles bleibt änderbar. */
  vorgabe?: Pick<EintragVorgabe, 'titel' | 'bis' | 'von' | 'nach'>
  onAnlegen: (tagId: string, values: PlanpunktFormular) => Promise<string | null>
  onBearbeiten?: (original: TripItem, change: PlanAenderung) => Promise<string | null>
  onFertig: () => void
  onAbbrechen: () => void
  /** Meldet, ob beim Verlassen Eingaben oder ein laufender Vorgang verloren gingen. */
  onBegonnen?: (begonnen: boolean) => void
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
  const [title, setTitle] = React.useState(item?.title ?? vorgabe?.titel ?? '')
  const [note, setNote] = React.useState(item?.note ?? '')
  // Nur Namen, keine Ortskennung: Eine neue Zuordnung entsteht erst mit einer Auswahl der Person.
  const [reisedaten, setReisedaten] = React.useState(() => ({
    ...reisedatenLesen(item),
    ...(!item && vorgabe?.von && vorgabe.nach ? { originName: vorgabe.von.name, destinationName: vorgabe.nach.name } : {}),
  }))
  const [nutzerpreis, setNutzerpreis] = React.useState(() => ({
    priceAmount: item?.kind === 'activity' ? item.priceAmount : null,
    priceCurrency: item?.kind === 'activity' ? item.priceCurrency : null,
  }))
  const weiterePreisAktiv = weitereNutzerpreiseAktiv(weitereNutzerpreiseVertrag) && (
    original ? nutzerpreisBearbeitbar(original) && original.kind === 'activity' : kind === 'activity'
  )
  const tagesdatum = (id: string) => reise.days.find(day => day.id === id)?.dayDate ?? ''
  // Only NEW forms visibly suggest the selected date. Existing null stays null.
  const [startsOn, setStartsOn] = React.useState(item ? item.startsOn ?? '' : tagesdatum(tagId))
  const [startsAt, setStartsAt] = React.useState(item?.startsAt ?? '')
  const [endsOn, setEndsOn] = React.useState(() => item ? item.endsOn ?? '' : vorgabe?.bis ?? (initialKind === 'stay' ? checkoutVorschlag(reise, tagId, tagesdatum(tagId)) : initialKind === 'transfer' ? tagesdatum(tagId) : ''))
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
  const entwurfJetzt = () => entwurfLesen({ title, note, startsOn, startsAt, endsOn, endsAt, dayId, reisedaten, betrag, waehrung, weitere: [nutzerpreis, departureTimeZone, arrivalTimeZone, priceAsOf] })
  const entwurf = entwurfJetzt()
  const [anfang, setAnfang] = React.useState(entwurf)
  const [artGewechselt, setArtGewechselt] = React.useState(false)
  // Eine andere Art allein ist noch kein Entwurf: Ihre Vorschläge sind der neue Ausgangspunkt.
  if (artGewechselt) {
    setArtGewechselt(false)
    setAnfang(entwurf)
  }
  const begonnen = entwurf !== anfang || phase !== 'bereit'
  React.useEffect(() => { onBegonnen?.(begonnen) }, [begonnen, onBegonnen])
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
    formular.current?.querySelector<HTMLElement>('[data-erstes-feld]')?.focus({ preventScroll: true })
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
  const zeiten = ZEITFELD[kind]
  const verkehr = kind === 'transfer' || kind === 'rental_car'
  const nachZeitpunkt = kind === 'stay' || verkehr
  const artWaehlen = (naechste: TripItemKind) => {
    const unveraendert = !begonnen
    const beginn = startsOn || tagesdatum(dayId)
    const wege = naechste === 'transfer' && vorgabe?.von && vorgabe.nach
    setKind(naechste)
    setReisedaten({ ...reisedatenLesen(), ...(wege ? { originName: vorgabe.von!.name, destinationName: vorgabe.nach!.name } : {}) })
    setEndsOn(naechste === 'stay' ? checkoutVorschlag(reise, dayId, beginn) : naechste === 'transfer' ? beginn : '')
    if (unveraendert) setArtGewechselt(true)
  }
  /** Tag und Datum gehören zusammen, solange die Person sie nicht selbst getrennt hat. */
  const tagWaehlen = (naechster: string) => {
    const bisher = kalendertagUtc(tagesdatum(dayId)), neu = kalendertagUtc(tagesdatum(naechster))
    if (startsOn && startsOn === tagesdatum(dayId) && bisher !== null && neu !== null) {
      setStartsOn(tagesdatum(naechster))
      setEndsOn(datumVerschieben(endsOn || null, (neu - bisher) / 86_400_000) ?? '')
    } else if (!original && !startsOn) setStartsOn(tagesdatum(naechster))
    setDayId(naechster)
  }
  const beginnWaehlen = (datum: string) => {
    const tage = reise.days.filter(day => day.dayDate === datum)
    if (datum && dayId && startsOn === tagesdatum(dayId) && tage.length === 1) setDayId(tage[0]!.id)
    if (datum && endsOn && endsOn < datum) setEndsOn(kind === 'stay' ? datumVerschieben(datum, 1) ?? '' : datum)
    setStartsOn(datum)
  }
  const reisedatenAendern = (neu: ManuelleReisedaten) => {
    if (kind === 'transfer' && (!title.trim() || title === verbindungsTitel(reisedaten))) setTitle(verbindungsTitel(neu))
    setReisedaten(neu)
  }
  const values = {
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
    // Omit empty asOf (fehlend) so unchanged prices keep evidence; never forward/forge origin.
    ...(preiszeitpunktAktivJetzt && priceAsOf ? { priceAsOf } : {}),
  }
  const speichern = async (event: React.FormEvent) => {
    event.preventDefault()
    if (schreibt.current) return
    if (preisAktiv && !preis.ok) {
      setPreisfehler(true)
      formular.current?.querySelector<HTMLInputElement>(`[data-preisfeld="${preis.feld}"]`)?.focus()
      return
    }
    const parsed = (inhaltErlaubt ? manuellerInhaltSchema : planpunktFormularSchema).safeParse(values)
    if (!parsed.success) {
      const problem = parsed.error.issues[0]
      setFehler(problem?.path[0] === 'title' ? `Bitte füll «${TITELFELD[kind].label}» aus.` : problem?.message ?? 'Bitte prüfe deine Angaben.')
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
        const change: PlanAenderung = inhaltErlaubt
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
        if (!dayId) {
          setPhase('bereit')
          return
        }
        error = await onAnlegen(dayId, { ...parsed.data, clientRef })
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
        setFehler('Der Eintrag konnte nicht gespeichert werden. Deine Eingabe bleibt erhalten.')
        setPhase('bereit')
      }
    } finally {
      if (phaseRef.current !== 'warteAufBestaetigung') schreibt.current = false
    }
  }
  const datumsfeld = (teil: 'beginn' | 'ende') => (
    <Suchkalender start={teil === 'beginn' ? startsOn : endsOn} ende="" startLabel={zeiten[teil]} endeLabel="" einzeln optional
      min="1900-01-01" max="9999-12-31" minTage={0} disabled={laeuft} kontext={title || 'Dein Eintrag'}
      setzen={teil === 'beginn' ? beginnWaehlen : wert => setEndsOn(wert)} />
  )
  const zeitfeld = (teil: 'beginn' | 'ende') => (
    <label className={FELD}>{teil === 'beginn' ? zeiten.beginnZeit : zeiten.endeZeit}
      <input disabled={laeuft} className={EINGABE} type="time" value={teil === 'beginn' ? startsAt : endsAt} onChange={e => (teil === 'beginn' ? setStartsAt : setEndsAt)(e.target.value)} />
    </label>
  )
  const tagfeld = (
    <label className={FELD}>Tag im Plan
      <select disabled={laeuft} className={AUSWAHL} value={dayId} onChange={e => tagWaehlen(e.target.value)}>
        {original ? <option value="">Noch ohne Tag</option> : null}
        {tageNachAufenthalt(reise).map(({ schluessel, name, tage }) => name
          ? <optgroup key={schluessel} label={name}>{tage.map(tag => <option key={tag.id} value={tag.id}>{tagText(tag)}</option>)}</optgroup>
          : tage.map(tag => <option key={tag.id} value={tag.id}>{tagText(tag)}</option>))}
      </select>
    </label>
  )
  const titelfeld = (
    <label className={FELD}>{TITELFELD[kind].label}
      <input disabled={laeuft} data-erstes-feld={verkehr ? undefined : ''} className={EINGABE} value={title} maxLength={GRENZEN.titel} required placeholder={TITELFELD[kind].beispiel} onFocus={textfeldSichtbarHalten} onChange={e => setTitle(e.target.value)} />
    </label>
  )
  const notizfeld = (
    <label className={FELD}>{kind === 'note' ? 'Text' : 'Notiz'}
      <textarea disabled={laeuft} className={`${EINGABE} py-2.5`} value={note} maxLength={GRENZEN.notiz} rows={3} onFocus={textfeldSichtbarHalten} onChange={e => setNote(e.target.value)} />
    </label>
  )
  return <form ref={formular} aria-label={original ? `Eintrag bearbeiten: ${original.title}` : 'Neuer Eintrag'} aria-busy={laeuft} noValidate
    onSubmit={speichern} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); if (!laeuft) onAbbrechen() } }}
    data-planpunkt-editor="" className="min-w-0 [overflow-wrap:anywhere]">
    <h2 className="text-title text-foreground">{original ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</h2>
    {!original && <fieldset disabled={laeuft} className="mt-5 min-w-0">
      <legend className="sr-only">Art des Eintrags</legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(max(5.5rem,calc((100%-1rem)/3)),1fr))] gap-2">
        {ARTEN.map(({ kind: art, name, Symbol }) => <label key={art} className="relative flex min-h-[4.25rem] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border border-input bg-card px-2 py-3 text-center text-sm font-semibold text-foreground hover:bg-muted has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring">
          <input type="radio" name={`${clientRef}-art`} value={art} checked={kind === art} onChange={() => artWaehlen(art)} className="sr-only" />
          <Symbol className="h-5 w-5" aria-hidden="true" />{name}
        </label>)}
      </div>
    </fieldset>}

    <div className="mt-5 grid min-w-0 gap-5 rounded-card border border-border bg-card p-4 sm:p-6">
      {verkehr && inhaltErlaubt ? <ReisedatenFelder teil="haupt" kind={kind} value={reisedaten} onChange={reisedatenAendern} disabled={laeuft} autofahrtvertrag={autofahrtvertrag} /> : null}
      {inhaltErlaubt || !original ? titelfeld : null}
      {nachZeitpunkt && inhaltErlaubt ? (
        kind === 'stay' ? <div className={FELDPAAR}>{datumsfeld('beginn')}{datumsfeld('ende')}</div> : <>
          <div className={FELDPAAR}>{datumsfeld('beginn')}{zeitfeld('beginn')}</div>
          <div className={FELDPAAR}>{datumsfeld('ende')}{zeitfeld('ende')}</div>
        </>
      ) : tagfeld}
      {!nachZeitpunkt && inhaltErlaubt ? <div className={FELDPAAR}>{zeitfeld('beginn')}{zeitfeld('ende')}</div> : null}
      {kind === 'note' ? notizfeld : null}
      {kind === 'flight' && !original ? <p className="rounded-control bg-muted px-4 py-3 text-body text-foreground">Flughäfen und Flugzeiten trägst du gleich im nächsten Schritt ein.</p> : null}
      {preisAktiv && <UnterkunftPreisFelder betrag={betrag} waehrung={waehrung}
        aendern={(feld, wert) => feld === 'betrag' ? setBetrag(wert) : setWaehrung(wert)}
        fehlerZeigen={preisfehler} disabled={laeuft} />}
      {kind === 'transfer' && !zeitzonenAktiv ? <p className="text-body text-muted-foreground">Zeitzonen sind noch nicht hinterlegt. Eine Reisedauer ist deshalb nicht bestimmt.</p> : null}
      {zeitzonenAktiv && <EndpunktZeitzonenFelder departureTimeZone={departureTimeZone} arrivalTimeZone={arrivalTimeZone} disabled={laeuft}
        punkt={{ kind, startsOn: startsOn || null, startsAt: startsAt || null, endsOn: endsOn || null, endsAt: endsAt || null }}
        onChange={(next) => { setDepartureTimeZone(next.departureTimeZone); setArrivalTimeZone(next.arrivalTimeZone) }} />}
      {weiterePreisAktiv && <NutzerpreisFelder betrag={nutzerpreis.priceAmount} waehrung={nutzerpreis.priceCurrency} disabled={laeuft} onChange={setNutzerpreis} />}
      {preiszeitpunktAktivJetzt && <PreiszeitpunktFelder priceAsOf={priceAsOf} disabled={laeuft} onChange={setPriceAsOf} />}

      {inhaltErlaubt || !original ? <details className="group min-w-0 border-t border-border pt-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          Weitere Angaben<ChevronDown className="h-4 w-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-3 grid min-w-0 gap-5">
          {kind === 'stay' ? <div className={FELDPAAR}>{zeitfeld('beginn')}{zeitfeld('ende')}</div> : null}
          {verkehr && inhaltErlaubt ? <ReisedatenFelder teil="weitere" kind={kind} value={reisedaten} onChange={reisedatenAendern} disabled={laeuft} waehrung={reise.currency} /> : null}
          {kind === 'note' ? null : notizfeld}
          {nachZeitpunkt ? tagfeld : inhaltErlaubt ? <div className={FELDPAAR}>{datumsfeld('beginn')}{datumsfeld('ende')}</div> : null}
        </div>
      </details> : null}
    </div>

    {fehler && <p role="alert" tabIndex={-1} className="mt-4 rounded-control border border-destructive px-4 py-3 text-body text-destructive">{fehler}</p>}
    <div className="mt-5 flex flex-wrap gap-2">
      <button type="submit" disabled={laeuft} className={HAUPTKNOPF}>{laeuft ? 'Wird gespeichert …' : 'Speichern'}</button>
      <button type="button" className={NEBENKNOPF} disabled={laeuft} onClick={onAbbrechen}>Abbrechen</button>
    </div>
    <p role="status" className="sr-only">{laeuft ? 'Eintrag wird gespeichert.' : ''}</p>
  </form>
}
