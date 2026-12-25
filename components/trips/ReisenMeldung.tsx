import type { ReactNode } from 'react'
import { CloudOff } from 'lucide-react'

/** Knöpfe in einer Meldung und in der Reiseliste: mit Kontur, weil die Hauptaktion der Seite anderswo steht. */
export const MELDUNG_KNOPF =
  'inline-flex min-h-11 items-center justify-center rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-50'

/** Ein Fehler in «Meine Reisen»: was los ist, was das für die Reisen heisst, was jetzt hilft. Nie ein leerer Zustand. */
export default function ReisenMeldung({ titel, text, children, ...daten }: { titel: string; text: string; children: ReactNode } & { [key: `data-${string}`]: string | undefined }) {
  return (
    <section {...daten} role="alert" className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-destructive">
        <CloudOff className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-subtitle text-foreground">{titel}</h2>
        <p className="mt-0.5 max-w-prose text-body text-muted-foreground">{text}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-3">{children}</div>
    </section>
  )
}
