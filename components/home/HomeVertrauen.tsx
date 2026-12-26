import Link from 'next/link'
import { Compass, LockKeyhole, Sparkles } from 'lucide-react'

import { HomeFragen } from './HomeFragen'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { HOMEPAGE_UEBERSCHRIFTEN, HOMEPAGE_VERTRAUEN } from '@/lib/seo/final-homepage'

const SYMBOLE = [Compass, LockKeyhole, Sparkles]

export function HomeVertrauen() {
  return (
    <section
      className={`${SEITENBREITE} scroll-mt-28`}
      aria-labelledby="vertrauen-titel"
    >
      <div className="hs-schalen rounded-[28px] bg-card p-5 py-8 sm:rounded-[36px] sm:p-10 lg:p-12">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600">Mit gutem Gefühl reisen</p>
          <h2 id="vertrauen-titel" className="mt-3 text-3xl font-semibold tracking-[-0.045em] text-balance text-foreground sm:text-5xl">
            {HOMEPAGE_UEBERSCHRIFTEN.vertrauen}
          </h2>
        </div>
        <ul className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
          {HOMEPAGE_VERTRAUEN.map((punkt, index) => {
            const Symbol = SYMBOLE[index]!
            return (
              <li key={punkt.titel} className="min-w-0">
                <span className="hs-knoten mb-4"><Symbol className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="font-semibold text-foreground">{punkt.titel}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{punkt.text}</p>
              </li>
            )
          })}
        </ul>
        <Link
          href="/privacy"
          className="mt-4 inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4"
        >
          Mehr zum Datenschutz
        </Link>
        <div className="mt-8 border-t border-border pt-8 sm:mt-10 sm:pt-10">
          <HomeFragen eingebettet />
        </div>
      </div>
    </section>
  )
}
