import type { ComponentType, ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * Leerzustand (DESIGN_SYSTEM.md 6.7): sagt, dass hier wirklich noch nichts ist,
 * und bietet genau einen naechsten Schritt an.
 *
 * Nur fuer eine bestaetigt leere Antwort verwenden. Ein Lesefehler ist kein
 * Leerzustand (AGENTS.md 15, ADR-0037): er bekommt eine eigene Meldung.
 */
export function Leerzustand({
  symbol: Symbol,
  bild,
  titel,
  children,
  aktion,
  className,
  ...daten
}: {
  symbol?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>
  /** Ein Bild über dem Text, in voller Breite und mit eigener Höhe; es ersetzt das Symbol. */
  bild?: ReactNode
  titel: ReactNode
  children?: ReactNode
  aktion?: ReactNode
  className?: string
} & { [key: `data-${string}`]: string | undefined }) {
  return (
    <section
      {...daten}
      className={cn(
        'min-w-0 max-w-full rounded-panel border border-border bg-card text-center',
        bild ? 'pb-10 sm:pb-12' : 'border-dashed px-6 py-12 sm:px-10 sm:py-14',
        className,
      )}
    >
      {bild}
      {Symbol && !bild ? (
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-foreground">
          <Symbol className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : null}
      <div className={bild ? 'px-6 sm:px-10' : undefined}>
        <h2 className="mx-auto mt-5 max-w-xl text-title text-foreground [overflow-wrap:anywhere]">{titel}</h2>
        {children ? (
          <div className="mx-auto mt-3 max-w-md text-body text-muted-foreground [overflow-wrap:anywhere]">{children}</div>
        ) : null}
        {aktion ? <div className="mt-6 flex justify-center">{aktion}</div> : null}
      </div>
    </section>
  )
}
