import * as React from 'react'
import { ArrowLeft, ArrowRight, Bus, CircleCheck, CircleDashed, CircleHelp, MapPin, PencilLine, Plane, Route, Search, Ship, TrainFront } from 'lucide-react'

import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import { MOBILITY_MODE_BEZEICHNUNG } from '@/lib/mobility/domain'
import { routeFactsFuerPunkt } from '@/lib/route/ableitung'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { preisLesen } from '@/lib/trips/planpunkt-preis'
import { datumMitJahr, tagKurz } from '@/lib/trips/datum-anzeige'
import { lokalePlanzeit } from '@/lib/trips/trip-timeline-core-1'
import type { Trip, TripItem } from '@/types/trips'

import { abschnitteLesen, type Abschnitt, type Auftrag } from './modell'
import { entwurfPruefen, type Entwurf } from './uebergabe'

const status = {
  eingetragen: 'Eingetragen', offen: 'Noch offen', pruefen: 'Zu prüfen', gleich: 'Gleicher Ort',
}

function verkehr(punkt?: TripItem) {
  if (punkt?.kind === 'flight') return 'Flug'
  if (punkt?.kind === 'rental_car') return 'Mietwagen'
  return punkt?.mobilityMode ? MOBILITY_MODE_BEZEICHNUNG[punkt.mobilityMode] : null
}

function zeitangaben(punkt?: TripItem) {
  if (punkt?.kind !== 'flight' || !punkt.routeItinerary) return punkt
  const route = routeFactsFuerPunkt(punkt)
  if (route.quelle !== 'flight_itinerary') return undefined
  const start = route.segments[0]
  const ziel = route.segments.at(-1)
  return { startsOn: start?.departureDate, startsAt: start?.departureTime, endsOn: ziel?.arrivalDate, endsAt: ziel?.arrivalTime }
}

function angaben(zeile: Abschnitt, entwurf?: Entwurf) {
  const werte = entwurf?.werte
  const daten = werte?.reisedaten ?? zeile.original
  const zeit = werte ?? zeitangaben(zeile.original)
  const preis = daten && preisLesen(daten)
  const kosten = preis?.art === 'preis' ? betragLesbar(preis.rappen / 100, preis.waehrung) : null
  return {
    von: werte?.reisedaten.originName ?? zeile.von,
    nach: werte?.reisedaten.destinationName ?? zeile.nach,
    mittel: werte ? (daten?.mobilityMode && MOBILITY_MODE_BEZEICHNUNG[daten.mobilityMode]) : verkehr(zeile.original),
    ab: lokalePlanzeit(zeit?.startsAt), an: lokalePlanzeit(zeit?.endsAt),
    datum: tagKurz(zeit?.startsOn ?? zeile.auftrag?.datum),
    ankunft: zeit?.endsOn && zeit.endsOn !== zeit.startsOn ? datumMitJahr(zeit.endsOn) : null,
    kosten,
  }
}

function Karte({ zeile, entwurf, oeffnen, verwerfen }: {
  zeile: Abschnitt
  entwurf?: Entwurf
  verwerfen: () => void
  oeffnen: (ziel: Auftrag, knopf: HTMLButtonElement) => void
}) {
  const info = angaben(zeile, entwurf)
  const Symbol = info.mittel === 'Bahn' ? TrainFront : info.mittel === 'Bus' ? Bus : info.mittel === 'Flug' ? Plane
    : info.mittel === 'Fähre' ? Ship : zeile.stand === 'pruefen' ? CircleHelp : zeile.auftrag ? CircleDashed : MapPin
  const stand = entwurf ? 'Entwurf' : status[zeile.stand]
  const ziel = zeile.auftrag
  return <article className="rp-abschnitt" data-stand={entwurf ? 'entwurf' : zeile.stand}>
    <div className="rp-symbol"><Symbol aria-hidden="true" /></div>
    <div className="rp-inhalt">
      <div className="rp-kontext">{zeile.kontext}{info.datum && ` · ${info.datum}`}</div>
      <h3>{info.von} <ArrowRight aria-hidden="true" /><span className="sr-only">nach </span>{info.nach}</h3>
      {zeile.original && zeile.kontext !== zeile.original.title && <p>{zeile.original.title}</p>}
      {(info.mittel || info.ab || info.an || info.kosten || info.ankunft) && <ul className="rp-fakten">
        {info.mittel && <li>{info.mittel}</li>}
        {info.ab && <li>Abfahrt {info.ab}</li>}
        {(info.an || info.ankunft) && <li>Ankunft {info.ankunft} {info.an}</li>}
        {info.kosten && <li>{entwurf ? 'Eigene Kosten' : 'Preis im Plan'} {info.kosten}</li>}
      </ul>}
      {!entwurf && zeile.hinweis && <p>{zeile.hinweis}</p>}
      {entwurf && <p>Nur in dieser Vorschau. Dein Reiseplan bleibt unverändert.</p>}
    </div>
    <div className="rp-aktion">
      <span className="rp-stand">{zeile.stand === 'eingetragen' && <CircleCheck aria-hidden="true" />}{stand}</span>
      {entwurf && <button type="button" className="rp-zurueck" onClick={verwerfen}>Entwurf verwerfen</button>}
      {ziel && !entwurf && <button type="button" className="rp-planen" onClick={e => oeffnen(ziel, e.currentTarget)}>
        <PencilLine aria-hidden="true" />Planen<span className="sr-only"> für {zeile.kontext} · {info.von} nach {info.nach}</span>
      </button>}
    </div>
  </article>
}

function Ansicht({ reise }: { reise: Trip }) {
  const gruppen = React.useMemo(() => abschnitteLesen(reise), [reise])
  const [suche, setzen] = React.useState('')
  const [offen, nurOffene] = React.useState(false)
  const [auswahl, waehlen] = React.useState<Auftrag | null>(null)
  const [entwuerfe, merken] = React.useState(new Map<string, Entwurf>())
  const [meldung, melden] = React.useState('')
  const operation = React.useRef(0)
  const ausloeser = React.useRef<HTMLButtonElement | null>(null)
  const zurueck = React.useRef<HTMLHeadingElement | null>(null)
  const bereich = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    if (auswahl) {
      bereich.current?.scrollIntoView({ block: 'start' })
      bereich.current?.querySelector<HTMLElement>('[data-erstes-feld]')?.focus()
    } else if (ausloeser.current) {
      const knopf = ausloeser.current
      ausloeser.current = null
      if (knopf.isConnected) knopf.focus()
      else zurueck.current?.focus()
    }
  }, [auswahl])

  const filter = suche.trim().toLocaleLowerCase('de-CH')
  const sichtbar = gruppen.map(gruppe => ({
    ...gruppe,
    zeilen: gruppe.zeilen.filter(z => {
      const entwurf = entwuerfe.get(z.id)
      if (offen && (!z.auftrag || entwurf)) return false
      const { von, nach, mittel } = angaben(z, entwurf)
      return [gruppe.titel, z.kontext, z.original?.title, von, nach, mittel].join(' ').toLocaleLowerCase('de-CH').includes(filter)
    }),
  })).filter(g => g.zeilen.length || (!filter && !offen && g.hinweis))

  return <div data-rp03="">
    <div hidden={!!auswahl}>
      <div className="rp-kopf">
        <p><Route aria-hidden="true" />{reise.title}</p>
        <h1 tabIndex={-1} ref={zurueck}>Verbindungen</h1>
        <p>Plane deine Wege zwischen Aufenthalten und Aktivitäten.</p>
      </div>
      <div className="rp-suche">
        <label><Search aria-hidden="true" /><input type="search" aria-label="Im Reiseplan suchen" placeholder="Im Reiseplan suchen" value={suche} onChange={e => setzen(e.target.value)} /></label>
        <button type="button" aria-pressed={offen} onClick={() => nurOffene(!offen)}>Nur offene Wege</button>
      </div>
      <p role="status" className="rp-meldung">{meldung}</p>
      {!sichtbar.length && <p>{filter || offen ? 'Keine passenden Wege gefunden.' : 'Noch keine Wege im Reiseplan.'}</p>}
      {sichtbar.map(g => <section key={g.titel}>
        <h2>{g.titel}</h2>
        {g.hinweis && <p>{g.hinweis}</p>}
        {g.zeilen.map((z, index) => <Karte key={`${index}:${z.id}`} zeile={z} entwurf={entwuerfe.get(z.id)}
          verwerfen={() => {
            const rest = new Map(entwuerfe)
            rest.delete(z.id)
            merken(rest)
            melden('Entwurf verworfen.')
            zurueck.current?.focus()
          }}
          oeffnen={(ziel, knopf) => { ausloeser.current = knopf; melden(''); waehlen(ziel) }} />)}
      </section>)}
      <p className="rp-fuss">Alle Zeiten sind Ortszeiten. Die Fahrtdauer und die tatsächliche Route bleiben offen.</p>
    </div>
    {auswahl && <div className="rp-editor" ref={bereich}>
      <button type="button" className="rp-zurueck" onClick={() => waehlen(null)}><ArrowLeft aria-hidden="true" />Verbindungen</button>
      <h1>Verbindung planen</h1>
      <p>Eigene Kosten kannst du unter «Weitere Angaben» eintragen. «Speichern» erstellt hier nur einen Entwurf für die Vorschau.</p>
      <PlanpunktEditor reise={reise} tagId={auswahl.vorgabe.tagId} vorgabe={auswahl.vorgabe}
        initialKind={auswahl.vorgabe.kind} generation={reise.revision}
        operationBeginnen={() => ++operation.current} operationAktuell={id => id === operation.current}
        onAbbrechen={() => waehlen(null)} onFertig={() => waehlen(null)}
        onAnlegen={async (tagId, werte) => {
          const result = entwurfPruefen(reise, auswahl, tagId, werte)
          if (!result.entwurf) return result.fehler
          merken(new Map(entwuerfe).set(auswahl.abschnittId, result.entwurf))
          nurOffene(false)
          setzen('')
          melden(`Entwurf für ${werte.title} erstellt. Beim Neuladen wird er verworfen.`)
          return null
        }} />
    </div>}
  </div>
}

export default function Verbindungen({ reise }: { reise: Trip }) {
  return <Ansicht key={JSON.stringify([reise.id, reise.revision])} reise={reise} />
}
