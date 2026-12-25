import { ChevronDown } from 'lucide-react'

import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { HOMEPAGE_FAQ } from '@/lib/seo/final-homepage'

/** Ohne JavaScript lesbar. `#pro` bleibt für ältere Links bestehen und führt zur Frage nach den Kosten. */
export function HomeFragen() {
  return (
    <section id="fragen" aria-labelledby="fragen-titel" className={SEITENBREITE}>
      <h2 id="fragen-titel" className="text-title text-foreground">Häufige Fragen</h2>
      <div id="pro" className="mt-6 divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
        {HOMEPAGE_FAQ.map((eintrag) => (
          <details key={eintrag.frage} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-body font-semibold text-foreground hover:bg-muted focus-visible:-outline-offset-2 sm:px-6 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">{eintrag.frage}</span>
              <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
            </summary>
            <p className="max-w-prose px-5 pb-5 text-body text-muted-foreground sm:px-6">{eintrag.antwort}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
