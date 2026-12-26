import Link from 'next/link'
import { ChevronDown } from 'lucide-react'

import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { HOMEPAGE_FAQ } from '@/lib/seo/final-homepage'

/** Ohne JavaScript lesbar. `#pro` bleibt für ältere Links bestehen und führt zur Frage nach den Kosten. */
export function HomeFragen({ eingebettet = false }: { eingebettet?: boolean }) {
  const inhalt = (
    <>
      <h2 id="fragen-titel" className="text-title text-foreground">Häufige Fragen</h2>
      <div id="pro" className="mt-6 divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
        {HOMEPAGE_FAQ.map((eintrag) => (
          <details key={eintrag.frage} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-body font-semibold text-foreground hover:bg-muted focus-visible:-outline-offset-2 sm:px-6 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">{eintrag.frage}</span>
              <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
            </summary>
            <div className="max-w-prose px-5 pb-5 sm:px-6">
              <p className="text-body text-muted-foreground">{eintrag.antwort}</p>
              {'links' in eintrag ? (
                <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  {eintrag.links.map((link) => (
                    <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground">
                      {link.label}
                    </Link>
                  ))}
                </p>
              ) : null}
            </div>
          </details>
        ))}
      </div>
    </>
  )
  if (eingebettet) {
    return <div id="fragen" aria-labelledby="fragen-titel">{inhalt}</div>
  }
  return (
    <section id="fragen" aria-labelledby="fragen-titel" className={SEITENBREITE}>
      {inhalt}
    </section>
  )
}
