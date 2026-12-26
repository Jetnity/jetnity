import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

import { Ortsbild, OrtsbildNachweis, Ortsbildgruppe } from '@/components/inspiration/Ortsbild'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import type { PublicInspiration } from '@/lib/inspiration/cms-public'
import { HOMEPAGE_INSPIRATION } from '@/lib/seo/final-homepage'
import type { UnsplashFoto } from '@/lib/travel-images/foto'
import { motivVariante } from '@/lib/ui/motiv-variante'

export type HomeInspirationsziel = {
  name: string
  country: string
  /** Die Reiseidee, die in die Planung übernommen wird. */
  idea?: string
  href: string
  /** Unsplash-Foto des Ortes, wenn es eines gibt; sonst das neutrale Jetnity-Motiv. */
  foto?: UnsplashFoto | null
}

export function HomeInspiration({ ziele, status = 'static' }: {
  ziele: readonly HomeInspirationsziel[]; status?: PublicInspiration['status']
}) {
  return (
    <section id="entdecken" lang="de" aria-labelledby="inspiration-titel" className={SEITENBREITE}>
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 id="inspiration-titel" className="text-title text-foreground">{HOMEPAGE_INSPIRATION.titel}</h2>
          <p className="mt-1 text-body text-muted-foreground">{HOMEPAGE_INSPIRATION.text}</p>
        </div>
        <Link href="/entdecken" className="-mx-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-foreground hover:bg-muted">
          Alle Reiseideen<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
      {status === 'fallback' ? (
        <p role="status" className="mt-4 text-body text-muted-foreground">Weitere Reiseideen sind vorübergehend nicht verfügbar. Entdecke inzwischen diese Auswahl.</p>
      ) : null}
      {status !== 'unavailable' && ziele.length ? (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {ziele.map((ziel) => (
            <li key={ziel.name} data-motiv={motivVariante(ziel.name)} className="relative min-w-0">
              <Ortsbildgruppe>
                <Link href={ziel.href} className="flex h-full min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card hover:border-input">
                  <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                    <Ortsbild foto={ziel.foto} className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 p-4 sm:p-5">
                    <h3 className="text-subtitle text-foreground [overflow-wrap:anywhere]">{ziel.name}</h3>
                    <p className="text-meta text-muted-foreground">{ziel.country}</p>
                    {ziel.idea ? <p className="mt-2 hidden text-meta text-foreground sm:block">{ziel.idea}</p> : null}
                  </div>
                </Link>
                <OrtsbildNachweis foto={ziel.foto ?? null} ecke="oben-rechts" richtung="unten" />
              </Ortsbildgruppe>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="mt-6 rounded-card border border-border bg-card p-5 text-body text-foreground">
          {status === 'unavailable' ? 'Reiseideen derzeit nicht verfügbar.' : 'Derzeit sind keine Reiseideen veröffentlicht.'}
        </p>
      )}
    </section>
  )
}
