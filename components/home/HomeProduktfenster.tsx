import { ArrowDown, Map } from 'lucide-react'
import Link from 'next/link'

import { HomeReiseBeispiel } from './HomeReiseBeispiel'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { HOMEPAGE_BEISPIEL, HOMEPAGE_PRODUKTFENSTER, HOMEPAGE_UEBERSCHRIFTEN } from '@/lib/seo/final-homepage'
import type { UnsplashFoto } from '@/lib/travel-images/foto'

export function HomeProduktfenster({ foto = null }: { foto?: UnsplashFoto | null }) {
  return (
    <section id="reisebegleitung" className={`${SEITENBREITE} scroll-mt-28`} aria-labelledby="produktfenster-titel">
      <div className="hs-produktfenster">
        <div className="hs-produktfenster-raster">
          <div className="hs-produktfenster-text min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600">{HOMEPAGE_PRODUKTFENSTER.kicker}</p>
            <h2 id="produktfenster-titel" className="mt-3 text-3xl font-semibold tracking-[-0.045em] text-balance text-foreground sm:text-5xl">
              {HOMEPAGE_UEBERSCHRIFTEN.produktfenster}
            </h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
              {HOMEPAGE_PRODUKTFENSTER.text}
            </p>
            <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
              {HOMEPAGE_BEISPIEL.text}
            </p>
            <div className="mt-7 flex items-center gap-3 text-sm font-semibold text-brand-600">
              <Map className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Route, Kosten und offene Punkte in derselben Reise.</span>
            </div>
            <Link href="#reisebeispiel" className="mt-4 inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 [overflow-wrap:break-word]">
              <span className="min-w-0">Zum Reisebeispiel</span>
              <ArrowDown className="hs-produktfenster-pfeil h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
          <div className="min-w-0">
            <HomeReiseBeispiel foto={foto} eingebettet />
            <p className="mt-4 max-w-prose px-1 text-sm leading-6 text-muted-foreground">
              {HOMEPAGE_PRODUKTFENSTER.hinweis}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
