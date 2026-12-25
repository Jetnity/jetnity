import { Fragment } from 'react'
import { ArrowRight } from 'lucide-react'

import { Ortsbild, OrtsbildNachweis, Ortsbildgruppe } from '@/components/inspiration/Ortsbild'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import StartzielForm from '@/components/places/StartzielForm'
import GastCreateLink from '@/components/trips/GastCreateLink'
import { FINAL_HOMEPAGE_DEFINITION, FINAL_HOMEPAGE_H1 } from '@/lib/seo/final-homepage'
import type { UnsplashFoto } from '@/lib/travel-images/foto'

/**
 * Ein Versprechen, ein Feld, ein Knopf. Das Bild ist ein Unsplash-Foto (nur mit Zugang) oder still das neutrale
 * Jetnity-Motiv; die Nennung steht nur im ⓘ. Wer schon eine Reise auf diesem Gerät hat, kommt über den Link zurück.
 */
export function HomeHero({ foto = null }: { foto?: UnsplashFoto | null }) {
  return (
    <section aria-labelledby="start-titel" className={`${SEITENBREITE} pt-3 sm:pt-5`}>
      <Ortsbildgruppe>
        <div className="hs-hero">
          <div className="hs-hero-bild">
            <Ortsbild foto={foto} groesse="gross" prioritaet className="object-cover object-[70%_50%] lg:object-center" />
          </div>
          <div className="hs-hero-verlauf" aria-hidden="true" />
          <div className="hs-hero-inhalt">
            <h1 id="start-titel" className="hyphens-auto text-display [overflow-wrap:break-word] lg:text-[3.5rem]">
              {FINAL_HOMEPAGE_H1.split(/(?<=\.) /).map((satz) => <Fragment key={satz}><span className="block">{satz}</span> </Fragment>)}
            </h1>
            <p className="hs-hero-satz">{FINAL_HOMEPAGE_DEFINITION}</p>
            <StartzielForm />
            <p className="hs-hero-neben">
              <span>Ohne Konto starten.</span>
              <GastCreateLink
                createHref="/planen"
                createLabel="In eigenen Worten beschreiben"
                className="hs-hero-link"
                fortsetzen={<>Deine Reise fortsetzen <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></>}
              >
                In eigenen Worten beschreiben <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </GastCreateLink>
            </p>
          </div>
          <OrtsbildNachweis foto={foto} ecke="oben-rechts" richtung="unten" />
        </div>
      </Ortsbildgruppe>
    </section>
  )
}
