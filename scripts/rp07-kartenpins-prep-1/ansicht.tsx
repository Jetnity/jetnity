// Interaktive Prüfansicht, nur im isolierten Browserdokument.
import { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUp, BedDouble, CalendarDays, MapPin, Moon, NotebookPen, Sun, Ticket } from 'lucide-react'
import { ausschnittMitte, laengengradBei } from '@/lib/maps/etappen-kartenauswahl'
import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { kartenpins, type Eintrag } from '@/lib/trips/rp07-kartenpins-prep-1/modell'
import { schluessel, type Beleg } from '@/lib/trips/rp07-kartenpins-prep-1/vertrag'
import { bestaetigung, parisBelege, parisReise } from './fixture'

const reise = parisReise()
const ausgang = parisBelege(reise)
const treffen = ausgang[2].bezug
const status = {
  bestaetigt: 'Bestätigt', fehlt: 'Position fehlt', veraltet: 'Erneut bestätigen', widerspruch: 'Angaben prüfen',
}
const herkunft = { etappe: 'Etappenort', katalog: 'Bestätigter Ort', einzelpunkt: 'Einzeln bestätigt' }
const info = {
  fehlt: 'Für diesen Eintrag fehlt eine bestätigte Position.',
  veraltet: 'Die Reise hat sich geändert. Bitte bestätige die Position erneut.',
  widerspruch: 'Die Angaben stimmen nicht überein. Bis zur Klärung bleibt die Markierung aus.',
}
const knopf = 'min-h-11 rounded-control border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted'
const karte = 'min-w-0 rounded-card border border-border bg-card shadow-card'
type Pin = Extract<Eintrag, { status: 'bestaetigt' }>
const key = (e: Eintrag) => schluessel(e.bezug)
const koordinaten = (p: Pin) => p.position.lat + '°, ' + p.position.lng + '°'

// Lokales Gradnetz, Norden oben. Keine Kacheln, erfundenen Strassen oder
// Ausweichpositionen. Exakt gleiche Positionen teilen sich eine Schaltfläche.
function Raster({ pins, aktiv, waehlen }: { pins: Pin[]; aktiv: string; waehlen: (id: string) => void }) {
  const feld = useRef<HTMLDivElement>(null)
  const [mass, messen] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const beobachter = new ResizeObserver(([eintrag]) => messen(eintrag.contentRect))
    beobachter.observe(feld.current!)
    return () => beobachter.disconnect()
  }, [])
  const punkte = pins.map(p => p.position)
  const mitte = ausschnittMitte(punkte)
  const breite = punkte.map(p => p.lat)
  const laenge = punkte.map(p => laengengradBei(p.lng, mitte))
  const nord = pins.length ? Math.max(...breite) : 0
  const sued = pins.length ? Math.min(...breite) : 0
  const ost = pins.length ? Math.max(...laenge) : 0
  const west = pins.length ? Math.min(...laenge) : 0
  const faktor = Math.cos((nord + sued) * Math.PI / 360)
  const skala = Math.max(0, Math.min((mass.width - 72) / Math.max(0.000001, (ost - west) * faktor),
    (mass.height - 100) / Math.max(0.000001, nord - sued)))
  const gruppen = new Map<string, Pin[]>()
  for (const pin of pins) {
    const id = koordinaten(pin)
    gruppen.set(id, [...(gruppen.get(id) ?? []), pin])
  }
  return <div className="relative min-h-72 overflow-hidden rounded-control bg-muted sm:min-h-80"
    role="group" aria-label="Positionen im Gradnetz" ref={feld}
    style={{ backgroundImage: 'linear-gradient(rgb(var(--foreground) / 0.07) 1px,transparent 1px),linear-gradient(90deg,rgb(var(--foreground) / 0.07) 1px,transparent 1px)', backgroundSize: '2rem 2rem' }}>
    {!pins.length ? <p className="p-8 text-center">Keine bestätigte Position in dieser Auswahl.</p> : <>
      <span className="absolute right-3 top-3 flex items-center text-xs font-semibold" aria-label="Norden"><ArrowUp size={16} />N</span>
      <span className="absolute bottom-3 left-4 text-xs font-medium">Gradnetz · ohne Kartendienst</span>
      {[...gruppen.entries()].map(([ort, gruppe]) => {
        const aktuell = gruppe.findIndex(p => key(p) === aktiv)
        const pin = gruppe[Math.max(0, aktuell)]
        const n = pins.indexOf(pin)
        const name = gruppe.map(p => p.titel).join(' und ')
        return <button key={ort} type="button" aria-pressed={aktuell !== -1} aria-label={'Position von ' + name}
          onClick={() => waehlen(key(gruppe[(aktuell + 1) % gruppe.length]))}
          className="absolute grid size-[44px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:z-20 focus-visible:outline-2"
          style={{ left: mass.width / 2 + (laenge[n] - (ost + west) / 2) * faktor * skala,
            top: mass.height / 2 - (breite[n] - (nord + sued) / 2) * skala }}>
          <span className={'grid size-[36px] place-items-center rounded-full border-2 border-card text-sm font-bold leading-none shadow-raised ' +
            (aktuell === -1 ? 'bg-primary text-primary-foreground' : 'bg-citrus-400 text-brand-900 ring-2 ring-foreground')}>
            {n + 1}
          </span>
          {gruppe.length > 1 && <span className="absolute -right-2 -top-1 rounded-full bg-card px-1 text-xs">×{gruppe.length}</span>}
        </button>
      })}
    </>}
  </div>
}

function Ansicht() {
  const [dunkel, thema] = useState(false)
  const [tag, filtern] = useState('alle')
  const [wahl, waehlen] = useState('')
  const [belege, setzen] = useState<Beleg[]>(ausgang)
  const [revision, wechseln] = useState(reise.revision)
  const [sichtbar, zeigen] = useState(true)
  const sicht = kartenpins({ ...reise, revision }, 'guest', belege)
  const zeilen = sicht.eintraege.filter(e => tag === 'alle' || (tag === 'ohne' ? !e.tage.length : e.tage.includes(tag)))
  const pins = zeilen.filter((e): e is Pin => e.status === 'bestaetigt')
  const aktiv = zeilen.find(e => key(e) === wahl) ?? zeilen[0]
  const folge = Math.max(...belege.map(b => b.folge)) + 1
  const aktuell = { ...treffen, revision }
  function pruefen(...neu: Beleg[]) {
    setzen([...belege, ...neu])
    filtern('alle')
    waehlen(schluessel(treffen))
  }
  function reset() {
    setzen(ausgang)
    wechseln(reise.revision)
    filtern('alle')
    waehlen('')
    zeigen(true)
  }
  const Thema = dunkel ? Sun : Moon
  return <div className={dunkel ? 'dark' : ''}>
    <main className="min-h-screen bg-background text-foreground [overflow-wrap:anywhere]">
      <div className="mx-auto max-w-6xl px-[12px] py-5 sm:px-6 sm:py-10">
        <header className="mb-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">Jetnity · Lokale Vorschau</p>
            <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card"
              aria-label={dunkel ? 'Hell anzeigen' : 'Dunkel anzeigen'} onClick={() => thema(!dunkel)}><Thema size={20} /></button>
          </div>
          <h1 className="text-display">{reise.title}</h1>
          <p className="mt-2 flex items-start gap-2 text-body text-muted-foreground"><CalendarDays aria-hidden size={19} className="mt-0.5 shrink-0" />8. und 9. Mai 2027 · Beispielreise</p>
        </header>
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <section className={karte + ' p-[12px] sm:p-5'} aria-labelledby="positionen">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="positionen" className="text-title">Positionen</h2>
                <p role="status" className="mt-1 text-sm text-muted-foreground">{pins.length} von {zeilen.length} bestätigt</p>
              </div>
              <button className={knopf} type="button" aria-expanded={sichtbar} onClick={() => zeigen(!sichtbar)}>
                {sichtbar ? 'Nur Liste' : 'Gradnetz zeigen'}
              </button>
            </div>
            {sichtbar && <Raster pins={pins} aktiv={aktiv ? key(aktiv) : ''} waehlen={waehlen} />}
            <div className="mt-4" aria-live="polite" data-detail="">
              {aktiv && <>
                <h3 className="text-subtitle">{aktiv.titel}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{aktiv.status === 'bestaetigt'
                  ? herkunft[aktiv.herkunft] + ' · ' + koordinaten(aktiv) : info[aktiv.status]}</p>
              </>}
            </div>
          </section>
          <section className={karte + ' p-[12px] sm:p-5'} aria-labelledby="liste">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="liste" className="text-title">Reiseorte</h2>
              <select aria-label="Reisetag" value={tag} onChange={e => { filtern(e.target.value); waehlen('') }}
                className="min-h-11 min-w-0 max-w-full rounded-control border border-border bg-card px-2">
                <option value="alle">Alle Tage</option>
                {reise.days.map(t => <option key={t.id} value={t.id}>Tag {t.dayIndex}</option>)}
                <option value="ohne">Ohne Tag</option>
              </select>
            </div>
            <ul className="space-y-1">
              {zeilen.map(e => {
                const art = e.bezug.art
                const Symbol = art === 'stay' ? BedDouble : art === 'activity' ? Ticket : art === 'note' ? NotebookPen : MapPin
                return <li key={key(e)}>
                  <button type="button" aria-pressed={aktiv === e} onClick={() => waehlen(key(e))}
                    className={'flex min-h-14 w-full items-center gap-3 rounded-control px-2 py-3 text-left sm:px-3 ' +
                      (aktiv === e ? 'bg-muted ring-1 ring-inset ring-primary' : 'hover:bg-muted')}>
                    <Symbol aria-hidden size={20} className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{e.titel}</span>
                      <span className="block text-sm text-muted-foreground">{art === 'stage' ? 'Etappe' : ART_BEZEICHNUNG[art]} · {status[e.status]}</span>
                    </span>
                    {e.status === 'bestaetigt' && <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{pins.indexOf(e) + 1}</span>}
                  </button>
                </li>
              })}
            </ul>
          </section>
        </div>
        <section aria-labelledby="probe" className="mt-6">
          <h2 id="probe" className="text-subtitle">Treffpunkt der Gruppe prüfen</h2>
          <p className="my-2 text-sm text-muted-foreground">Die Änderungen gelten nur in dieser Vorschau. Beim Neuladen beginnt das Beispiel von vorn.</p>
          <div className="flex flex-wrap gap-2">
            <button className={knopf} onClick={() => pruefen(bestaetigung(aktuell, 'louvre', folge))}>Zum Louvre verlegen</button>
            <button className={knopf} onClick={() => pruefen({ aktion: 'entfernt', format: 1, folge, bezug: aktuell })}>Position entfernen</button>
            <button className={knopf} onClick={() => pruefen(bestaetigung(aktuell, 'louvre', folge), bestaetigung(aktuell, 'orsay', folge))}>Widerspruch simulieren</button>
            <button className={knopf} onClick={() => { wechseln(revision + 1); filtern('alle'); waehlen(schluessel(treffen)) }}>Reise ändern</button>
            <button className={knopf} onClick={reset}>Zurücksetzen</button>
          </div>
        </section>
      </div>
    </main>
  </div>
}

createRoot(document.getElementById('root')!).render(<Ansicht />)
