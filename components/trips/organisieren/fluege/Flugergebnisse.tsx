'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSuchbereichAktiv } from '../SuchbereichKontext'
import {
  Maximize2,
  Minimize2,
  RotateCcw,
} from 'lucide-react'
import {
  flugRahmen,
  type FlugRahmenPhase,
} from '@/lib/providers/travelpayouts/rahmen'
import { Ladeflaeche } from '@/components/ui/ladeplatzhalter'

const KNOPF = 'grid h-11 w-11 place-items-center rounded-full border border-input bg-card text-foreground transition-colors hover:bg-muted'

export interface FlugSuchauftrag {
  url: string
  hin: string
  rueck: string | null
  zeitraum: string
  gaeste: string
  kabine: string
}

export default function Flugergebnisse({ suche }: { suche: FlugSuchauftrag }) {
  const host = useRef<HTMLDivElement>(null)
  const bereich = useRef<HTMLDialogElement>(null)
  const groesseButton = useRef<HTMLButtonElement>(null)
  const scrollPosition = useRef<{ x: number; y: number } | null>(null)
  const [phase, setPhase] = useState<FlugRahmenPhase>('laedt')
  const [versuch, setVersuch] = useState(0)
  const [gross, setGross] = useState(false)
  const aktiv = useSuchbereichAktiv()
  if (!aktiv && gross) setGross(false)
  useEffect(() => {
    bereich.current?.show()
  }, [])
  useEffect(() => {
    if (host.current) return flugRahmen(host.current, suche.url, setPhase)
  }, [suche.url, versuch])
  useLayoutEffect(() => {
    if (!aktiv) {
      bereich.current?.close()
      bereich.current?.show()
      scrollPosition.current = null
    }
  }, [aktiv])
  useLayoutEffect(() => {
    if (!gross) {
      const position = scrollPosition.current
      if (position) {
        window.scrollTo({
          left: position.x,
          top: position.y,
          behavior: 'instant',
        })
        scrollPosition.current = null
      }
      return
    }
    const vorher = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = vorher
    }
  }, [gross])
  const vergroessern = (wert: boolean) => {
    const el = bereich.current
    if (!el) return
    if (wert) scrollPosition.current = { x: window.scrollX, y: window.scrollY }
    el.close()
    if (wert) el.showModal()
    else el.show()
    setGross(wert)
    groesseButton.current?.focus({ preventScroll: true })
  }
  return (
    <dialog
      className={'flug-results' + (gross ? ' flug-expanded' : '')}
      ref={bereich}
      role={gross ? 'dialog' : 'region'}
      aria-modal={gross || undefined}
      aria-label="Deine Flugangebote"
      onCancel={(e) => {
        e.preventDefault()
        vergroessern(false)
      }}
    >
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-4 border-b border-border p-4 sm:px-6 sm:py-5">
        <div className="min-w-0">
          <h3 className="text-title text-foreground">
            {suche.hin}{suche.rueck ? <span className="text-muted-foreground"> · </span> : null}{suche.rueck}
          </h3>
          <p className="mt-1 text-body text-muted-foreground">
            {suche.zeitraum} · {suche.gaeste} · {suche.kabine} · CHF
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={KNOPF} aria-label="Flugangebote erneut laden" title="Erneut laden" onClick={() => setVersuch((v) => v + 1)}>
            <RotateCcw size={19} aria-hidden="true" />
          </button>
          <button
            ref={groesseButton}
            type="button"
            className={KNOPF}
            aria-label={gross ? 'Vergrösserte Flugangebote schliessen' : 'Flugangebote vergrössern'}
            title={gross ? 'Verkleinern' : 'Vergrössern'}
            onClick={() => vergroessern(!gross)}
          >
            {gross ? <Minimize2 size={19} aria-hidden="true" /> : <Maximize2 size={19} aria-hidden="true" />}
          </button>
        </div>
      </header>
      {phase !== 'bereit' && (
        <div className="p-4 text-body text-foreground sm:px-6" role="status">
          {phase === 'laedt' && 'Flugsuche wird geöffnet …'}
          {phase === 'langsam' && 'Das Laden dauert länger. Du kannst die Suche erneut laden.'}
          {phase === 'fehler' && 'Die Flugsuche konnte nicht geöffnet werden. Bitte versuche es erneut.'}
          {phase === 'datenschutz' && 'Die Flugsuche ist durch deine Datenschutzeinstellungen deaktiviert. Passe sie an und lade die Suche erneut.'}
        </div>
      )}
      <div className="flug-frame-rahmen">
        {phase === 'laedt' ? <Ladeflaeche className="absolute inset-0 z-[1]" /> : null}
        <div ref={host} className="flug-frame-host" />
      </div>
    </dialog>
  )
}
