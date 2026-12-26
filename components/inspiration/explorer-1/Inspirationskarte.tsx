import { ArrowRight } from 'lucide-react'

import { Ortsbild, OrtsbildNachweis, Ortsbildgruppe } from '@/components/inspiration/Ortsbild'
import { THEMEN, type EntdeckenZiel } from '@/lib/inspiration/explorer-1/katalog'
import type { UnsplashFoto } from '@/lib/travel-images/foto'
import { motivVariante } from '@/lib/ui/motiv-variante'

/**
 * Eine Reiseidee. Die ganze Karte führt in die Planung; das Bild liegt ab `sm` rechts, damit sein ⓘ in beiden
 * Anordnungen in der oberen rechten Ecke über dem Link bleibt.
 */
export default function Inspirationskarte({ ziel, zuerst, foto = null }: { ziel: EntdeckenZiel; zuerst: boolean; foto?: UnsplashFoto | null }) {
  const themen = ziel.themen.map((id) => THEMEN.find((thema) => thema.id === id)?.label).filter(Boolean).join(', ')
  return (
    <Ortsbildgruppe>
      <div className="relative h-full min-w-0">
        <article className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card hover:border-input sm:flex-row-reverse">
          <div data-motiv={motivVariante(ziel.name)} className="relative aspect-[16/9] shrink-0 bg-muted sm:aspect-auto sm:w-2/5">
            <Ortsbild foto={foto} eager={zuerst} className="object-cover" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
            <h3 className="text-title text-foreground [overflow-wrap:anywhere]">{ziel.name}</h3>
            <p className="mt-0.5 text-meta text-muted-foreground">{[ziel.country, themen].filter(Boolean).join(' · ')}</p>
            <p className="mt-3 text-body font-medium text-foreground">{ziel.idea}</p>
            <p className="mt-2 text-body text-muted-foreground">{ziel.beschreibung}</p>
            <div className="mt-auto pt-5">
              {ziel.href ? (
                <a href={ziel.href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground after:absolute after:inset-0 hover:bg-muted">
                  Mit dieser Idee planen<span className="sr-only">: {ziel.name}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              ) : <p role="status" className="text-meta text-muted-foreground">Dieses Ziel kann gerade nicht an die Planung übergeben werden.</p>}
            </div>
          </div>
        </article>
        <OrtsbildNachweis foto={foto} ecke="oben-rechts" richtung="unten" />
      </div>
    </Ortsbildgruppe>
  )
}
