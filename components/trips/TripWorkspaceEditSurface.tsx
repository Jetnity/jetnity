'use client'

import * as React from 'react'
import { X } from 'lucide-react'
import type { Trip } from '@/types/trips'
import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { reiseTitelAnzeigen } from '@/lib/trips/reisetitel'

/** Teil von «Reise ändern», mit dem die Fläche beginnt. */
export type AenderungBereich = 'grunddaten' | 'zeitraum' | 'etappen'

const EditContext = React.createContext<{ close: () => void; setBusy: (value: boolean) => void; bereich?: AenderungBereich } | null>(null)
export const useWorkspaceEditSurface = () => React.useContext(EditContext)

/** Native modality owns focus/inertness. The saved Workspace and its scroll stay mounted. */
export default function TripWorkspaceEditSurface({ reise, bereich, onClose, children }: {
  reise: Trip; bereich?: AenderungBereich; onClose: () => void; children: React.ReactNode
}) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = React.useState(false)
  const closeRef = React.useRef(onClose)
  const backRef = React.useRef<() => void>(() => {})
  React.useLayoutEffect(() => { closeRef.current = onClose }, [onClose])
  const close = React.useCallback(() => backRef.current(), [])
  const context = React.useMemo(() => ({ close, setBusy, bereich }), [close, bereich])
  const titleId = React.useId(), contextId = React.useId()

  React.useLayoutEffect(() => {
    const node = dialog.current
    if (!node) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const y = window.scrollY, overflow = document.body.style.overflow
    const prior = window.history.state, url = window.location.href
    const token = crypto.randomUUID()
    let returning = false
    const locked = () => !!node.querySelector('[data-aenderung-sperre="true"]')
    // A same-URL entry makes browser Back a safe return from this contextual task.
    const mark = () => window.history.pushState({ ...prior, jetnityContextEdit: token }, '', url)
    mark()
    const pop = (event: PopStateEvent) => {
      event.stopImmediatePropagation()
      if (locked()) { returning = false; mark(); return }
      returning = true
      closeRef.current()
    }
    backRef.current = () => {
      if (locked() || returning) return
      returning = true
      if (window.history.state?.jetnityContextEdit === token) window.history.back()
      else closeRef.current()
    }
    const unload = (event: BeforeUnloadEvent) => {
      if (locked()) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('popstate', pop, true)
    window.addEventListener('beforeunload', unload)
    document.body.style.overflow = 'hidden'
    node.showModal()
    node.querySelector<HTMLElement>('[data-edit-surface-title]')?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('popstate', pop, true)
      window.removeEventListener('beforeunload', unload)
      if (window.history.state?.jetnityContextEdit === token) {
        const state = { ...window.history.state }
        delete state.jetnityContextEdit
        window.history.replaceState(state, '')
      }
      node.close()
      document.body.style.overflow = overflow
      window.scrollTo({ top: y, behavior: 'instant' })
      if (trigger?.isConnected && !trigger.closest('[hidden], [inert]')) trigger.focus({ preventScroll: true })
    }
  }, [])

  const kontext = [
    reisezeitraumAnzeigen(reise.startDate, reise.endDate) ?? 'Zeitraum noch offen',
    `${reise.days.length} ${reise.days.length === 1 ? 'Tag' : 'Tage'}`,
    `${reise.stages.length} ${reise.stages.length === 1 ? 'Ziel' : 'Ziele'}`,
  ].join(' · ')

  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={contextId}
    onCancel={event => { event.preventDefault(); close() }}
    className="fixed inset-0 m-auto max-h-[100dvh] w-full max-w-none overflow-y-auto overscroll-contain bg-card p-0 text-foreground backdrop:bg-black/50 sm:max-h-[calc(100dvh-3rem)] sm:w-[calc(100%-2rem)] sm:max-w-3xl sm:rounded-hero sm:border sm:border-border"
    style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}>
    <EditContext.Provider value={context}>
      <header className="sticky top-0 z-10 flex min-w-0 items-start justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-8 sm:py-5">
        <div className="min-w-0">
          <h2 id={titleId} data-edit-surface-title tabIndex={-1} className="text-title text-foreground outline-none">Reise ändern</h2>
          <p id={contextId} className="mt-0.5 text-meta text-muted-foreground [overflow-wrap:anywhere]">{reiseTitelAnzeigen(reise)} · {kontext}</p>
        </div>
        <button type="button" disabled={busy} onClick={close} aria-label="Zurück zur Reise" className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted disabled:opacity-50">
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </header>
      <div className="min-w-0 px-4 py-5 [overflow-wrap:anywhere] sm:px-8 sm:py-6">{children}</div>
    </EditContext.Provider>
  </dialog>
}
