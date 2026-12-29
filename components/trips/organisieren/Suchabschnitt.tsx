import { useId, type ReactNode } from 'react'

import { ExterneAngeboteHinweis } from '@/components/trips/LeistungsStatus'

/**
 * Suche einer Kategorie: Titel mit Reisestand, Suchkarte und einmalige Partneroffenlegung.
 * Keine Hinweiskarte und keine Trennlinie. Der Hinweis steht in keiner Angebotskarte.
 */
export default function Suchabschnitt({ titel, satz, children }: { titel: string; satz?: string | null; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2 id={id} className="trip-page-title text-foreground">{titel}</h2>
      {satz ? <p className="mt-1 max-w-prose text-meta text-muted-foreground" data-organisieren-stand="">{satz}</p> : null}
      <div className="org-karte my-3 min-w-0 rounded-card border border-black/[0.06] bg-card p-4 sm:p-6">
        {children}
      </div>
      <ExterneAngeboteHinweis kompakt />
    </section>
  )
}
