import { Fragment } from 'react'
import { ArrowRight, Check } from 'lucide-react'

import { Ortsbild, OrtsbildNachweis, Ortsbildgruppe } from '@/components/inspiration/Ortsbild'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import StartzielForm from '@/components/places/StartzielForm'
import GastCreateLink from '@/components/trips/GastCreateLink'
import {
  FINAL_HOMEPAGE_H1,
  HOMEPAGE_HERO_BESCHREIBUNG,
  HOMEPAGE_HERO_EYEBROW,
  HOMEPAGE_HERO_HINWEIS,
  HOMEPAGE_HERO_ZUSAGEN,
} from '@/lib/seo/final-homepage'
import type { UnsplashFoto } from '@/lib/travel-images/foto'

/**
 * Kompakte Bannergrösse aus #1387. Sichtbarer Inhalt folgt dem alten Hero aus cfab7861.
 * Das Bild ist ein Unsplash-Foto (nur mit Zugang) oder still das neutrale Jetnity-Motiv; die Nennung steht nur im ⓘ.
 * Wer schon eine Reise auf diesem Gerät hat, kommt über den Fortsetzen-Link zurück.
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
            <p className="hs-hero-eyebrow">{HOMEPAGE_HERO_EYEBROW}</p>
            <h1 id="start-titel" className="hyphens-auto text-display [overflow-wrap:break-word] lg:text-[3.5rem]">
              {FINAL_HOMEPAGE_H1.split(/(?<=\.) /).map((satz) => <Fragment key={satz}><span className="block">{satz}</span> </Fragment>)}
            </h1>
            <p className="hs-hero-satz">{HOMEPAGE_HERO_BESCHREIBUNG}</p>
            <div className="hs-suchkarte">
              <StartzielForm />
            </div>
            <p className="hs-hero-hinweis">{HOMEPAGE_HERO_HINWEIS}</p>
            <p className="hs-hero-neben">
              <GastCreateLink
                createHref="/planen"
                createLabel="In eigenen Worten beschreiben"
                className="hs-hero-link"
                fortsetzen={<>Deine Reise fortsetzen <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></>}
              >
                In eigenen Worten beschreiben <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </GastCreateLink>
            </p>
            <ul className="hs-chips">
              {HOMEPAGE_HERO_ZUSAGEN.map((text) => (
                <li key={text} className="hs-chip">
                  <span className="hs-chip-haken">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <OrtsbildNachweis foto={foto} ecke="oben-rechts" richtung="unten" />
        </div>
      </Ortsbildgruppe>
    </section>
  )
}
