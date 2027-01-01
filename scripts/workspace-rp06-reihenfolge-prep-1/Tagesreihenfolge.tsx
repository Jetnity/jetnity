'use client'

import { ArrowDown, ArrowUp, Check, GripVertical, LockKeyhole, Undo2 } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { kanonisch } from '@/lib/reiseaenderung/direct/bestaetigung'
import { datumMitJahr } from '@/lib/trips/datum-anzeige'
import type { Trip } from '@/types/trips'
import { ordnungsauftrag, type Auftrag, type Reisezugriff } from '@/lib/trips/rp06-reihenfolge-integration-1/auftrag'
import { einordnen, tagesordnung, type Tagesordnung } from '@/lib/trips/rp06-reihenfolge-integration-1/modell'

type Props = {
  reise: Trip
  tagId: string
  zugriff: Reisezugriff
  onBestaetigt: (reise: Trip) => void
  onGebunden?: (gebunden: boolean) => void
}

type Griff = { zeiger: number; von: number; x: number; y: number; bewegt: boolean; lauf?: number }

export function Tagesreihenfolge(props: Props) {
  const { reise, tagId } = props
  const plan = useMemo(() => tagesordnung(reise, tagId), [reise, tagId])
  if (!plan) return <p role="alert">Die Einträge dieses Tages lassen sich gerade nicht eindeutig zuordnen.</p>
  return <Editor key={JSON.stringify([reise.id, tagId])} {...props} plan={plan} />
}

function Editor({ reise, tagId, zugriff, onBestaetigt, onGebunden, plan }: Props & { plan: Tagesordnung }) {
  const titel = useId()
  const hilfe = useId()
  const bereich = useRef<HTMLElement>(null)
  const griff = useRef<Griff | null>(null)
  const sperre = useRef(false)
  const [ziel, setZiel] = useState<number | null>(null)
  const [wahl, setWahl] = useState<number | null>(null)
  const [entwurf, setEntwurf] = useState<{ stand: string; ids: readonly string[] } | null>(null)
  const [meldung, setMeldung] = useState('')
  const [fehler, setFehler] = useState('')
  const [wartet, setWartet] = useState(false)
  const [offen, setOffen] = useState<Auftrag | null>(null)
  const [undo, setUndo] = useState<Auftrag | null>(null)
  const [konflikt, setKonflikt] = useState<string | null>(null)
  const stand = useMemo(() => kanonisch(reise), [reise])
  const [ansicht, setAnsicht] = useState(stand)
  const aktuell = useRef(stand)
  const [fokusziel, setFokusziel] = useState<{ index?: number } | null>(null)
  // Nach dem DOM-Umbau fokussieren, bevor ein weiterer Tastendruck eintreffen kann.
  useLayoutEffect(() => {
    if (!fokusziel) return
    const { index } = fokusziel
    const el = index === undefined ? null : bereich.current?.querySelector<HTMLButtonElement>(`[data-platz="${index}"] [data-griff]`)
    const zielElement = el ?? bereich.current
    zielElement?.focus()
  }, [fokusziel])

  useEffect(() => {
    onGebunden?.(wartet || (!!entwurf && !offen))
  }, [entwurf, wartet, offen, onGebunden])
  useEffect(() => {
    aktuell.current = stand
    griff.current = null
  }, [stand])
  useEffect(() => {
    if (!undo?.bis) return
    const timer = setTimeout(() => setUndo(null), Math.max(0, undo.bis - Date.now()))
    return () => clearTimeout(timer)
  }, [undo])

  if (ansicht !== stand) {
    setAnsicht(stand)
    setZiel(null)
    setWahl(null)
    setOffen(null)
    setFehler('')
    if (!undo?.passt(reise)) setUndo(null)
  }
  const veraltet = !!entwurf && stand !== entwurf.stand
  const blockiert = wartet || !!offen || veraltet || konflikt === stand
  const ids = !veraltet && entwurf ? entwurf.ids : plan.ids
  const zeilen = new Map(plan.reihen.map((reihe, index) => [reihe.punkt.id, { ...reihe, index }]))
  const frei = plan.reihen.some(r => !r.grund)
  const datum = datumMitJahr(plan.tag.dayDate)
  const ruecknahme = undo?.passt(reise) && !entwurf && !offen ? undo : null

  function fokus(index?: number) {
    setFokusziel({ index })
  }

  function abbrechen() {
    griff.current = null
    setZiel(null)
    setWahl(null)
    if (offen || sperre.current) return
    setEntwurf(null)
    setFehler('')
    setMeldung('Vorschau verworfen. Die Reihenfolge bleibt unverändert.')
    fokus()
  }

  function bewegen(von: number, nach: number) {
    if (blockiert || sperre.current) return
    const neu = einordnen(plan, ids, von, nach)
    if (neu === ids) return
    const anders = neu.some((id, i) => id !== plan.ids[i])
    setEntwurf(anders ? { stand, ids: neu } : null)
    setWahl(null)
    setFehler('')
    setMeldung(anders ? `${zeilen.get(ids[von]!)!.punkt.title} von Platz ${von + 1} auf Platz ${nach + 1}.` : 'Wieder in der bisherigen Reihenfolge.')
    fokus(nach)
  }

  function ziehziel(x: number, y: number) {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-platz]')
    if (!el || !bereich.current?.contains(el) || !griff.current) return null
    const index = Number(el.dataset.platz)
    const { von } = griff.current
    return index !== von && plan.reihen[von]?.plaetze.includes(index) ? index : null
  }

  function ziehen(g: Griff, x: number, y: number) {
    if (!bereich.current || griff.current !== g) return
    setZiel(ziehziel(x, y))
    // Bei langen Tagen am Fensterrand auch bislang unsichtbare Ziele erreichen.
    const { left, right, top, bottom } = bereich.current.getBoundingClientRect()
    if (x < left || x > right) return
    const dialog = bereich.current.closest('dialog')
    const rand = dialog?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight }
    const delta = y < rand.top + 48 && top < rand.top ? -9 : y > rand.bottom - 48 && bottom > rand.bottom ? 9 : 0
    if (!delta) return
    g.lauf = requestAnimationFrame(() => {
      if (griff.current !== g || !bereich.current) return
      const vorher = dialog?.scrollTop ?? window.scrollY
      const flaeche = dialog ?? window
      flaeche.scrollBy({ top: delta, behavior: 'instant' })
      if (vorher !== (dialog?.scrollTop ?? window.scrollY)) ziehen(g, x, y)
    })
  }

  function loslassen() {
    griff.current = null
    setZiel(null)
  }

  async function ausfuehren(auftrag: Auftrag | null) {
    if (sperre.current || !auftrag || !auftrag.passt(reise)) return
    sperre.current = true
    setWartet(true)
    setWahl(null)
    setFehler('')
    loslassen()
    try {
      const ergebnis = await auftrag.ausfuehren(zugriff)
      if (!bereich.current) return
      if (aktuell.current !== stand) {
        setOffen(null)
        setFehler('Der Reiseplan hat sich geändert. Bitte lade den aktuellen Stand.')
        return
      }
      setOffen(!ergebnis.ok && ergebnis.art === 'ungewiss' ? auftrag : null)
      if (!ergebnis.ok) {
        setFehler(ergebnis.meldung)
        if (ergebnis.art === 'konflikt') {
          setKonflikt(stand)
          setUndo(null)
        }
        return
      }
      setEntwurf(null)
      setUndo(ergebnis.ruecknahme ?? null)
      setMeldung(auftrag.bis === null ? 'Reihenfolge gespeichert.' : 'Bisherige Reihenfolge wiederhergestellt.')
      onBestaetigt(ergebnis.reise)
    } finally {
      sperre.current = false
      setWartet(false)
      fokus()
    }
  }

  return (
    <section data-rp-folge="" aria-labelledby={titel} ref={bereich} tabIndex={-1}
      onKeyDown={event => {
        if (event.key !== 'Escape') return
        if (griff.current) loslassen()
        else if (wahl !== null) { setWahl(null); fokus(wahl) }
        else if (entwurf && !offen) abbrechen()
        else return
        event.preventDefault()
        event.stopPropagation()
      }}>
      <header>
        <p>Tag {plan.tag.dayIndex}{datum && ` · ${datum}`}</p>
        <h2 id={titel}>Reihenfolge ändern</h2>
        <p id={hilfe}>{frei ? 'Ziehe am Griff, tippe darauf oder nutze die Pfeile. Verschiebe Einträge ohne Uhrzeit oder mit gleicher Startzeit untereinander. Buchungen bleiben unverändert.'
          : ids.length ? 'Für diesen Tag gibt es keine Plätze zum Tauschen.' : 'Dieser Tag hat noch keine Einträge.'}</p>
      </header>
      <ol>
        {ids.map((id, index) => {
          const { punkt, zeit, grund, plaetze, index: vorher } = zeilen.get(id)!
          const n = plaetze.indexOf(index)
          const ziele = { ArrowUp: plaetze[n - 1], ArrowDown: plaetze[n + 1], Home: plaetze[0], End: plaetze.at(-1) }
          const name = `${punkt.title}, Platz ${index + 1}`
          return (
            <li key={id} data-platz={index} data-ziel={ziel === index || undefined} data-neu={index !== vorher || undefined}>
              <span data-nummer="">{index + 1}</span>
              <div>
                <strong>{punkt.title}</strong>
                <p>{zeit ?? 'Ohne Uhrzeit'}{grund && <> · <LockKeyhole size={13} aria-hidden="true" /> {grund}</>}
                  {index !== vorher && <b> · Bisher Platz {vorher + 1}</b>}</p>
              </div>
              {!grund && (
                <div data-gruppe="">
                  <button type="button" data-griff="" aria-label={`${name} – Platz wählen`} aria-expanded={wahl === index}
                    aria-describedby={hilfe} aria-keyshortcuts="ArrowUp ArrowDown Home End" disabled={blockiert}
                    onPointerDown={event => {
                      if (!event.isPrimary || event.button !== 0 || griff.current) return
                      event.currentTarget.setPointerCapture(event.pointerId)
                      griff.current = { zeiger: event.pointerId, von: index, x: event.clientX, y: event.clientY, bewegt: false }
                    }}
                    onPointerMove={event => {
                      const g = griff.current
                      if (!g || event.pointerId !== g.zeiger) return
                      if (!g.bewegt && Math.hypot(g.x - event.clientX, g.y - event.clientY) < 6) return
                      g.bewegt = true
                      if (g.lauf !== undefined) cancelAnimationFrame(g.lauf)
                      ziehen(g, event.clientX, event.clientY)
                    }}
                    onPointerUp={event => {
                      const g = griff.current
                      if (!g || g.zeiger !== event.pointerId) return
                      const nach = ziehziel(event.clientX, event.clientY)
                      loslassen()
                      if (!g.bewegt) setWahl(wahl === index ? null : index)
                      else if (nach !== null) bewegen(g.von, nach)
                      else setMeldung('Kein freier Zielplatz. Die Reihenfolge bleibt unverändert.')
                    }}
                    onPointerCancel={loslassen} onLostPointerCapture={loslassen}
                    onClick={event => {
                      if (event.detail) return
                      setWahl(wahl === index ? null : index)
                      if (wahl !== index) requestAnimationFrame(() => bereich.current?.querySelector('select')?.focus())
                    }}
                    onKeyDown={event => {
                      if (!Object.hasOwn(ziele, event.key) || griff.current) return
                      event.preventDefault()
                      const nach = ziele[event.key as keyof typeof ziele]
                      if (nach !== undefined) bewegen(index, nach)
                    }}>
                    <GripVertical size={19} aria-hidden="true" />
                  </button>
                  {([['nach oben', ArrowUp, ziele.ArrowUp], ['nach unten', ArrowDown, ziele.ArrowDown]] as const).map(([label, Icon, nach]) => (
                    <button type="button" key={label} aria-label={`${name} ${label}`} disabled={blockiert || nach === undefined}
                      onClick={() => { if (nach !== undefined) bewegen(index, nach) }}>
                      <Icon size={18} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
              {wahl === index && !blockiert && <select aria-label={`Zielplatz für ${punkt.title}`} value={index}
                onChange={event => bewegen(index, Number(event.target.value))}>
                {plaetze.map(i => <option key={i} value={i}>Platz {i + 1} · {zeilen.get(ids[i]!)!.punkt.title}</option>)}
              </select>}
            </li>
          )
        })}
      </ol>
      <div role="status" aria-atomic="true">
        {wartet ? 'Reisestand wird geprüft …' : !veraltet && !fehler && <>{entwurf && <b>Vorschau · </b>}{meldung}</>}
      </div>
      {(fehler || veraltet || konflikt === stand) && <p role="alert">{fehler || (veraltet
        ? 'Der Tag hat sich geändert. Verwirf die alte Vorschau.' : 'Bitte lade den aktuellen Reisestand.')}</p>}
      <footer>
        {offen ? <button type="button" disabled={wartet} onClick={() => ausfuehren(offen)}>Stand prüfen</button> : entwurf ? (
          <>
            <button type="button" disabled={wartet} onClick={abbrechen}>Abbrechen</button>
            <button type="button" data-primaer="" disabled={blockiert} onClick={() => ausfuehren(ordnungsauftrag(reise, tagId, ids))}>
              <Check size={18} aria-hidden="true" /> Übernehmen
            </button>
          </>
        ) : ruecknahme && <button type="button" disabled={wartet} onClick={event => {
          // Nach schnellem Readback trifft der zweite Klick auf „Übernehmen“ schon diesen Knopf.
          if (event.detail <= 1) void ausfuehren(ruecknahme)
        }}>
          <Undo2 size={17} aria-hidden="true" /> Rückgängig
        </button>}
      </footer>
    </section>
  )
}
