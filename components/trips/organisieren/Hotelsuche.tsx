'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'
import OrtSuche from '@/components/places/OrtSuche'
import { Wahlchip, Wahlreihe } from '@/components/ui/wahlchip'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import { ortBestaetigen } from '@/lib/places/aktionen'
import type { OrtAuswahl } from '@/lib/places/auswahl'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { STAY22_FILTER, STAY22_WAEHRUNGEN, stay22OrtAusEtappe, stay22Suche, type Stay22Fehlerfeld, type Stay22Filter, type Stay22Ort, type Stay22Suche } from '@/lib/providers/stay22/suche'
import {
  etappenAuswahlName,
  hotelBelegungHinweis,
  hotelBelegungPruefen,
  hotelBelegungSetzen,
  hotelBelegungText,
  hotelBelegungZurueck,
  HOTEL_ERWACHSENE_MAX,
  HOTEL_KINDER_MAX,
  HOTEL_ZIMMER_MAX,
  hotelSuchvorlage,
  type HotelBelegungsfelder,
} from '@/lib/trips/hotel-suchbelegung'
import { hotelPlanOrte, hotelPosition } from '@/lib/trips/hotel-suchkontext'
import { eintragVorgabe, suchbareLuecken, type OffenInReise } from '@/lib/trips/organisieren/offen'
import { datumVerschieben } from '@/lib/trips/suchkalender'
import type { Trip, TripStage } from '@/types/trips'
import Suchkalender from './auswahl/Suchkalender'
import SelbstEintragen from './SelbstEintragen'
import Stay22Ergebnisse from './Stay22Ergebnisse'
import Suchabschnitt from './Suchabschnitt'
import { DestinationChipBar } from '../TripControls'
import Suchleiste from './suchleiste/Suchleiste'
import Suchpopover, { Zaehler } from './suchleiste/Suchpopover'
import useHotelUmgebung from './useHotelUmgebung'

const ANDERER_ORT = 'anderer-ort'
const FELD = 'min-h-12 w-full min-w-0 rounded-control border border-input bg-card px-3 text-base text-foreground'
const TEXTKNOPF = 'inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground'

/** Gilt für die ganze Suche: Wer für Panama zwei Erwachsene wählt, reist auch zu zweit weiter. */
type Gruppe = HotelBelegungsfelder & { vorschlag: boolean; waehrung: string; filter: Stay22Filter }
type Aufenthalt = {
  anreise: string; abreise: string
  umgebung: string; ortstext: string; karteMitPlan: boolean
  andererOrt: OrtAuswahl | null; suchOrt: Stay22Ort | null
}

export default function Hotelsuche({ reise, offen, satz, startId, startOrt }: {
  reise: Trip
  offen: OffenInReise
  satz?: string | null
  /** Aufenthalt, mit dem jemand ankommt. Ohne Angabe beginnt die Suche bei den ersten offenen Nächten. */
  startId?: string
  startOrt?: string
}) {
  const luecken = suchbareLuecken(reise, offen)
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const schluesselFuer = (id: string) => luecken.find((luecke) => luecke.etappe.id === id)?.id ?? id
  const anfang = startId ? schluesselFuer(startId) : luecken[0]?.id ?? etappen[0]?.id ?? ANDERER_ORT
  const eingang = JSON.stringify([startId, startOrt])
  // `imFeld`: Der Aufenthalt wechselt das ganze Formular; wer dafür das Ortsfeld benutzt hat, behält dort den Fokus.
  const [auswahl, setAuswahl] = useState({ eingang, schluessel: anfang, imFeld: false })
  if (auswahl.eingang !== eingang) setAuswahl({ eingang, schluessel: anfang, imFeld: false })
  const schluessel = auswahl.eingang === eingang ? auswahl.schluessel : anfang
  const luecke = luecken.find((kandidat) => kandidat.id === schluessel)
  const stage = luecke?.etappe ?? etappen.find((etappe) => etappe.id === schluessel)
  const [entwuerfe, setEntwuerfe] = useState<Record<string, Aufenthalt>>({})
  const [gruppe, setGruppe] = useState<Gruppe>(() => ({
    // Änderbarer Suchvorschlag, keine Altersangabe für die gespeicherte Reise.
    ...(reise.travellers >= 1 && reise.travellers <= HOTEL_ERWACHSENE_MAX
      ? { erwachsene: reise.travellers, kinder: 0, zimmer: 1, vorschlag: true }
      : { ...hotelBelegungZurueck(), vorschlag: false }),
    waehrung: (STAY22_WAEHRUNGEN as readonly string[]).includes(reise.currency) ? reise.currency : 'CHF',
    filter: { ...STAY22_FILTER },
  }))
  const vorlage = { ...hotelSuchvorlage(reise, stage), ...(luecke && { anreise: luecke.anreise, abreise: luecke.abreise }) }
  const aufenthalt: Aufenthalt = entwuerfe[schluessel] ?? {
    anreise: vorlage.anreise, abreise: vorlage.abreise,
    umgebung: schluessel === anfang && startOrt ? startOrt : 'etappe', ortstext: '', karteMitPlan: true, andererOrt: null, suchOrt: null,
  }
  const [ergebnis, setErgebnis] = useState<{ schluessel: string; suche: Stay22Suche; ort: string; lauf: number } | null>(null)
  const gezeigt = ergebnis?.schluessel === schluessel ? ergebnis : null
  return <>
    <Suchabschnitt titel="Unterkunft suchen" satz={satz}>
      {luecken.filter(l => l.etappe.id === stage?.id).length > 1 ? (
        <Wahlreihe label="Offene Nächte" className="mb-3.5" umbrechen data-offene-naechte="">
          {luecken.filter(l => l.etappe.id === stage?.id).map((eintrag) => (
            <Wahlchip key={eintrag.id} gewaehlt={eintrag.id === schluessel} onClick={() => setAuswahl({ eingang, schluessel: eintrag.id, imFeld: false })}>{eintrag.text}</Wahlchip>
          ))}
        </Wahlreihe>
      ) : null}
      <HotelSuchformular key={schluessel + ':' + eingang} reise={reise} stage={stage} etappen={etappen} vorlage={vorlage}
        d={{ ...gruppe, ...aufenthalt }} gesucht={gezeigt !== null} ortFokussieren={auswahl.imFeld}
        waehlen={(id) => setAuswahl({ eingang, schluessel: schluesselFuer(id), imFeld: true })}
        merken={(wert) => setEntwuerfe((alt) => ({ ...alt, [schluessel]: { ...(alt[schluessel] ?? aufenthalt), ...wert } }))}
        gruppeMerken={(wert) => setGruppe((alt) => ({ ...alt, ...wert }))}
        onSuche={(suche, ort) => setErgebnis((alt) => ({ schluessel, suche, ort, lauf: (alt?.lauf ?? 0) + 1 }))} />
    </Suchabschnitt>
    <SelbstEintragen kategorie="unterkunft" vorgabe={eintragVorgabe(reise, 'unterkunft', { datum: aufenthalt.anreise, etappeId: stage?.id, bis: aufenthalt.abreise })} />
    {gezeigt ? <Stay22Ergebnisse key={gezeigt.lauf} suche={gezeigt.suche} ort={gezeigt.ort} schliessen={() => setErgebnis(null)} /> : null}
  </>
}

function HotelSuchformular({ reise, stage, etappen, vorlage, d, gesucht, ortFokussieren, waehlen, merken, gruppeMerken, onSuche }: {
  reise: Trip
  stage?: TripStage
  etappen: TripStage[]
  vorlage: ReturnType<typeof hotelSuchvorlage>
  d: Gruppe & Aufenthalt
  gesucht: boolean
  ortFokussieren: boolean
  waehlen: (id: string) => void
  merken: (wert: Partial<Aufenthalt>) => void
  gruppeMerken: (wert: Partial<Gruppe>) => void
  onSuche: (suche: Stay22Suche, ort: string) => void
}) {
  const id = useId()
  const stageId = stage?.id ?? ANDERER_ORT
  const [andererOrt, setAndererOrt] = useState(d.andererOrt)
  const [ortLaedt, setOrtLaedt] = useState(false)
  const [ortFehler, setOrtFehler] = useState('')
  const ortAnfrage = useRef(0)
  useEffect(() => () => { ortAnfrage.current += 1 }, [])
  const ortsfeld = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (ortFokussieren) ortsfeld.current?.focus({ preventScroll: true }) }, [ortFokussieren])
  const [gaesteOffen, setGaesteOffen] = useState(false)
  const [fehler, setFehler] = useState('')
  const [fehlerfeld, setFehlerfeld] = useState<Stay22Fehlerfeld | null>(null)
  const [geaendert, setGeaendert] = useState(false)
  const anker = hotelPlanOrte(reise, stage)
  const umgebung = useHotelUmgebung(anker.find(a => a.key === d.umgebung))
  const reset = () => { setFehler(''); setFehlerfeld(null) }
  const ortAendern = (wert: Partial<Aufenthalt>) => { reset(); setGeaendert(true); merken(wert) }
  const gruppeAendern = (wert: Partial<Gruppe>) => { reset(); setGeaendert(true); gruppeMerken(wert) }
  const belegung = useRef(d)
  useLayoutEffect(() => { belegung.current = d }, [d])
  const belegungAendern = (wert: Partial<HotelBelegungsfelder>) => {
    const next = hotelBelegungSetzen(belegung.current, wert)
    belegung.current = { ...belegung.current, ...next }
    gruppeAendern({ ...next, vorschlag: false })
  }
  const ortWaehlen = async (auswahl: OrtAuswahl | null) => {
    setAndererOrt(auswahl)
    ortAendern({ andererOrt: null, suchOrt: null })
    setOrtFehler('')
    const lauf = ++ortAnfrage.current
    setOrtLaedt(Boolean(auswahl))
    if (!auswahl) return
    try {
      const result = await ortBestaetigen(auswahl.id, 'ziel')
      if (lauf !== ortAnfrage.current) return
      if (!result.ok) { setOrtFehler(result.meldung); return }
      const ort = result.wert
      ortAendern({ andererOrt: auswahl, suchOrt: { name: ort.name, adresse: [ort.name, ort.region, ort.country].filter(Boolean).join(', '), latitude: ort.lat, longitude: ort.lon } })
    } catch {
      if (lauf === ortAnfrage.current) setOrtFehler('Der Ort konnte nicht bestätigt werden. Bitte wähle ihn erneut aus.')
    } finally {
      if (lauf === ortAnfrage.current) setOrtLaedt(false)
    }
  }
  const [mehrStart] = useState(() => d.umgebung !== 'etappe' || d.filter.sterne > 0 || d.filter.bewertung > 0)
  const ortName = (stage ? gespeicherteEtappeAnzeigen(stage) : '') || d.suchOrt?.name || 'dein Reiseziel'
  const umgebungName = d.umgebung === 'text' ? d.ortstext.trim() : anker.find(a => a.key === d.umgebung)?.name
  const mehrText = [
    d.umgebung === 'etappe' ? `Rund um ${ortName}` : d.umgebung === 'text' ? 'Eigene Adresse' : `Nahe ${umgebungName ?? 'einem Ort im Reiseplan'}`,
    d.filter.sterne > 0 ? (d.filter.sterne === 5 ? '5 Sterne' : `Ab ${d.filter.sterne} Sternen`) : null,
    d.filter.bewertung > 0 ? `Ab ${d.filter.bewertung}/10` : null,
    d.filter.preis === 'nightly' ? 'Preis pro Nacht' : 'Gesamtpreis',
    d.waehrung,
  ].filter(Boolean).join(' · ')
  const fokussieren = (feld: HTMLElement | null | undefined) => {
    const umschlag = feld?.closest('details')
    if (umschlag && !umschlag.open) umschlag.open = true
    feld?.focus()
  }
  const belegungHinweis = hotelBelegungHinweis(vorlage.reisende, d)
  const belegungAngefasst = d.erwachsene !== null || d.kinder !== null || d.zimmer !== null
  const eigenerZeitraum = Boolean(stage && vorlage.anreise && vorlage.abreise && (d.anreise !== vorlage.anreise || d.abreise !== vorlage.abreise))
  const terminHinweis = d.anreise && d.abreise ? null
    : d.anreise ? 'Bitte ergänze die Abreise.' : d.abreise ? 'Bitte ergänze die Anreise.' : 'Bitte ergänze An- und Abreise.'
  return (
    <form className="org-form stay22-search" onSubmit={e => {
      e.preventDefault()
      reset()
      if (d.umgebung === 'text' && !d.ortstext.trim()) {
        setFehler('Bitte gib eine Adresse oder einen Ort für die Suchumgebung ein.')
        setFehlerfeld('ort')
        fokussieren(e.currentTarget.querySelector<HTMLInputElement>('[name=umgebungstext]'))
        return
      }
      let ort = stage ? stay22OrtAusEtappe(stage) : d.suchOrt
      if (d.umgebung === 'text' && d.ortstext.trim() && ort) {
        ort = { name: d.ortstext.trim(), adresse: `${d.ortstext.trim()}, ${ort.adresse}` }
      } else if (d.umgebung !== 'etappe' && d.umgebung !== 'text') ort = umgebung.ort
      const kartenorte = d.karteMitPlan ? anker.filter(a => hotelPosition(a)).map(a => ({ name: a.kartenname, latitude: a.latitude!, longitude: a.longitude! })) : []
      const basis = stage && hotelPosition(stage)
      if (d.karteMitPlan && basis) kartenorte.unshift({ name: stage.placeId ? stage.name : 'Dein Reiseziel', latitude: basis.lat, longitude: basis.lon })
      if (d.karteMitPlan && umgebung.ort && hotelPosition(umgebung.ort)) kartenorte.push({ name: anker.find(a => a.key === d.umgebung)?.kartenname || umgebung.ort.name, latitude: umgebung.ort.latitude!, longitude: umgebung.ort.longitude! })
      const belegung = hotelBelegungPruefen(d)
      if (!belegung.ok) {
        setFehler(belegung.fehler)
        setFehlerfeld('gaeste')
        setGaesteOffen(true)
        e.currentTarget.querySelector<HTMLElement>('[name="gaeste"]')?.focus()
        return
      }
      const result = stay22Suche({
        ort, anreise: d.anreise, abreise: d.abreise, waehrung: d.waehrung, filter: d.filter,
        erwachsene: belegung.erwachsene, kinder: belegung.kinder, zimmer: belegung.zimmer,
        kartenorte, umgebung: d.umgebung !== 'etappe',
      })
      if ('fehler' in result) {
        setFehler(result.fehler)
        setFehlerfeld(result.feld)
        fokussieren(result.feld === 'ort' && !stage
          ? document.getElementById(`${id}-ort`)
          : e.currentTarget.querySelector<HTMLElement>(`[name="${result.feld}"]`))
        return
      }
      setGaesteOffen(false)
      setGeaendert(false)
      onSuche(result.suche, d.umgebung === 'etappe' ? ortName : umgebungName ?? result.suche.ort)
    }}>
      <Suchleiste zweizeilig anzahlOrte={1} orte={
        <div className="min-w-0">
          <DestinationChipBar label="Reiseziel" value={stageId} selectedRef={ortsfeld} onChange={waehlen}
            options={[...etappen.map(s => ({ id: s.id, label: etappenAuswahlName(reise, s) })),
              { id: ANDERER_ORT, label: 'Anderen Ort suchen' }]} />
          {!stage ? (
            <div className="relative z-[2] mt-4 max-w-xl text-meta text-muted-foreground">
              <label htmlFor={`${id}-ort`} className="mb-1.5 block text-sm font-semibold text-foreground">Stadt, Insel oder Region</label>
              <OrtSuche rolle="ziel" variante="field" value={andererOrt} inputId={`${id}-ort`} ungueltig={fehlerfeld === 'ort' || Boolean(ortFehler)} describedBy={fehlerfeld === 'ort' ? `${id}-fehler` : ortFehler ? `${id}-ortfehler` : undefined} placeholder="Wohin möchtest du?" inputClassName={FELD} onChange={ortWaehlen} />
              <p className="mt-1.5">Deine Reise bleibt dabei unverändert.</p>
              {ortLaedt ? <p role="status" className="mt-1.5">Reiseziel wird bestätigt …</p> : null}
              {ortFehler ? <p role="alert" id={`${id}-ortfehler`}>{ortFehler}</p> : null}
            </div>
          ) : null}
        </div>
      }>
        <Suchkalender start={d.anreise} ende={d.abreise} startLabel="Anreise" endeLabel="Abreise"
          startName="anreise" endeName="abreise" fehler={fehlerfeld} fehlerId={`${id}-fehler`}
          min={heutigesDatum()} max={datumVerschieben(heutigesDatum(), 730)} minTage={1} maxTage={90} naechte
          setzen={(anreise, abreise) => ortAendern({ anreise, abreise })} />
        <Suchpopover name="gaeste" label={d.vorschlag ? 'Gäste und Zimmer · Vorschlag' : 'Gäste und Zimmer'} titel="Gäste und Zimmer" wert={hotelBelegungText(d)}
          offen={gaesteOffen} setOffen={setGaesteOffen} ungueltig={fehlerfeld === 'gaeste'}
          beschrieben={[belegungHinweis ? `${id}-belegung` : '', fehlerfeld === 'gaeste' ? `${id}-fehler` : ''].filter(Boolean).join(' ') || undefined}>
          {d.vorschlag && <p className="text-meta text-muted-foreground">Suchvorschlag für die Personenzahl deiner Reise. Passe Gäste und Zimmer für diese Suche an.</p>}
          {/* Sind Zimmer zuerst gewählt, beginnt Plus bei deren Anzahl; sonst würde die Zimmerwahl gekürzt. */}
          <Zaehler label="Erwachsene" wert={d.erwachsene} min={d.erwachsene === null ? d.zimmer ?? 1 : 1} max={HOTEL_ERWACHSENE_MAX} setzen={erwachsene => belegungAendern({ erwachsene })} />
          <Zaehler label="Kinder" hinweis="Alter beim Anbieter angeben" wert={d.kinder} min={0} max={HOTEL_KINDER_MAX} setzen={kinder => belegungAendern({ kinder })} />
          <Zaehler label="Zimmer" hinweis="Mindestens 1 Erwachsener pro Zimmer" wert={d.zimmer} min={1}
            max={Math.min(d.erwachsene ?? HOTEL_ZIMMER_MAX, HOTEL_ZIMMER_MAX)} setzen={zimmer => belegungAendern({ zimmer })} />
          {belegungHinweis || belegungAngefasst ? (
            <p className="mt-2 flex flex-wrap items-center gap-x-3 text-meta text-muted-foreground">
              {belegungHinweis ? <span id={`${id}-belegung`}>{belegungHinweis}</span> : null}
              {belegungAngefasst ? <button type="button" className={TEXTKNOPF} onClick={() => { setGaesteOffen(false); gruppeAendern({ ...hotelBelegungZurueck(), vorschlag: false }) }}>Belegung zurücksetzen</button> : null}
            </p>
          ) : null}
        </Suchpopover>
        <button type="submit" className="org-go" disabled={ortLaedt || umgebung.laedt}><Search aria-hidden="true" /> {gesucht ? 'Aktualisieren' : 'Suchen'}</button>
      </Suchleiste>

      {terminHinweis ? <p className="mt-3 text-meta text-muted-foreground">{terminHinweis}</p> : null}
      {eigenerZeitraum ? (
        <p className="mt-4 flex flex-wrap items-center gap-x-3 text-body text-muted-foreground"><button type="button" className={TEXTKNOPF} onClick={() => ortAendern({ anreise: vorlage.anreise, abreise: vorlage.abreise })}>Reisedaten übernehmen</button></p>
      ) : null}
      <details className="stay22-mehr group mt-4 border-t border-border pt-2" open={mehrStart}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <strong className="block text-sm font-semibold text-foreground">Lage und Filter</strong>
            <small className="mt-0.5 block text-meta text-muted-foreground">{mehrText}</small>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
        </summary>
        <div role="group" aria-label="Suchfilter" className="org-filter grid min-w-0 gap-4 pb-2 pt-3">
          <div className="stay22-location-fields grid min-w-0 gap-4">
          <label>Suchumgebung<select className={FELD} value={d.umgebung} onChange={e => ortAendern({ umgebung: e.target.value })}>
            <option value="etappe">Rund um {ortName}</option>
            {anker.map(a => <option key={a.key} value={a.key}>In der Nähe von {a.name}</option>)}
            <option value="text">Adresse oder Sehenswürdigkeit</option>
          </select></label>
          {d.umgebung === 'text' ? <label>Adresse oder Ort in {ortName}<input className={FELD} name="umgebungstext" aria-invalid={fehlerfeld === 'ort'} aria-describedby={fehlerfeld === 'ort' ? `${id}-fehler` : undefined} value={d.ortstext} required maxLength={160} placeholder="z. B. Bahnhof oder Strand" onChange={e => ortAendern({ ortstext: e.target.value })} /></label> : null}
          </div>
          <label>Hotelsterne<select className={FELD} name="filter" value={d.filter.sterne} onChange={e => gruppeAendern({ filter: { ...d.filter, sterne: Number(e.target.value) } })}><option value="0">Alle Sterne</option>{[3, 4, 5].map(n => <option key={n} value={n}>{n === 5 ? '5 Sterne' : `Ab ${n} Sternen`}</option>)}</select></label>
          <label>Gästebewertung<select className={FELD} value={d.filter.bewertung} onChange={e => gruppeAendern({ filter: { ...d.filter, bewertung: Number(e.target.value) } })}><option value="0">Alle</option>{[7, 8, 9].map(n => <option key={n} value={n}>Ab {n}/10</option>)}</select></label>
          <label>Preisanzeige<select className={FELD} value={d.filter.preis} onChange={e => gruppeAendern({ filter: { ...d.filter, preis: e.target.value as Stay22Filter['preis'] } })}><option value="total">Gesamtpreis</option><option value="nightly">Pro Nacht</option></select></label>
          <label>Währung<select className={FELD} name="waehrung" value={d.waehrung} onChange={e => gruppeAendern({ waehrung: e.target.value })}>{STAY22_WAEHRUNGEN.map(w => <option key={w}>{w}</option>)}</select></label>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 text-body text-foreground">
          {stage && hotelPosition(stage) ? <label className="org-check"><input type="checkbox" checked={d.karteMitPlan} onChange={e => ortAendern({ karteMitPlan: e.target.checked })} /> Reiseorte auf der Karte zeigen</label> : null}
          {d.filter.sterne > 0 || d.filter.bewertung > 0 ? <button type="button" className={TEXTKNOPF} onClick={() => gruppeAendern({ filter: { ...d.filter, sterne: 0, bewertung: 0 } })}>Filter zurücksetzen</button> : null}
        </div>
        {umgebung.laedt ? <p role="status" className="mt-2 text-body text-muted-foreground">Reiseort wird bestätigt …</p> : umgebung.fehler ? <p role="alert">{umgebung.fehler}</p> : null}
      </details>
      {gesucht && geaendert ? <p role="status" className="mt-4 text-body text-foreground">Du hast die Suche geändert. Mit «Aktualisieren» lädst du passende Angebote.</p> : null}
      {fehler ? <p role="alert" id={`${id}-fehler`}>{fehler}</p> : null}
    </form>
  )
}
