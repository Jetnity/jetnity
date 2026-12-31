import { ohneServerfreigabe } from '@/lib/privacy/privacybee-cmp/dienste'
import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'

import { HomeBegleitung } from '@/components/home/HomeBegleitung'
import { HomeHero } from '@/components/home/HomeHero'
import { HomeInspiration } from '@/components/home/HomeInspiration'
import { HomeProduktfenster } from '@/components/home/HomeProduktfenster'
import { HomeUnterschied } from '@/components/home/HomeUnterschied'
import { HomeVertrauen } from '@/components/home/HomeVertrauen'
import GastCreateLink from '@/components/trips/GastCreateLink'
import { publicInspiration } from '@/lib/inspiration/cms-public-server'
import { zielHref } from '@/lib/places/auswahl'
import {
  finalHomepageJsonLd,
  finalHomepageMetadaten,
  HOMEPAGE_UEBERSCHRIFTEN,
} from '@/lib/seo/final-homepage'
import { kanonischeUrl } from '@/lib/seo/oeffentlicher-origin'
import { HERO_ZIEL_ID, TEILENBILD } from '@/lib/seo/startseitenbild'
import type { UnsplashFoto } from '@/lib/travel-images/foto'
import { seitenfotos } from '@/lib/travel-images/seiten'

const homepageMeta = finalHomepageMetadaten(kanonischeUrl('/'))
const teilenbildUrl = new URL(TEILENBILD.pfad, kanonischeUrl('/')).href

export const metadata: Metadata = {
  title: homepageMeta.title,
  description: homepageMeta.description,
  alternates: { canonical: homepageMeta.canonical },
  openGraph: {
    ...homepageMeta.openGraph,
    url: kanonischeUrl('/'),
    images: [
      {
        url: teilenbildUrl,
        type: TEILENBILD.mime,
        width: TEILENBILD.breite,
        height: TEILENBILD.hoehe,
        alt: TEILENBILD.alt,
      },
    ],
  },
  twitter: {
    ...homepageMeta.twitter,
    images: [{ url: teilenbildUrl, alt: TEILENBILD.alt }],
  },
}

export default async function HomePage() {
  const inspiration = await publicInspiration()
  // Unsplash-Fotos für Hero (zweites geeignetes Foto von Bali, damit es nicht dasselbe wie die Karte ist) und Karten.
  // Ohne Zugang (Production) bleibt die Seite statisch und zeigt still das neutrale Jetnity-Motiv.
  const fotos = ohneServerfreigabe('unsplash') ? new Map<string, UnsplashFoto>() : await seitenfotos([
    { schluessel: 'hero', place: HERO_ZIEL_ID, nr: 1 },
    ...inspiration.ziele.map((ziel) => ({ schluessel: ziel.zielId, place: ziel.zielId })),
  ])
  const inspirationsziele = inspiration.ziele.map((ziel) => ({
    name: ziel.name, country: ziel.country,
    href: zielHref({ id: ziel.zielId, name: ziel.name }, ziel.idea) ?? '/planen',
    foto: fotos.get(ziel.zielId) ?? null,
  }))
  return (
    <main data-white-mint="home" className="break-words bg-surface-75 pb-[env(safe-area-inset-bottom)] text-brand-800 [&_.sr-only]:whitespace-normal">
      <HomeHero foto={fotos.get('hero') ?? null} />
      <HomeProduktfenster />
      <HomeUnterschied />
      <HomeBegleitung />
      <HomeInspiration ziele={inspirationsziele} status={inspiration.status} />
      <HomeVertrauen />
      <section className="px-3 pb-16 pt-4 sm:px-5 sm:pb-24 sm:pt-8" aria-labelledby="abschluss-titel">
        <div className="hs-schalen-dunkel mx-auto max-w-[1450px] rounded-[28px] bg-brand-800 px-5 py-10 text-white sm:rounded-[36px] sm:px-12 sm:py-14">
          <h2
            id="abschluss-titel"
            className="max-w-3xl text-3xl font-semibold tracking-[-0.045em] text-balance sm:text-5xl"
          >
            {HOMEPAGE_UEBERSCHRIFTEN.abschluss}
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-ink-300">
            Von deiner ersten Idee bis zu Änderungen unterwegs. Jetnity bringt die passenden Möglichkeiten zusammen.
          </p>
          <GastCreateLink
            createHref="/planen"
            createLabel="Meine Reise planen"
            className="mt-6 inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full bg-citrus-400 px-6 py-3 text-sm font-semibold text-brand-800 [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          >
            <span className="min-w-0">Meine Reise planen</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </GastCreateLink>
        </div>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(finalHomepageJsonLd({ url: kanonischeUrl('/') })).replace(/</g, '\\u003c'),
        }}
      />
    </main>
  )
}
