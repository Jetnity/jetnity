'use client'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { ArrowUpRight, BusFront, ChevronRight, Plane, Search, Ship, TrainFront } from 'lucide-react'
import Merkherz from '@/components/saved-offers/Merkherz'
import { DestinationChipBar } from '../../TripControls'
import {
  ausEtappe,
  datumText,
  dauer,
  geld,
  gleich,
  heute,
  namen,
  partnerlink,
  tag,
  type Abschnitt,
  type Register,
  type Modus,
  type Ort,
} from '@/lib/providers/omio/katalog'
import { abschnittOrt, type ReiseAbschnitt } from '@/lib/providers/omio/reise'
import { eintragVorgabe } from '@/lib/trips/organisieren/offen'
import type { Trip } from '@/types/trips'
import Suchkalender from '../auswahl/Suchkalender'
import SelbstEintragen from '../SelbstEintragen'
import Suchabschnitt from '../Suchabschnitt'
import Suchleiste from '../suchleiste/Suchleiste'
import { personenText, ReisendePopover } from '../suchleiste/Suchpopover'
import Fahrplan from './Fahrplan'
import Ortswahl from './Ortswahl'
import Streckenkarte from './Streckenkarte'
import { datumSchweiz } from '@/lib/trips/datum-anzeige'
import { useStreckenwerte } from './Streckenwerte'

const icons = { train: TrainFront, bus: BusFront, flight: Plane, ferry: Ship }
const merkenKey = 'jetnity:verbindungen:v1:'
const none: Record<string, Modus> = {}
const PARTNERKNOPF = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-input bg-card px-5 py-2 text-center text-sm font-semibold text-foreground transition-colors hover:bg-muted'
function leseMerkliste(id: string): Record<string, Modus> {
  try {
    const saved = JSON.parse(localStorage.getItem(merkenKey + id) ?? '{}')
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : none
  } catch {
    return none
  }
}
export default function OmioVergleich({
  katalog,
  abschnitte,
  startIndex,
  abschnittFehlt = false,
  reise,
  satz,
  sofort = false,
  laedt = false,
}: {
  katalog: Register
  /** Strecke, mit der die Suche beginnt; −1, wenn die verlangte nicht mehr in der Reise steht. */
  startIndex: number
  abschnittFehlt?: boolean
  abschnitte: readonly (ReiseAbschnitt & { offen: boolean })[]
  reise: Trip
  satz?: string | null
  /** Ein ausdrücklich gewählter Reiseabschnitt zeigt seinen Vergleich ohne weiteren Klick. */
  sofort?: boolean
  /** Der Ortskatalog fehlt noch: Die Suchleiste steht schon, nimmt aber noch keine Eingaben an. */
  laedt?: boolean
}) {
  const uid = useId()
  const strecken = useMemo(
    () => abschnitte.map((s) => ({
      ...s,
      von: ausEtappe(katalog.places, s.von),
      nach: ausEtappe(katalog.places, s.nach),
      text: `${abschnittOrt(s.von)} → ${abschnittOrt(s.nach)}`,
    })),
    [abschnitte, katalog],
  )
  const reiseNamen = useMemo(
    () => new Map(abschnitte.flatMap((s) => [s.von, s.nach]).map((o) => [ausEtappe(katalog.places, o).id, abschnittOrt(o)] as const)),
    [abschnitte, katalog],
  )
  const ortName = useCallback((o: Ort) => reiseNamen.get(o.id) ?? o.name, [reiseNamen])
  const orte = useMemo(
    () => [...new Map([...katalog.places, ...strecken.flatMap((s) => [s.von, s.nach])].map((o) => [o.id, o] as const)).values()],
    [katalog, strecken],
  )
  const bevorzugt = useMemo(() => new Set(strecken.flatMap((s) => [s.von.id, s.nach.id])), [strecken])
  const start = strecken[startIndex]
  const anzahl = Math.max(1, Math.min(9, reise.travellers))
  const [personen, setPersonen] = useState(anzahl),
    [vergleichPersonen, setVergleichPersonen] = useState(anzahl),
    [reisendeOffen, setReisendeOffen] = useState(false)
  const [von, setVon] = useState<Ort | null>(start?.von ?? null),
    [nach, setNach] = useState<Ort | null>(start?.nach ?? null)
  const [datum, setDatum] = useState(start?.datum ?? ''),
    [treffer, setTreffer] = useState<Abschnitt | null>(sofort ? start ?? null : null)
  const [version, neu] = useState(0),
    [sort, setSort] = useState('auswahl'),
    [fehler, setFehler] = useState(''),
    [karte, setKarte] = useState(false)
  const [merkliste, setMerkliste] = useState(() => leseMerkliste(reise.id)),
    [meldung, setMeldung] = useState('')
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === merkenKey + reise.id) setMerkliste(leseMerkliste(reise.id))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [reise.id])
  const werte = useStreckenwerte(treffer, katalog.date)
  const ergebnisse = [...werte.options]
  if (sort === 'preis') ergebnisse.sort((a, b) => (a.preis ?? Infinity) - (b.preis ?? Infinity))
  if (sort === 'dauer') ergebnisse.sort((a, b) => (a.minuten ?? Infinity) - (b.minuten ?? Infinity))
  const preise = ergebnisse.flatMap((e) => (e.preis === null ? [] : [e.preis]))
  const mindestpreis = preise.length > 1 ? Math.min(...preise) : null
  const routekey = treffer ? treffer.von.id + '/' + treffer.nach.id + '/' + treffer.datum : ''
  function merken(mode: Modus) {
    const zuletzt = leseMerkliste(reise.id)
    const neu = { ...(zuletzt === none ? merkliste : zuletzt) }
    if (neu[routekey] === mode) {
      delete neu[routekey]
      setMeldung('Nicht mehr gemerkt.')
    } else {
      neu[routekey] = mode
      setMeldung(namen[mode] + ' für diese Strecke auf diesem Gerät gemerkt.')
    }
    try {
      localStorage.setItem(merkenKey + reise.id, JSON.stringify(neu))
    } catch {
      setMeldung('Nur für diese Sitzung gemerkt: Der Speicher dieses Geräts ist nicht verfügbar.')
    }
    setMerkliste(neu)
  }
  function bearbeiten() {
    setFehler('')
    setMeldung('')
  }
  function auswahl(s: Abschnitt) {
    setVergleichPersonen(personen)
    setVon(s.von)
    setNach(s.nach)
    setDatum(s.datum)
    setTreffer({ von: s.von, nach: s.nach, datum: s.datum })
    neu((i) => i + 1)
    setFehler('')
    setMeldung('Verbindungen aktualisiert.')
  }
  const link = treffer ? partnerlink(katalog.publisher, treffer.von, treffer.nach, treffer.datum) : null
  const geaendert = !!treffer && (!von || !nach || von.id !== treffer.von.id || nach.id !== treffer.nach.id || datum !== treffer.datum || personen !== vergleichPersonen)
  const passend = strecken.filter(s => s.von.id === von?.id && s.nach.id === nach?.id)
  const gewaehlt = passend.find(s => s.datum === datum)
  const ende = (o: Ort | null) => (o ? { name: o.name, anzeige: ortName(o), placeId: o.placeId ?? null } : undefined)
  return <>
    <Suchabschnitt titel="Verbindung suchen" satz={abschnittFehlt ? 'Diese Strecke gibt es in deiner Reise nicht mehr. Wähle Start und Ziel neu.' : satz}>
      {strecken.length > 0 ? (
        <div className="mb-3">
          <DestinationChipBar label="Strecken deiner Reise" value={gewaehlt?.kanteId ?? ''} disabled={laedt}
            options={strecken.map(s => {
              const mehrfach = strecken.some(teil => teil.kanteId !== s.kanteId && teil.text === s.text)
              const tag = mehrfach ? ' · ' + (datumSchweiz(s.datum) ?? 'Datum offen') : ''
              return { id: s.kanteId, label: s.text + tag + (s.offen ? '' : ' · geplant') }
            })}
            onChange={id => auswahl(strecken.find(s => s.kanteId === id)!)} />
        </div>
      ) : null}
      <form
        className="org-form ov-search"
        aria-label="Verbindungen vergleichen"
        onSubmit={(e) => {
          e.preventDefault()
          if (!von || !nach) {
            setFehler('Bitte wähle Start und Ziel aus den Ortsvorschlägen.')
            return
          }
          if (gleich(von, nach)) {
            setFehler('Start und Ziel müssen verschiedene Orte sein.')
            return
          }
          if (datum && (!tag(datum) || datum < heute())) {
            setFehler('Bitte wähle heute oder einen zukünftigen Reisetag.')
            return
          }
          auswahl({ von, nach, datum })
        }}
      >
        <fieldset disabled={laedt} className="contents">
          <legend className="sr-only">Suchangaben</legend>
          <Suchleiste
            anzahlOrte={2}
            tausch={{
              label: 'Start und Ziel tauschen',
              onClick: () => {
                setVon(nach)
                setNach(von)
                neu((i) => i + 1)
                bearbeiten()
              },
            }}
            orte={
              <>
                <Ortswahl key={'von' + version} titel="Von" orte={orte} anzeige={ortName} wert={von} bevorzugt={bevorzugt}
                  setzen={(o) => { bearbeiten(); setVon(o) }} />
                <Ortswahl key={'nach' + version} titel="Nach" orte={orte} anzeige={ortName} wert={nach} bevorzugt={bevorzugt}
                  setzen={(o) => { bearbeiten(); setNach(o) }} />
              </>
            }
          >
            <div className="ov-datum col-span-full min-w-0">
              <Suchkalender start={datum} ende="" startLabel="Reisedatum" endeLabel=""
                einzeln optional min={heute()} max="9999-12-31" minTage={0} kontext="Deine Verbindung"
                setzen={wert => { setDatum(wert); bearbeiten() }} />
              {gewaehlt?.ausTagesplan && gewaehlt.datum === datum ? <p className="mt-1 text-meta text-muted-foreground">Das Datum kommt aus deinem Reiseplan.</p> : null}
            </div>
            <ReisendePopover wert={personen} offen={reisendeOffen} setOffen={setReisendeOffen}
              setzen={(wert) => { setPersonen(wert); bearbeiten() }} />
            <button className="org-go" type="submit"><Search aria-hidden="true" /> Suchen</button>
          </Suchleiste>
        </fieldset>
        {laedt ? <p className="mt-4 text-body text-muted-foreground" role="status">Ortskatalog wird geladen …</p> : null}
        {fehler ? <p role="alert">{fehler}</p> : null}
      </form>
    </Suchabschnitt>
    <SelbstEintragen kategorie="verbindungen" vorgabe={eintragVorgabe(reise, 'verbindungen', { datum, von: ende(von), nach: ende(nach) })} />
    {treffer ? (
      <section aria-labelledby={uid + '-titel'} className="ov min-w-0">
        <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h3 id={uid + '-titel'} className="text-title text-foreground">{ortName(treffer.von)} → {ortName(treffer.nach)}</h3>
            <p className="mt-1 text-body text-muted-foreground">{datumText(treffer.datum)}</p>
            <p className="mt-1 text-body text-muted-foreground" data-vergleich-personen={vergleichPersonen}>Vergleich für {personenText(vergleichPersonen)}</p>
          </div>
          {ergebnisse.length > 1 ? (
            <label className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
              Sortieren
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="min-h-11 min-w-0 rounded-control border border-input bg-card px-3 text-base font-normal text-foreground">
                <option value="auswahl">Übersicht</option>
                <option value="preis">Niedrigster Preis</option>
                <option value="dauer">Kürzeste Dauer</option>
              </select>
            </label>
          ) : null}
        </div>
        {geaendert ? <p className="mt-3 text-body text-foreground" role="status">Du hast die Suche geändert. Mit «Suchen» lädst du passende Verbindungen.</p> : null}
        <div className="ov-list mt-4 overflow-hidden rounded-card border border-border bg-card">
          {werte.laedt ? <p className="p-4 text-body text-muted-foreground sm:px-6" role="status">Verbindungen werden geladen …</p> : null}
          {werte.fehler ? (
            <p className="p-4 text-body text-foreground sm:px-6" role="alert">
              Omio ist gerade nicht erreichbar.{' '}
              <button type="button" className="min-h-11 font-semibold underline decoration-border decoration-2 underline-offset-4" onClick={werte.wiederholen}>Erneut versuchen</button>
            </p>
          ) : null}
          {ergebnisse.length > 0 ? (
            <ul className="divide-y divide-border">
              {ergebnisse.map((row) => {
                const Symbol = icons[row.mode],
                  url = partnerlink(katalog.publisher, treffer.von, treffer.nach, treffer.datum, row.mode),
                  gemerkt = merkliste[routekey] === row.mode
                return (
                  <li key={row.mode}>
                  <article className="ov-card relative flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5 md:px-6">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-foreground"><Symbol className="h-5 w-5" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1 basis-40">
                      <h4 className="text-subtitle text-foreground">
                        {namen[row.mode]}<span className="font-normal text-muted-foreground"> · {row.preis === null ? 'Preis bei Omio' : `ab ${geld(row.preis)}`}</span>
                      </h4>
                      <p className="mt-0.5 text-body text-muted-foreground">
                        {row.minuten === null ? 'Dauer bei Omio' : `Schnellste Verbindung ${dauer(row.minuten)}`}
                        {row.preis !== null && row.preis === mindestpreis ? ' · niedrigster Richtwert' : ''}
                      </p>
                    </div>
                    <Merkherz
                      titel={`${namen[row.mode]} für diese Strecke`}
                      gemerkt={gemerkt}
                      disabled={geaendert}
                      hinweis={gemerkt ? 'Auf diesem Gerät gemerkt' : 'Auf diesem Gerät merken'}
                      onClick={() => merken(row.mode)}
                    />
                    {url && !geaendert ? (
                      <a className={`${PARTNERKNOPF} ov-offerlink col-span-full md:col-span-1`} href={url} rel="sponsored noopener noreferrer" target="_blank">
                        Bei Omio prüfen <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">: {namen[row.mode]}, neuer Tab</span>
                      </a>
                    ) : null}
                  </article>
                  </li>
                )
              })}
            </ul>
          ) : null}
          {!werte.laedt && !werte.fehler && !ergebnisse.length ? (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-4 p-4 sm:p-5 md:px-6">
              <p className="max-w-prose min-w-0 flex-1 basis-72 text-body text-foreground">Für diese Strecke hat Omio keine Richtwerte. Verbindungen für deinen Reisetag siehst du direkt dort.</p>
              {link && !geaendert ? (
                <a className={`${PARTNERKNOPF} ov-offerlink w-full sm:w-auto`} href={link} rel="sponsored noopener noreferrer" target="_blank">
                  Bei Omio suchen <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neuer Tab</span>
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
        {!link && !geaendert ? <p className="mt-3 text-body text-foreground">Wähle einen Reisetag und danach «Suchen», um die Abfahrten bei Omio zu sehen.</p> : null}
        {ergebnisse.length > 0 ? <p className="mt-3 text-meta text-muted-foreground">Richtwerte aus dem Omio-Katalog vom {datumText(werte.stand)}. Preis und Dauer können von verschiedenen Verbindungen stammen. Abfahrten, Plätze und den Preis für alle Reisenden zeigt Omio.</p> : null}
        <div className="mt-2 grid min-w-0 gap-1">
          <button type="button" aria-expanded={karte} aria-controls={uid + '-map'} onClick={() => setKarte(!karte)}
            className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-semibold text-foreground">
            {karte ? 'Karte ausblenden' : 'Karte anzeigen'}
            <ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none${karte ? ' rotate-90' : ''}`} aria-hidden="true" />
          </button>
          <div id={uid + '-map'}>
            {karte ? <Streckenkarte key={treffer.von.id + '/' + treffer.nach.id} von={treffer.von} nach={treffer.nach} anzeige={ortName} /> : null}
          </div>
          {!geaendert ? <Fahrplan key={routekey} von={treffer.von} nach={treffer.nach} /> : null}
        </div>
      </section>
    ) : null}
    <span className="sr-only" role="status">{meldung}</span>
  </>
}
