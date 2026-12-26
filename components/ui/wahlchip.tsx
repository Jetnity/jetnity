'use client'

import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * Auswahl aus wenigen Möglichkeiten (DESIGN_SYSTEM.md 6.14): Strecke, offene Nächte, Land, Pass.
 * Die Wahl zeigt eine doppelt so starke Kontur. Der Chip bleibt dabei gleich breit, damit nichts umbricht, und der
 * Hauptknopf der Ansicht bleibt die einzige gefüllte Fläche.
 */
export function Wahlchip({ gewaehlt, className, children, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & { gewaehlt: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={gewaehlt}
      className={cn(
        'inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-full border px-4 py-2 text-left text-sm font-semibold text-foreground transition-colors [overflow-wrap:anywhere]',
        gewaehlt ? 'border-foreground bg-muted ring-1 ring-inset ring-foreground' : 'border-input bg-card hover:bg-muted',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/**
 * Reihe aus Chips. Ab `sm` bricht sie um; auf dem Handy bleibt sie eine Zeile zum Wischen, damit die Felder darunter
 * nicht aus dem Bild rutschen. Der gewählte Chip ist dort immer im sichtbaren Ausschnitt.
 */
export function Wahlreihe({ label, className, umbrechen = false, children, ...rest }: { label: string; className?: string; umbrechen?: boolean; children: ReactNode } & Record<`data-${string}`, string>) {
  const reihe = useRef<HTMLDivElement>(null)
  const zuletzt = useRef<HTMLElement | null>(null)
  // Nur eine neue Wahl rückt ins Bild. Sonst spränge die Reihe bei jeder Eingabe darunter zurück.
  useLayoutEffect(() => {
    const box = reihe.current
    const chip = box?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!box || !chip || chip === zuletzt.current || box.clientWidth === 0) return
    zuletzt.current = chip
    if (box.scrollWidth <= box.clientWidth) return
    const rand = parseFloat(getComputedStyle(box).paddingLeft)
    const links = chip.offsetLeft - box.offsetLeft - rand
    const rechts = links + chip.offsetWidth + 2 * rand
    if (links < box.scrollLeft) box.scrollLeft = links
    else if (rechts > box.scrollLeft + box.clientWidth) box.scrollLeft = rechts - box.clientWidth
  })
  return (
    <div
      ref={reihe}
      role="group"
      aria-label={label}
      className={cn(
        umbrechen
          ? 'flex min-w-0 flex-wrap gap-2 [&>button]:max-w-full [&>button]:whitespace-normal'
          : 'scrollbar-hide -mx-4 -my-1.5 flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain px-4 py-1.5 [&>button]:shrink-0 [&>button]:max-sm:whitespace-nowrap sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:[&>button]:shrink',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
