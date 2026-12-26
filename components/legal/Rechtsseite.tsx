import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { cn } from '@/lib/utils'

export const RECHTSLINK =
  'font-medium text-foreground underline decoration-input underline-offset-4 hover:decoration-foreground'

/** Lesespalte für Rechtstexte und Quellen: eine Spalte in Lesebreite, keine Karten, keine Zusätze. */
export function Rechtsseite({ children }: { children: ReactNode }) {
  return (
    <main className={`${SEITENBREITE} pb-16 pt-8 sm:pb-24 sm:pt-12`}>
      <article className="mx-auto w-full min-w-0 max-w-2xl text-body text-foreground [overflow-wrap:anywhere]">{children}</article>
    </main>
  )
}

/** Ein Abschnitt mit Sprungmarke. Die klebende Kopfzeile verdeckt ihn nicht (`scroll-padding-top`). */
export function Rechtsabschnitt({ id, titel, className, children }: { id: string; titel: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titel`} className={cn('mt-12 space-y-4', className)}>
      <h2 id={`${id}-titel`} lang="de" className="text-title text-foreground [hyphens:auto]">{titel}</h2>
      {children}
    </section>
  )
}

export type Inhaltseintrag = { id: string; titel: string }

/** Zugeklappt, damit der Text sofort beginnt; ohne JavaScript bedienbar. */
export function Inhaltsverzeichnis({ titel = 'Inhalt', eintraege }: { titel?: string; eintraege: readonly Inhaltseintrag[] }) {
  return (
    <details data-inhaltsverzeichnis="" className="group mt-8 rounded-card border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 text-body font-semibold text-foreground hover:bg-muted sm:px-6 [&::-webkit-details-marker]:hidden">
        {titel}
        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <nav aria-label={titel}>
        <ol className="grid gap-x-8 px-5 pb-4 sm:grid-cols-2 sm:px-6">
          {eintraege.map((eintrag) => (
            <li key={eintrag.id} className="min-w-0">
              <a href={`#${eintrag.id}`} className="flex min-h-11 items-center py-1.5 text-sm text-foreground underline decoration-transparent decoration-2 underline-offset-4 hover:decoration-border">{eintrag.titel}</a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  )
}
