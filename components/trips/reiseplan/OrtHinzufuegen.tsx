'use client'

import { useEffect, useId, useMemo, useRef, type FormEvent, type KeyboardEvent } from 'react'
import { Plus, X } from 'lucide-react'

import IdeeSymbol from '@/components/trips/uebersicht/IdeeSymbol'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { tagKurz } from '@/lib/trips/datum-anzeige'
import { offeneReiseideen, reiseideen } from '@/lib/trips/reiseideen'
import { GRENZEN } from '@/lib/trips/schema'
import { tagesfarbeStil } from '@/lib/trips/tagesfarbe'
import { cn } from '@/lib/utils'
import type { Trip, TripDay, TripItem, TripStage } from '@/types/trips'
import { EINGABE, FELD, HAUPTKNOPF, NEBENKNOPF, TEXTKNOPF } from './knoepfe'

/** Über der Karte, über den ganzen Bildschirm oder direkt unter dem Tag. */
export type OrtFlaecheForm = 'karte' | 'voll' | 'inline'

/**
 * Einen Ort an einem Reisetag eintragen: eigener Name oder eine Idee von Jetnity für dieses
 * Ziel. Die Ideen stehen im Code und werden nicht abgerufen; ohne Ideen bleibt die Eingabe.
 */
export default function OrtHinzufuegen({ form, reise, ohneTag, tag, etappe, text, laeuft, fehler, onText, onEintragen, onAnderes, onSuche, onSchliessen }: {
  form: OrtFlaecheForm
  reise: Trip
  ohneTag: readonly TripItem[]
  tag: TripDay
  etappe: TripStage | null
  text: string
  /** Der Name, der gerade gespeichert wird. */
  laeuft: string | null
  fehler: string
  onText: (text: string) => void
  onEintragen: (titel: string, idee?: boolean) => void
  onAnderes: () => void
  onSuche?: () => void
  onSchliessen: () => void
}) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const eingabe = useRef<HTMLInputElement>(null)
  const ziel = etappe ? gespeicherteEtappeAnzeigen(etappe) : null
  const datum = tagKurz(tag.dayDate) ?? `Tag ${tag.dayIndex}`
  const ideen = useMemo(() => offeneReiseideen(reise, ohneTag, etappe), [reise, ohneTag, etappe])
  const alleGeplant = ideen.length === 0 && reiseideen(etappe).length > 0

  useEffect(() => {
    if (form === 'voll' && dialog.current && !dialog.current.open) dialog.current.showModal()
    eingabe.current?.focus({ preventScroll: form !== 'inline' })
  }, [form, tag.id])
  useEffect(() => {
    if (fehler) eingabe.current?.focus({ preventScroll: true })
  }, [fehler])

  const senden = (ereignis: FormEvent) => {
    ereignis.preventDefault()
    onEintragen(text)
  }
  const tasten = (ereignis: KeyboardEvent) => {
    if (ereignis.key !== 'Escape') return
    ereignis.preventDefault()
    ereignis.stopPropagation()
    onSchliessen()
  }
  // `aria-disabled` statt `disabled`: Der Fokus bleibt beim Speichern auf dem Knopf.
  const gesperrt = laeuft !== null
  const ruhend = gesperrt && 'opacity-60'

  const inhalt = (
    <div className="ort-inhalt" style={tagesfarbeStil(tag.dayIndex)}>
      <header className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-titel`} className="text-title text-foreground">Ort hinzufügen</h2>
          <p className="ort-tag mt-1 text-body text-muted-foreground [overflow-wrap:anywhere]">{[datum, ziel].filter(Boolean).join(' · ')}</p>
        </div>
        <button type="button" aria-label="Schliessen" aria-disabled={gesperrt || undefined} onClick={onSchliessen}
          className={cn('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground hover:bg-border', ruhend)}><X className="h-5 w-5" aria-hidden="true" /></button>
      </header>

      <form onSubmit={senden} noValidate className="ort-eingabe mt-5">
        <label className={FELD}>Eigener Ort
          <input ref={eingabe} type="text" value={text} maxLength={GRENZEN.titel} readOnly={gesperrt} autoComplete="off" enterKeyHint="done"
            onChange={(ereignis) => onText(ereignis.target.value)} aria-invalid={fehler ? true : undefined} aria-describedby={`${id}-hinweis${fehler ? ` ${id}-fehler` : ''}`} className={EINGABE} />
        </label>
        <button type="submit" aria-disabled={gesperrt || undefined} className={cn(HAUPTKNOPF, 'min-h-12', ruhend)}>{gesperrt ? 'Wird gespeichert …' : 'Eintragen'}</button>
      </form>
      <p id={`${id}-hinweis`} className="mt-2 text-meta text-muted-foreground">Steht danach ohne feste Uhrzeit an diesem Tag.</p>
      {fehler ? <p id={`${id}-fehler`} role="alert" data-ort-fehler className="mt-3 rounded-control border border-destructive px-4 py-3 text-body text-destructive [overflow-wrap:anywhere]">{fehler}</p> : null}
      <p role="status" className="sr-only">{gesperrt ? `«${laeuft}» wird gespeichert.` : ''}</p>

      {ideen.length > 0 ? (
        <section aria-labelledby={`${id}-ideen`} className="mt-7 min-w-0">
          <h3 id={`${id}-ideen`} className="text-subtitle text-foreground">Ideen für {ziel}</h3>
          <ul className="mt-3 grid min-w-0 gap-2">
            {ideen.map((idee) => (
              <li key={idee.name} data-ort-idee={idee.name} className="ort-idee flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-card p-3.5">
                <span className="ort-symbol" aria-hidden="true"><IdeeSymbol thema={idee.thema} /></span>
                <span className="min-w-0 flex-[1_1_9rem]">
                  <span className="block text-body font-semibold text-foreground [overflow-wrap:anywhere]">{idee.name}</span>
                  <span className="block text-meta text-muted-foreground">{idee.text}</span>
                </span>
                <button type="button" aria-label={`${idee.name} hinzufügen`} aria-disabled={gesperrt || undefined} onClick={() => onEintragen(idee.name, true)}
                  className={cn(NEBENKNOPF, 'px-4', ruhend)}>{laeuft === idee.name ? 'Wird gespeichert …' : 'Hinzufügen'}</button>
              </li>
            ))}
          </ul>
        </section>
      ) : ziel ? (
        <p data-ort-ohne-ideen="" className="mt-7 text-body text-muted-foreground [overflow-wrap:anywhere]">
          {alleGeplant ? `Alle Ideen für ${ziel} stehen schon in deiner Reise.` : `Für ${ziel} hat Jetnity noch keine Ideen.`}
          {onSuche ? ' Weitere Aktivitäten findest du unter «Organisieren».' : ''}
        </p>
      ) : null}

      <div className="mt-6 flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1">
        <button type="button" data-ort-anderes aria-disabled={gesperrt || undefined} onClick={() => { if (!gesperrt) onAnderes() }} className={TEXTKNOPF}><Plus className="h-4 w-4 shrink-0" aria-hidden="true" />Etwas anderes eintragen</button>
        {onSuche ? <button type="button" aria-disabled={gesperrt || undefined} onClick={() => { if (!gesperrt) onSuche() }} className={TEXTKNOPF}>Aktivitäten suchen</button> : null}
      </div>
    </div>
  )

  return form === 'voll' ? (
    <dialog ref={dialog} data-ort-flaeche={form} aria-labelledby={`${id}-titel`} className="ort-flaeche" onKeyDown={tasten}
      onCancel={(ereignis) => { ereignis.preventDefault(); onSchliessen() }}>{inhalt}</dialog>
  ) : (
    <section data-ort-flaeche={form} aria-labelledby={`${id}-titel`} className="ort-flaeche" onKeyDown={tasten}>{inhalt}</section>
  )
}
