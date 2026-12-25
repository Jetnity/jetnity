'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Share2, Trash2 } from 'lucide-react'

import { reiseZusammenfassung } from '@/lib/trips/zusammenfassung'
import type { Trip } from '@/types/trips'

const EINTRAG = 'flex min-h-11 w-full min-w-0 items-center gap-3 rounded-control px-3 py-2 text-left text-sm font-semibold text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-50'

/** Inhalt von «Reiseoptionen»: teilen und löschen. Löschen fragt an Ort und Stelle nach. */
export default function ReiseoptionenMenue({ reise, loeschen }: {
  reise: Trip
  loeschen: { label: string; frage: string; folge: string; laeuft?: boolean; ausfuehren: () => void }
}) {
  const [fragen, setFragen] = useState(false)
  const [geteilt, setGeteilt] = useState<'kopiert' | 'fehler' | null>(null)
  const ausloeser = useRef<HTMLButtonElement>(null)
  const behalten = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (fragen) behalten.current?.focus() }, [fragen])

  const teilen = async () => {
    const { titel, text } = reiseZusammenfassung(reise)
    setGeteilt(null)
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: titel, text })
        return
      }
      await navigator.clipboard.writeText(text)
      setGeteilt('kopiert')
    } catch (fehler) {
      // Die Person hat das Teilen-Fenster selbst geschlossen.
      if (fehler instanceof DOMException && fehler.name === 'AbortError') return
      setGeteilt('fehler')
    }
  }

  if (fragen) {
    return (
      <div role="group" aria-label={loeschen.frage} className="grid gap-3 p-2" onKeyDown={(ereignis) => {
        if (ereignis.key !== 'Escape') return
        ereignis.stopPropagation()
        setFragen(false)
        requestAnimationFrame(() => ausloeser.current?.focus())
      }}>
        <div>
          <p className="text-body font-semibold text-foreground [overflow-wrap:anywhere]">{loeschen.frage}</p>
          <p className="mt-1 text-meta text-muted-foreground">{loeschen.folge}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={loeschen.laeuft} onClick={loeschen.ausfuehren} className="inline-flex min-h-11 items-center rounded-full bg-destructive px-4 text-sm font-semibold text-destructive-foreground disabled:opacity-50">
            {loeschen.laeuft ? 'Wird gelöscht …' : 'Endgültig löschen'}
          </button>
          <button ref={behalten} type="button" disabled={loeschen.laeuft} onClick={() => { setFragen(false); requestAnimationFrame(() => ausloeser.current?.focus()) }} className="inline-flex min-h-11 items-center rounded-full border border-input px-4 text-sm font-semibold text-foreground hover:bg-muted">
            Behalten
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid min-w-0">
      <button type="button" onClick={() => void teilen()} className={EINTRAG}>
        {geteilt === 'kopiert' ? <Check className="h-4 w-4 shrink-0 text-status-ok" aria-hidden="true" /> : <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
        <span className="min-w-0">{geteilt === 'kopiert' ? 'Text kopiert' : 'Zusammenfassung teilen'}</span>
      </button>
      <p role="status" className={geteilt === 'fehler' ? 'px-3 pb-2 text-meta text-muted-foreground' : 'sr-only'}>
        {geteilt === 'fehler' ? 'Teilen ist in diesem Browser gerade nicht möglich.' : geteilt === 'kopiert' ? 'Die Zusammenfassung liegt in der Zwischenablage.' : ''}
      </p>
      <button ref={ausloeser} type="button" disabled={loeschen.laeuft} onClick={() => setFragen(true)} className={`${EINTRAG} text-destructive`}>
        <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        {loeschen.label}
      </button>
    </div>
  )
}
