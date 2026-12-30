import { useRef, useState } from 'react'
import {
  ArrowLeftRight, ArrowRightLeft, BedDouble, Bus, CalendarDays, CarFront, Check, Heart,
  Moon, Plane, Search, Sun, Tickets, TrainFront, Trash2, Undo2, X,
} from 'lucide-react'
import { angaben, familien, filtern, kategorie, kategorien, waehrungshinweis, type Gemerkt } from './anzeige'

const symbole = {
  flight: Plane, stay: BedDouble, activity: Tickets, rental_car: CarFront, transfer: CarFront, verbindungen: TrainFront,
}
const art = { suche: 'Suche', konkretes_angebot: 'Angebot', verbindungshinweis: 'Hinweis' }
const maximum = 3

function Details({ merk, vergleich = false }: { merk: Gemerkt; vergleich?: boolean }) {
  const e = merk.eintrag
  const bereich = kategorie(e)
  const Symbol = e.familie === 'verbindungshinweis' && e.modus === 'bus' ? Bus : symbole[bereich]
  const { titel, wann, detail } = angaben(e)
  return <>
    <div className="typ">
      <span className={'symbol ' + bereich}><Symbol /></span>
      <span>{kategorien[bereich]}</span>
      <span className="art">{art[e.familie]}</span>
    </div>
    <h3>{titel}</h3>
    <p className="datum"><CalendarDays />{wann}</p>
    <p>{detail}</p>
    {vergleich && <p className="wahrheit">{merk.wahrheit.hinweis}</p>}
  </>
}

export function Merkliste({ start }: { start: readonly Gemerkt[] }) {
  const [dunkel, setDunkel] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  const [liste, setListe] = useState(start)
  const [auswahl, setAuswahl] = useState<string[]>([])
  const [zuletzt, setZuletzt] = useState<Gemerkt | null>(null)
  const [familie, setFamilie] = useState('')
  const [bereich, setBereich] = useState('')
  const [begriff, setBegriff] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const treffer = useRef<HTMLHeadingElement>(null)
  const eingabe = useRef<HTMLInputElement>(null)

  const sichtbar = filtern(liste, familie, bereich, begriff)
  const vergleich = liste.filter(m => auswahl.includes(m.identitaet))
  const gefiltert = Boolean(familie || bereich || begriff)
  function zuruecksetzen() {
    setFamilie('')
    setBereich('')
    setBegriff('')
    eingabe.current?.focus()
  }
  function entfernen(merk: Gemerkt) {
    setListe(alt => alt.filter(m => m.identitaet !== merk.identitaet))
    setAuswahl(alt => alt.filter(id => id !== merk.identitaet))
    setZuletzt(merk)
    treffer.current?.focus()
  }
  function wiederherstellen() {
    if (!zuletzt) return
    const behalten = new Set([...liste, zuletzt].map(m => m.identitaet))
    setListe(start.filter(m => behalten.has(m.identitaet)))
    setZuletzt(null)
    treffer.current?.focus()
  }
  function umschalten(id: string) {
    setAuswahl(alt => alt.includes(id)
      ? alt.filter(x => x !== id)
      : alt.length < maximum ? [...alt, id] : alt)
  }

  return <main data-thema={dunkel ? 'dunkel' : 'hell'}>
    <div className="rahmen">
      <header>
        <div className="marke"><Heart fill="currentColor" />Jetnity</div>
        <button type="button" className="thema" aria-pressed={dunkel} aria-label="Dunkelmodus" onClick={() => setDunkel(!dunkel)}>
          {dunkel ? <Sun /> : <Moon />}
        </button>
      </header>
      <div className="intro">
        <div>
          <p className="vorschau">Lokale Vorschau · Beispieldaten</p>
          <h1>Merkliste</h1>
        </div>
        <p>Nur in diesem Fenster. Preise und Verfügbarkeit sind ungeprüft. Nichts ist gebucht oder reserviert.</p>
      </div>

      <section aria-label="Einträge filtern" className="filter">
        <div className="arten" role="group" aria-label="Art">
          {Object.entries({ '': 'Alle', ...familien }).map(([key, text]) =>
            <button key={key} type="button" aria-pressed={familie === key} onClick={() => setFamilie(key)}>
              {text} <span>{liste.filter(m => !key || m.eintrag.familie === key).length}</span>
            </button>)}
        </div>
        <label className="feld"><Search /><input ref={eingabe} type="search" aria-label="Einträge durchsuchen"
          placeholder="Einträge durchsuchen" value={begriff} onChange={e => setBegriff(e.target.value)} /></label>
        <select aria-label="Kategorie" value={bereich} onChange={e => setBereich(e.target.value)}>
          <option value="">Alle Kategorien</option>
          {Object.entries(kategorien).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </section>

      <div className="zeile">
        <h2 tabIndex={-1} ref={treffer} aria-live="polite">{sichtbar.length} von {liste.length} angezeigt</h2>
        {gefiltert && <button type="button" className="link" onClick={zuruecksetzen}>Filter löschen</button>}
        <div className="aktionen">
          {auswahl.length > 0 && <button type="button" className="link" onClick={() => setAuswahl([])}>Auswahl leeren</button>}
          <button type="button" className="primaer" disabled={vergleich.length < 2} onClick={() => dialog.current?.showModal()}>
            <ArrowLeftRight />Vergleichen ({vergleich.length})
          </button>
        </div>
      </div>
      <div role="status" className="meldungen">
        {zuletzt && <div className="meldung">
          <span>{angaben(zuletzt.eintrag).titel} entfernt</span>
          <button type="button" className="link" onClick={wiederherstellen}><Undo2 />Rückgängig</button>
        </div>}
        {auswahl.length > 0 && <p>{auswahl.length} von {maximum} ausgewählt.
          {auswahl.length === 1 && ' Wähle mindestens einen weiteren Eintrag.'}
          {auswahl.some(id => !sichtbar.some(m => m.identitaet === id)) && ' Die Auswahl enthält ausgefilterte Einträge.'}
        </p>}
      </div>

      <div className="raster">
        {sichtbar.map(merk => {
          const { identitaet: id, eintrag } = merk
          const aktiv = auswahl.includes(id)
          const { titel, detail } = angaben(eintrag)
          const bezeichnung = titel + ' · ' + detail
          return <article key={id} className={aktiv ? 'aktiv' : undefined} aria-label={merk.beschriftung}>
            <Details merk={merk} />
            <div className="fuss">
              <button type="button" className="wahl" aria-pressed={aktiv}
                disabled={!aktiv && auswahl.length >= maximum}
                aria-label={(aktiv ? 'Ausgewählt · ' : 'Vergleichen · ') + bezeichnung}
                onClick={() => umschalten(id)}>
                {aktiv ? <Check /> : <ArrowRightLeft />}{aktiv ? 'Ausgewählt' : 'Vergleichen'}
              </button>
              <button type="button" className="loeschen" aria-label={'Entfernen · ' + bezeichnung}
                title="Entfernen" onClick={() => entfernen(merk)}><Trash2 /></button>
            </div>
          </article>
        })}
      </div>
      {sichtbar.length === 0 && <div className="leer">
        <h3>{liste.length ? 'Keine passenden Einträge' : 'Deine Merkliste ist leer'}</h3>
        {liste.length ? <p>Ändere die Suche oder lösche die Filter.</p> :
          <button type="button" className="link" onClick={() => {
            setListe(start)
            setZuletzt(null)
            zuruecksetzen()
          }}>Beispiele wiederherstellen</button>}
      </div>}

      <dialog ref={dialog} aria-labelledby="vergleich-titel">
        <div className="kopf">
          <h2 id="vergleich-titel">Vergleich</h2>
          <button type="button" aria-label="Vergleich schliessen" onClick={() => dialog.current?.close()}><X /></button>
        </div>
        <p>{waehrungshinweis(vergleich)}</p>
        <div className="raster">
          {vergleich.map(merk => <article key={merk.identitaet}><Details merk={merk} vergleich /></article>)}
        </div>
      </dialog>
    </div>
  </main>
}
