import Link from 'next/link'
import { ArrowRight, IdCard, PenLine, Search, Undo2 } from 'lucide-react'

import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { HOMEPAGE_NUTZEN } from '@/lib/seo/final-homepage'

const SYMBOLE = [PenLine, Search, Undo2, IdCard]

export function HomeNutzen() {
  return (
    <section aria-labelledby="nutzen-titel" className={SEITENBREITE}>
      <h2 id="nutzen-titel" className="text-title text-foreground">{HOMEPAGE_NUTZEN.titel}</h2>
      <ul className="mt-6 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {HOMEPAGE_NUTZEN.punkte.map((punkt, index) => {
          const Symbol = SYMBOLE[index]!
          return (
            <li key={punkt.titel} className="flex min-w-0 gap-4 sm:block">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground">
                <Symbol className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 sm:mt-4">
                <h3 className="text-subtitle text-foreground">{punkt.titel}</h3>
                <p className="mt-1 text-body text-muted-foreground">{punkt.text}</p>
                {punkt.link ? (
                  <Link href={punkt.link.href} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground">
                    {punkt.link.label}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
