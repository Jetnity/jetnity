'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Columns2, List, Map, Maximize2, Minimize2, RotateCcw, X } from 'lucide-react'
import { Ladeflaeche } from '@/components/ui/ladeplatzhalter'
import { stay22Rahmen, type Stay22Phase } from '@/lib/providers/stay22/rahmen'
import { stay22Ansicht, type Stay22Ansicht, type Stay22Suche } from '@/lib/providers/stay22/suche'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { cn } from '@/lib/utils'
import { useSuchbereichAktiv } from './SuchbereichKontext'

const ansichten = [
  { wert: 'all', text: 'Karte & Liste', Icon: Columns2 },
  { wert: 'listview', text: 'Liste', Icon: List },
  { wert: 'map', text: 'Karte', Icon: Map },
] as const

const KNOPF = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted'
const SYMBOLKNOPF = 'grid h-11 w-11 shrink-0 place-items-center rounded-full text-foreground transition-colors hover:bg-muted'

/** `ort` ist der angezeigte Name («Panama-Stadt»); die Suche selbst benutzt weiter den Katalognamen. */
export default function Stay22Ergebnisse({ suche, ort, schliessen }: { suche: Stay22Suche; ort: string; schliessen: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const ergebnisse = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const groesseButton = useRef<HTMLButtonElement>(null)
  const scrollPosition = useRef<{ x: number; y: number } | null>(null)
  const [gross, setGross] = useState(false)
  const aktiv = useSuchbereichAktiv()
  if (!aktiv && gross) setGross(false)
  const [ansicht, setAnsicht] = useState<Stay22Ansicht>(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches ? 'listview' : 'all')
  const [phase, setPhase] = useState<Stay22Phase>('laedt')
  const [versuch, setVersuch] = useState(0)
  const url = stay22Ansicht(suche.url, ansicht)
  useEffect(() => {
    dialog.current?.show()
    heading.current?.focus({ preventScroll: true })
    ergebnisse.current?.scrollIntoView({ block: 'start' })
  }, [])
  useEffect(() => {
    if (host.current) return stay22Rahmen(host.current, url, setPhase)
  }, [url, versuch])
  useLayoutEffect(() => {
    if (!aktiv) {
      // Closing only the dialog preserves the connected supplier frame.
      dialog.current?.close()
      dialog.current?.show()
      scrollPosition.current = null
    }
  }, [aktiv])
  useLayoutEffect(() => {
    if (!gross) {
      const position = scrollPosition.current
      if (position) {
        // Restore after the inline layout returns, before painting the page.
        window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' })
        scrollPosition.current = null
      }
      return
    }
    const vorher = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = vorher }
  }, [gross])
  const vergroessern = (wert: boolean) => {
    const el = dialog.current
    if (!el) return
    if (wert) scrollPosition.current = { x: window.scrollX, y: window.scrollY }
    // The same frame stays mounted, including the supplier's current selection.
    el.close()
    if (wert) el.showModal()
    else el.show()
    setGross(wert)
    groesseButton.current?.focus({ preventScroll: true })
  }
  const blockiert = phase === 'datenschutz' || phase === 'fehler'
  return <section ref={ergebnisse} className="stay22-results min-w-0" aria-label="Unterkunftsangebote" data-stay22-phase={phase}>
    <div className="flex min-w-0 shrink-0 items-start justify-between gap-4">
      <div className="min-w-0">
        <h3 ref={heading} tabIndex={-1} className="text-title text-foreground outline-none">Unterkünfte in {ort}</h3>
        <p className="mt-1 text-body text-muted-foreground">{etappenZeitraumAnzeigen(suche.anreise, suche.abreise)} · {suche.naechte} {suche.naechte === 1 ? 'Nacht' : 'Nächte'} · {suche.erwachsene} {suche.erwachsene === 1 ? 'Erwachsener' : 'Erwachsene'}{suche.kinder > 0 ? ` · ${suche.kinder} ${suche.kinder === 1 ? 'Kind' : 'Kinder'}` : ''} · {suche.zimmer} Zimmer</p>
      </div>
      <button className={SYMBOLKNOPF} type="button" title="Ausblenden" onClick={schliessen}><X size={18} aria-hidden="true" /><span className="sr-only">Angebote ausblenden</span></button>
    </div>
    <dialog ref={dialog} role={gross ? 'dialog' : 'region'} aria-modal={gross || undefined} aria-label="Hotelkarte und Ergebnisliste" className={'stay22-panel' + (gross ? ' stay22-expanded' : '')} onCancel={e => { e.preventDefault(); vergroessern(false) }}>
      <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-1 border-b border-border p-2 sm:px-3">
        <div role="group" aria-label="Ergebnisansicht" className="flex min-w-0 flex-wrap items-center gap-1">{ansichten.map(({ wert, text, Icon }) => <button key={wert} type="button" className={cn(KNOPF, ansicht === wert && 'bg-muted ring-1 ring-inset ring-foreground')} aria-pressed={ansicht === wert} onClick={() => setAnsicht(wert)}><Icon size={16} aria-hidden="true" />{text}</button>)}</div>
        <div className="flex min-w-0 items-center gap-1 max-sm:w-full">
          <span className="min-w-0 px-2 text-meta text-muted-foreground max-sm:flex-1">{suche.filter.preis === 'total' ? 'Gesamtpreis' : 'Preis pro Nacht'} in {suche.waehrung}</span>
          <button type="button" className={SYMBOLKNOPF} title="Erneut laden" onClick={() => setVersuch(v => v + 1)}><RotateCcw size={17} aria-hidden="true" /><span className="sr-only">Erneut laden</span></button>
          <button ref={groesseButton} type="button" className={SYMBOLKNOPF} title={gross ? 'Verkleinern' : 'Vergrössern'} onClick={() => vergroessern(!gross)}>{gross ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}<span className="sr-only">{gross ? 'Verkleinern' : 'Vergrössern'}</span></button>
        </div>
      </div>
      <div role="status" className="shrink-0 text-body text-foreground [&>p]:px-4 [&>p]:py-3 sm:[&>p]:px-6">
        {phase === 'laedt' ? <p>Stay22 wird geöffnet …</p> : null}
        {phase === 'langsam' ? <p>Die Anzeige braucht länger. Du kannst sie erneut laden.</p> : null}
        {phase === 'fehler' ? <p>Die Hotelanzeige konnte nicht geöffnet werden. Bitte versuche es erneut.</p> : null}
        {phase === 'datenschutz' ? <p>Deine Datenschutzeinstellungen verhindern das Laden von Stay22.</p> : null}
      </div>
      <div hidden={blockiert} className="stay22-hostrahmen">
        {phase === 'laedt' ? <Ladeflaeche className="absolute inset-0 z-[1]" /> : null}
        <div ref={host} className="stay22-host" />
      </div>
    </dialog>
  </section>
}
