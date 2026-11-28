import { Check } from 'lucide-react'

import { Ortsbild, OrtsbildNachweis, Ortsbildgruppe } from '@/components/inspiration/Ortsbild'
import StartzielForm from '@/components/places/StartzielForm'
import { FINAL_HOMEPAGE_DEFINITION, FINAL_HOMEPAGE_H1 } from '@/lib/seo/final-homepage'
import { STARTSEITENBILD } from '@/lib/seo/startseitenbild'
import type { UnsplashFoto } from '@/lib/travel-images/foto'
import { bildMitNachweis, freigegebenerNachweis } from '@/lib/trips/organisieren/bildnachweise'

const ZUSAGEN = ['Flug, Unterkunft und Tage in einem Plan', 'Einreise für jede reisende Person im Blick', 'Buchungen bestätigst du selbst']

/**
 * Das Bild des Heroes ist ein Unsplash-Foto (Preview/Development mit Zugang, sonst nie) oder, still und ohne sichtbares
 * Abzeichen, die freigegebene Illustration. Die Nennung steht nur im ⓘ unten rechts im Bild.
 */
export function HomeHero({ foto = null }: { foto?: UnsplashFoto | null }) {
  const fotoNachweis = foto ? bildMitNachweis(foto.src, foto).nachweis : null
  const rueckfallNachweis = freigegebenerNachweis(STARTSEITENBILD.pfad)
  return (
    <section className="px-3 pt-3 sm:px-5 sm:pt-5" aria-labelledby="start-titel">
      <Ortsbildgruppe>
      <div className="hs-hero mx-auto max-w-[1450px]">
        <div className="hs-hero-bild">
          <Ortsbild
            foto={foto}
            groesse="gross"
            prioritaet
            rueckfall={{ src: STARTSEITENBILD.pfad, alt: STARTSEITENBILD.alt }}
            sizes="(min-width: 1536px) 1450px, 100vw"
            className="object-cover object-[70%_50%] lg:object-center"
          />
        </div>
        <div className="hs-hero-verlauf" aria-hidden="true" />
        <div className="hs-hero-inhalt min-w-0 px-5 pb-14 sm:px-10 sm:pb-16 lg:min-h-[640px] lg:px-16 lg:pb-24">
          <div className="hs-hero-text max-w-[52rem]">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-citrus-400">
              Eine Reise. Ein Zusammenhang.
            </p>
            <h1
              id="start-titel"
              className="mt-4 hyphens-manual text-[min(2.125rem,9.2vw)] font-semibold leading-[1.06] tracking-[-0.045em] text-balance text-white [overflow-wrap:normal] sm:text-5xl lg:text-[3.75rem]"
            >
              {FINAL_HOMEPAGE_H1}
            </h1>
            <p className="mt-4 max-w-xl text-[0.9375rem] leading-6 text-white/90 sm:mt-5 sm:text-base sm:leading-7">{FINAL_HOMEPAGE_DEFINITION}</p>
            <div className="hs-suchkarte">
              <StartzielForm />
            </div>
            <p className="mt-3 text-sm leading-6 text-white/90 sm:mt-4">Ohne Konto starten. Du siehst deinen Entwurf, bevor etwas gespeichert wird.</p>
            <ul className="hs-chips">
              {ZUSAGEN.map((text) => (
                <li key={text} className="hs-chip">
                  <span className="hs-chip-haken">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <OrtsbildNachweis foto={fotoNachweis} rueckfall={rueckfallNachweis} ecke="unten-rechts" richtung="oben" />
      </div>
      </Ortsbildgruppe>
    </section>
  )
}
