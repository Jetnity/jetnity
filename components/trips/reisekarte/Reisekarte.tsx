'use client'

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useFunktionszustimmung } from '@/lib/privacy/funktionszustimmung'
import { createPortal } from 'react-dom'
import { ortBestaetigen } from '@/lib/places/aktionen'
import { abreiseId, planstrecken } from '@/lib/maps/planstrecken'
import { PlanKartenKontext, type PlanPlatz } from './PlanKartenplatz'
import { BedDouble, Landmark, Map as MapIcon, MapPin, PlaneLanding, X } from 'lucide-react'
import { istPosition, reiseKarteninhalt, type Position, type Reiseort } from '@/lib/maps/reisekarte'
import type { Trip } from '@/types/trips'
import Kartenwege from './Kartenwege'

const KARTENFEHLER = {
  blockiert: 'Die Karte wurde blockiert. Du kannst ohne Karte weiterplanen.',
  laden: 'Google Maps ist gerade nicht verfügbar.',
  zeit: 'Die Karte konnte nicht geladen werden. Bitte versuche es erneut.',
}
const KARTEN_SANDBOX = 'allow-scripts allow-popups allow-popups-to-escape-sandbox'

function istKartenrahmen(element: HTMLIFrameElement, adresse: string) {
  return element.isConnected && element.getAttribute('src') === adresse
    && element.getAttribute('sandbox') === KARTEN_SANDBOX && !element.hasAttribute('srcdoc')
    && !element.hidden && element.style.display !== 'none' && element.style.visibility !== 'hidden'
}

type Suchziel = 'fluege' | 'unterkunft' | 'aktivitaeten'
type Suchnavigation = (kategorie: Suchziel, etappeId: string) => void
export const KartensucheKontext = createContext<Suchnavigation | undefined>(undefined)
type Aufruf = { reise: Trip; ort?: Reiseort; tag?: string; zurSuche?: Suchnavigation }
const KartenKontext = createContext<((aufruf: Aufruf) => void) | null>(null)
const symbole = { Abreise: PlaneLanding, Hotel: BedDouble, Besuch: Landmark, Flughafen: PlaneLanding, Etappe: MapPin }
const ART_ANZEIGE = { Abreise: 'Abreise', Etappe: 'Ziel', Hotel: 'Hotel', Besuch: 'Besuch', Flughafen: 'Flughafen' } as const

export function Kartenknopf({ reise, ort, tag, zurSuche, children }: Aufruf & { children?: ReactNode }) {
  const oeffnen = useContext(KartenKontext)
  const navigation = useContext(KartensucheKontext)
  if (!oeffnen) return null
  return <button type="button" className="rk-link" aria-label={ort ? ort.name + ' auf Karte ansehen' : undefined}
    onClick={() => oeffnen({ reise, ort, tag, zurSuche: zurSuche ?? navigation })}>
    <MapIcon size={17} aria-hidden />{children ?? 'Reisekarte öffnen'}
  </button>
}

export function FlughafenKartenknopf({ reise, iata }: { reise: Trip; iata?: string }) {
  const oeffnen = useContext(KartenKontext)
  const navigation = useContext(KartensucheKontext)
  const [meldung, setMeldung] = useState('')
  const lauf = useRef<AbortController | null>(null)
  useEffect(() => () => lauf.current?.abort(), [iata])
  if (!oeffnen || !iata) return null
  const anzeigen = async () => {
    lauf.current?.abort()
    const ctrl = new AbortController()
    lauf.current = ctrl
    setMeldung('')
    try {
      const res = await fetch('/api/search/airports?position=' + encodeURIComponent(iata), { signal: ctrl.signal })
      if (!res.ok) throw new Error()
      const ort = await res.json()
      if (!istPosition(ort.position) || typeof ort.name !== 'string') throw new Error()
      if (!ctrl.signal.aborted) oeffnen({ reise, zurSuche: navigation, ort: { id: 'airport-' + iata, name: ort.name + ' · ' + iata,
        art: 'Flughafen', position: ort.position, tage: [] } })
    } catch { if (!ctrl.signal.aborted) setMeldung('Für ' + iata + ' ist gerade kein Standort verfügbar.') }
  }
  return <div><button type="button" className="rk-link" onClick={anzeigen}><PlaneLanding size={17} aria-hidden />
    Flughafen {iata} auf Karte ansehen</button>{meldung && <p role="status">{meldung}</p>}</div>
}

export default function ReisekartenRahmen({ children, enabled, expiresAt }: { children: ReactNode; enabled: boolean; expiresAt: number | null }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [aufruf, setAufruf] = useState<Aufruf | null>(null)
  const [tag, setTag] = useState('')
  const [auswahl, setAuswahl] = useState('')
  const [bereit, setBereit] = useState(false)
  const hinweis = useId()
  const aktion = useRef<HTMLButtonElement>(null)
  const fokusAnfordern = useRef(false)
  // close() clears the native open flag before the queued close event.
  // Follow only this dialog, including Escape and reopen.
  const beobachteDialog = useCallback((notify: () => void) => {
    const node = dialog.current
    if (!node) return () => {}
    const observer = new MutationObserver(notify)
    observer.observe(node, { attributeFilter: ['open'] })
    return () => observer.disconnect()
  }, [])
  const offen = useSyncExternalStore(beobachteDialog, () => dialog.current?.open === true, () => false)
  const [fehler, setFehler] = useState<keyof typeof KARTENFEHLER | null>(null)
  const [abgelaufen, setAbgelaufen] = useState(false)
  const [positionen, setPositionen] = useState<Record<string, Position>>({})
  const [platz, setPlatz] = useState<PlanPlatz | null>(null)
  const [mitAnreise, setMitAnreise] = useState(false)
  const [abreise, setAbreise] = useState<{ id: string; position: Position | null } | null>(null)
  const parkplatz = useRef<HTMLDivElement>(null)
  const suchplatz = useRef<HTMLDivElement>(null)
  const [flaeche, setFlaeche] = useState<HTMLDivElement | null>(null)
  const parkplatzAnmelden = useCallback((node: HTMLDivElement | null) => {
    parkplatz.current = node
    if (node) setFlaeche(aktuell => aktuell ?? document.createElement('div'))
  }, [])
  const verschieben = useCallback((ziel: HTMLElement | null) => {
    if (!flaeche || !ziel || flaeche.parentElement === ziel) return
    // A state-preserving move keeps the loaded Google iframe and its map instance alive.
    if (flaeche.isConnected && ziel.isConnected && 'moveBefore' in ziel && typeof ziel.moveBefore === 'function') ziel.moveBefore(flaeche, null)
    else ziel.appendChild(flaeche)
  }, [flaeche])
  const anmeldung = useMemo(() => ({
    anzeigen: setPlatz,
    entfernen: (host: HTMLDivElement) => {
      if (flaeche?.parentElement === host) verschieben(parkplatz.current)
      setPlatz(p => p?.host === host ? null : p)
    },
  }), [flaeche, verschieben])
  const plan = offen ? null : platz
  useLayoutEffect(() => {
    verschieben(offen ? suchplatz.current : platz?.host ?? parkplatz.current)
  }, [platz, offen, verschieben])
  const reise = plan?.reise ?? aufruf?.reise
  const inhalt = useMemo(() => reise && reiseKarteninhalt(reise), [reise])
  const originId = plan?.reise.originPlaceId
  useEffect(() => {
    if (!mitAnreise || !originId) return
    let aktuell = true
    void ortBestaetigen(originId, 'abreise').then(res => {
      const p = res.ok ? { lat: res.wert.lat, lng: res.wert.lon } : null
      if (aktuell) setAbreise({ id: originId, position: istPosition(p) ? p : null })
    }).catch(() => { if (aktuell) setAbreise({ id: originId, position: null }) })
    return () => { aktuell = false }
  }, [originId, mitAnreise])
  const orte = useMemo(() => {
    const basis = [...(inhalt?.orte ?? [])]
    if (plan) {
      if (mitAnreise && plan.reise.origin && abreise?.id === originId && abreise?.position)
        basis.push({ id: abreiseId, name: plan.reise.origin, art: 'Abreise', position: abreise.position, tage: [] })
      return basis.filter(o => o.art === 'Etappe' || o.art === 'Abreise' || !plan.tag || o.tage.includes(plan.tag))
        .map(o => ({ ...o, position: o.position ?? positionen[o.id] ?? null }))
    }
    if (aufruf?.ort && !basis.some(o => o.id === aufruf.ort?.id)) basis.push(aufruf.ort)
    return basis.filter(o => !tag || o.tage.includes(tag)).map(o => ({ ...o, position: o.position ?? positionen[o.id] ?? null }))
  }, [aufruf, inhalt, tag, positionen, plan, mitAnreise, abreise, originId])
  const pins = useMemo(() => orte.flatMap((o,index) => o.position ? [{ index, label: o.name.slice(0,500), ...o.position,
    ...(o.id === abreiseId ? { symbol: 'A' } : {}) }] : []).slice(0,1000), [orte])
  const abschnitte = useMemo(() => plan ? planstrecken(orte, plan.route, plan.verbindung, plan.hinreise, plan.rueckreise) : [], [orte, plan])
  const aktiv = !!plan || offen
  const aktivierbar = Boolean(enabled && !abgelaufen && (pins.length || plan?.setzen))
  const bereich = aktiv && aktivierbar && reise ? JSON.stringify([reise.id, plan ? 'plan' : 'dialog']) : null
  const { signal, zustimmen, widerrufen } = useFunktionszustimmung(bereich)
  const status = abgelaufen ? 'Das Vorschaufenster ist beendet.' : fehler && KARTENFEHLER[fehler]
  const granted = !!signal && !signal.aborted && !status
  // Die Domainerkennung prüft das rohe src-Attribut. Erst nach der eigenen Kartenwahl auflösen.
  const kartenUrl = granted ? new URL('/embed/trip-map', window.location.origin).href : undefined
  if (!signal && fehler) setFehler(null)
  if (!granted && bereit) setBereit(false)
  useLayoutEffect(() => {
    if (fokusAnfordern.current) aktion.current?.focus({ preventScroll: true })
    fokusAnfordern.current = false
  }, [signal])
  const planKontext = JSON.stringify([plan?.reise.id, plan?.tag, plan?.etappe, plan?.verbindung])
  const [planOrt, setPlanOrt] = useState<{ kontext: string; id: string } | null>(null)
  const ortId = plan ? (planOrt?.kontext === planKontext ? planOrt.id : '') : auswahl
  const ortWaehlen = useCallback((id: string) => {
    if (plan) setPlanOrt({ kontext: planKontext, id })
    else setAuswahl(id)
  }, [plan, planKontext])
  const post = useCallback((type: string, fields: Record<string, unknown> = {}) => {
    const element = frame.current
    if (!signal || signal.aborted || !element || !kartenUrl || !istKartenrahmen(element, kartenUrl)) return
    element.contentWindow?.postMessage({ source: 'jetnity-trip-map-parent', type, ...fields }, '*')
  }, [signal, kartenUrl])
  const context = useCallback((a: Aufruf) => {
    setTag(a.ort ? '' : a.tag ?? '')
    setAuswahl(a.ort?.id ?? '')
    setAufruf(a)
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])
  const stop = useCallback((grund: keyof typeof KARTENFEHLER) => {
    setBereit(false)
    setFehler(bisher => bisher === 'blockiert' ? bisher : grund)
  }, [])
  useEffect(() => {
    if (expiresAt === null) return
    const timer = window.setTimeout(() => setAbgelaufen(true), Math.max(0, expiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [expiresAt])
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (!frame.current || !signal || signal.aborted || e.source !== frame.current.contentWindow || e.origin !== 'null' || e.data?.source !== 'jetnity-trip-map') return
      if (!kartenUrl || !istKartenrahmen(frame.current, kartenUrl)) return
      switch (e.data.type) {
        case 'frame-ready': setBereit(false); post('init', { stops: pins, setzen: plan?.setzen === true }); break
        case 'ready': setBereit(true); break
        case 'select': {
          const ort = Number.isInteger(e.data.index) ? orte[e.data.index] : undefined
          if (ort && plan?.setzen && ort.position) plan.onPosition(ort.position)
          else if (ort && plan && ort.art === 'Etappe' && ort.etappeId) plan.onAuswahl(ort.etappeId)
          else if (ort) ortWaehlen(ort.id)
          break
        }
        case 'abschnitt': {
          if (!plan || plan.setzen || !Number.isInteger(e.data.von) || !Number.isInteger(e.data.nach)) break
          const von = orte[e.data.von]?.etappeId
          const nach = orte[e.data.nach]?.etappeId
          const kante = plan.route.find(r => r.art === 'kante' && r.waehlbar && !r.mehrdeutig && r.vonId === von && r.nachId === nach)
          if (kante?.art === 'kante') plan.onEdge?.(kante.kanteId, kante.rueckTagId)
          break
        }
        case 'position': if (plan?.setzen && istPosition(e.data.position)) plan.onPosition(e.data.position); break
        case 'expired': setAbgelaufen(true); break
        case 'blocked': stop('blockiert'); break
        case 'error': stop('laden'); break
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [signal, kartenUrl, pins, orte, plan, post, stop, ortWaehlen])
  useEffect(() => {
    if (!bereit || !aktiv) return
    post('stops', { stops: pins })
    const auswahlId = ortId || (plan?.etappe && 'etappe-' + plan.etappe)
    const gewaehlterIndex = orte.findIndex(o => o.id === auswahlId)
    if (plan) {
      const abschnitt = abschnitte.find(s => s.aktiv)
      post('reiseplan', { abschnitte, fokus: abschnitt ? [abschnitt.von, abschnitt.nach] : gewaehlterIndex >= 0 && !mitAnreise ? [gewaehlterIndex] : [],
        setzen: plan.setzen })
    } else {
      post('reiseplan', { abschnitte: [], fokus: [], setzen: false })
      post('select', { index: gewaehlterIndex >= 0 ? gewaehlterIndex : null, focus: !!ortId })
    }
  }, [aktiv, bereit, pins, orte, plan, abschnitte, ortId, mitAnreise, post])
  useEffect(() => {
    if (!granted || bereit) return
    const timer = window.setTimeout(() => stop('zeit'), 30000)
    return () => window.clearTimeout(timer)
  }, [granted, bereit, stop])
  // A blocker may replace the frame before it can answer. Never reconstruct
  // its URL or treat a CMP category as a substitute for the map action.
  useLayoutEffect(() => {
    const element = frame.current
    const container = element?.parentElement
    if (!kartenUrl || !signal || !element || !container) return
    const pruefen = (mutationen: MutationRecord[] = []) => {
      if (signal.aborted) return
      // Eine zwischenzeitliche Umleitung bleibt auch nach Zurücksetzen im selben Task gesperrt.
      if (element.parentElement !== container || !istKartenrahmen(element, kartenUrl)
        || mutationen.some(m => m.attributeName === 'src' || m.attributeName === 'srcdoc'
          || Array.from(m.removedNodes).includes(element))) {
        stop('blockiert')
      }
    }
    const beobachter = new MutationObserver(pruefen)
    beobachter.observe(container, { childList: true })
    beobachter.observe(element, { attributeFilter: ['src', 'srcdoc', 'sandbox', 'hidden', 'style'] })
    pruefen()
    return () => beobachter.disconnect()
  }, [kartenUrl, signal, stop])
  const gewaehlt = orte.find(o => o.id === ortId)
  const etappe = gewaehlt?.etappeId ?? (reise?.stages.length === 1 ? reise.stages[0].id : undefined)
  const ziel = gewaehlt && gewaehlt.art !== 'Etappe' && gewaehlt.art !== 'Abreise'
    ? ({ Flughafen: 'fluege', Hotel: 'unterkunft', Besuch: 'aktivitaeten' } as const)[gewaehlt.art] : undefined
  const aktiveKante = abschnitte.find(s => s.aktiv)
  const ersteKante = aktiveKante ?? abschnitte.find(s => plan?.etappe && orte[s.von]?.etappeId === plan.etappe) ?? abschnitte.find(s => orte[s.von].art === 'Etappe' && orte[s.nach].art === 'Etappe')
  const von = ersteKante && orte[ersteKante.von]
  const nach = ersteKante && orte[ersteKante.nach]
  const titel = plan?.verbindung
    ? [plan.verbindung.vonId, plan.verbindung.nachId].map(id => plan.reise.stages.find(s => s.id === id)?.name ?? 'Ziel').join(' → ')
    : plan?.reise.stages.find(s => s.id === plan.etappe)?.name ?? 'Reisekarte'
  const ortsliste = <>
          <ol>{orte.map((o, i) => {
            if (plan && o.position && (o.art === 'Etappe' || o.art === 'Abreise')) return null
            const Icon = symbole[o.art]; return <li key={o.id}>
            <button type="button" aria-pressed={ortId === o.id} onClick={() => ortWaehlen(o.id)}>
              <span className="rk-number">{i + 1}</span><span><strong>{o.name}</strong><small><Icon size={14} aria-hidden />{ART_ANZEIGE[o.art]}{o.detail ? ' · ' + o.detail : ''}{!o.position && ' · Standort offen'}</small></span>
            </button></li> })}</ol>
          {gewaehlt && !gewaehlt.position && <form className="rk-coords" key={gewaehlt.id} onSubmit={e => {
            e.preventDefault(); const data = new FormData(e.currentTarget)
            const p = { lat: Number(data.get('lat')), lng: Number(data.get('lng')) }
            if (istPosition(p)) setPositionen(old => ({ ...old, [gewaehlt.id]: p }))
          }}><p>Standort für diese Ansicht ergänzen</p>
            <label>Breitengrad<input name="lat" required type="number" step="any" min="-90" max="90" /></label>
            <label>Längengrad<input name="lng" required type="number" step="any" min="-180" max="180" /></label>
            <button type="submit" className="rk-link">Standort anzeigen</button></form>}
        </>
  return <KartenKontext.Provider value={context}>
    <PlanKartenKontext.Provider value={enabled ? anmeldung : null}>{children}</PlanKartenKontext.Provider>
    <div hidden ref={parkplatzAnmelden} />
    <dialog ref={dialog} className="rk-dialog" aria-labelledby="rk-titel">
      <div className="rk-dialog-slot" ref={suchplatz} />
    </dialog>
    {flaeche && createPortal(<div className={plan ? 'rk-inline' : 'rk-layout'}>
        {!plan && <header className="rk-head"><div><p>{aufruf?.reise.title}</p><h2 id="rk-titel">Reisekarte</h2></div>
          <button type="button" className="rk-close" onClick={() => dialog.current?.close()} aria-label="Zurück zur vorherigen Ansicht"><X size={22} /></button></header>}
        {!plan && <aside className="rk-list"><label>Ansicht<select value={tag} onChange={e => { setTag(e.target.value); setAuswahl('') }}>
          <option value="">Ganze Reise</option>{inhalt?.tage.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
          <h3>Orte</h3>{!orte.length && <p>Für diese Ansicht sind noch keine Orte geplant.</p>}
          {ortsliste}
        </aside>}
        <div className="rk-main" key="karte">
          {plan && <header className="rk-plan-head"><div><h2>{titel}</h2><p>{plan.setzen ? 'Position für deinen Stopp auf der Karte wählen' : 'Geplanter Reiseverlauf · Luftlinien'}</p></div>
            <div className="rk-plan-tools">
              {originId && <button type="button" aria-pressed={mitAnreise} onClick={() => setMitAnreise(a => !a)}>Mit Anreise</button>}
              {bereit && <button type="button" onClick={() => post('fit')}>Zentrieren</button>}
            </div></header>}
          {plan && mitAnreise && originId && !(abreise?.id === originId && abreise.position) && <p role="status">{abreise?.id === originId ? 'Für den Abreiseort fehlt die Kartenposition.' : 'Abreiseort wird geladen …'}</p>}
          {signal && <button ref={aktion} type="button" className="rk-link rk-revoke" onClick={() => {
            fokusAnfordern.current = true
            widerrufen()
          }}>Kartenzustimmung widerrufen</button>}
          {/* Der Container wird samt einem eventuell fremd ersetzten Rahmen abgebaut. */}
          <div className="rk-canvas" key={granted ? 'karte' : 'hinweis'}>
          {granted && <iframe title="Interaktive Google-Reisekarte" ref={frame} src={kartenUrl} sandbox={KARTEN_SANDBOX} referrerPolicy="strict-origin" />}
          {!granted && <div className="rk-consent"><MapIcon aria-hidden size={32} />
            {plan && abschnitte.length > 0 && <ul className="rk-vorschau" aria-label="Geplante Abschnitte">
              {abschnitte.filter(s => !aktiveKante || s.aktiv).map((s,i) => <li key={i}>{orte[s.von].name} → {orte[s.nach].name}</li>)}
            </ul>}<h3>{pins.length || plan?.setzen ? 'Deine Orte auf einer Karte' : 'Die Orte deiner Reise'}</h3>
            {status ? <p role="status">{status}</p> : !aktivierbar
              ? <p>{!pins.length && !plan?.setzen ? (plan ? 'Für diese Reise fehlen noch Kartenpositionen.' : 'Wähle einen Ort und ergänze seinen Standort.') : 'Die interaktive Karte ist ausserhalb des Testfensters ausgeschaltet.'}</p>
              : bereich && <p id={hinweis}>Mit «Karte laden» stimmst du zu, dass Google Maps deine IP-Adresse, Browserdaten und den Kartenausschnitt erhält. Du kannst hier jederzeit widerrufen.</p>}
            {bereich && !signal && <button ref={aktion} aria-describedby={hinweis} className="rk-primary" type="button" onClick={() => {
              if (expiresAt !== null && expiresAt <= Date.now()) return
              if (!plan && !dialog.current?.open) return
              fokusAnfordern.current = true
              zustimmen()
            }}>Karte laden</button>}
            {bereich && !signal && <a href="https://policies.google.com/privacy?hl=de" target="_blank" rel="noopener noreferrer">Datenschutz bei Google</a>}
            {fehler && fehler !== 'blockiert' && signal && <button className="rk-primary" type="button" onClick={() => setFehler(null)}>Erneut laden</button>}
          </div>}
        </div>
        {granted && !bereit && <p role="status">Die Karte wird geladen …</p>}
        {plan?.verbindung && !aktiveKante && <p role="status" className="rk-streckenhinweis">Für diesen Abschnitt fehlen eindeutige Kartenpositionen.</p>}
        {(!plan || (von && nach && (!plan.verbindung || aktiveKante))) && <Kartenwege
          key={JSON.stringify([!!plan, tag, plan?.tag, von?.id, nach?.id, aufruf?.ort?.id])}
          orte={orte} fokus={plan ? undefined : aufruf?.ort?.id} vorgabe={plan && von && nach ? { von: von.id, nach: nach.id } : undefined}
          aktiv={granted && bereit && aktiv && aktivierbar} post={post} />}
        {plan && orte.some(o => !o.position || (o.art !== 'Etappe' && o.art !== 'Abreise')) && <details className="rk-list rk-plan-orte">
          <summary>Geplante Orte und Standorte</summary>{ortsliste}</details>}
        {plan?.onSuche && etappe && (ziel === 'unterkunft' || ziel === 'aktivitaeten') && <button className="rk-link" type="button"
          onClick={() => plan.onSuche?.(ziel, etappe)}>{ziel === 'unterkunft' ? 'Hotels vergleichen' : 'Aktivitäten entdecken'}</button>}
        {!plan && gewaehlt && etappe && ziel && aufruf?.zurSuche && <div className="rk-suche">
          <strong>{gewaehlt.name}</strong>
          <button type="button" className="rk-link" onClick={() => { dialog.current?.close(); aufruf.zurSuche?.(ziel, etappe) }}>
            {{ fluege: 'Flugvergleich öffnen', unterkunft: 'Hotels vergleichen', aktivitaeten: 'Aktivitäten entdecken' }[ziel]}
          </button></div>}
        </div>
      </div>, flaeche)}
  </KartenKontext.Provider>
}
