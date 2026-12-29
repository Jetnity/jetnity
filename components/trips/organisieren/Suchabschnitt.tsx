import { useId, type ReactNode } from 'react'

import { ExterneAngeboteHinweis } from '@/components/trips/LeistungsStatus'

/**
 * Suche einer Kategorie: Titel, darunter die dezente Partneroffenlegung, dann der Stand der Reise und die Suchkarte.
 * Keine Hinweiskarte und keine Trennlinie. Der Hinweis steht in keiner Angebotskarte.
 */
export default function Suchabschnitt({ titel, satz, children }: { titel: string; satz?: string | null; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2 id={id} className="text-title text-foreground">{titel}</h2>
      <ExterneAngeboteHinweis kompakt />
      {satz ? <p className="mt-1 max-w-prose text-body text-muted-foreground" data-organisieren-stand="">{satz}</p> : null}
      <div className="org-karte mt-4 min-w-0 rounded-card border border-border bg-card p-4 sm:p-6">
        {children}
      </div>
    </section>
  )
}
