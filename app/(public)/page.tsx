import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'

import { HomeBegleitung } from '@/components/home/HomeBegleitung'
import { HomeHero } from '@/components/home/HomeHero'
import { HomeInspiration } from '@/components/home/HomeInspiration'
import { HomeProduktfenster } from '@/components/home/HomeProduktfenster'
import { HomeUnterschied } from '@/components/home/HomeUnterschied'
import { HomeVertrauen } from '@/components/home/HomeVertrauen'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import GastCreateLink from '@/components/trips/GastCreateLink'
import { BEISPIEL_ZIEL_ID } from '@/lib/home/beispielreise'
import { publicInspiration } from '@/lib/inspiration/cms-public-server'
import { zielHref } from '@/lib/places/auswahl'
import {
  finalHomepageJsonLd,
  finalHomepageMetadaten,
  HOMEPAGE_ABSCHLUSS,
} from '@/lib/seo/final-homepage'
import { kanonischeUrl } from '@/lib/seo/oeffentlicher-origin'
import { HERO_ZIEL_ID, TEILENBILD } from '@/lib/seo/startseitenbild'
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
  // Unsplash-Fotos für Hero, Beispiel und Karten; Hero und Beispiel nehmen ein zweites Foto ihres Ortes, damit keines
  // doppelt erscheint. Ohne Zugang (Production) bleibt die Seite statisch und zeigt still das neutrale Jetnity-Motiv.
  const fotos = await seitenfotos([
    { schluessel: 'hero', place: HERO_ZIEL_ID, nr: 1 },
    { schluessel: 'beispiel', place: BEISPIEL_ZIEL_ID, nr: 1 },
    ...inspiration.ziele.map((ziel) => ({ schluessel: ziel.zielId, place: ziel.zielId })),
  ])
  const inspirationsziele = inspiration.ziele.map((ziel) => ({
    name: ziel.name, country: ziel.country, idea: ziel.idea,
    href: zielHref({ id: ziel.zielId, name: ziel.name }, ziel.idea) ?? '/planen',
    foto: fotos.get(ziel.zielId) ?? null,
  }))
  return (
    <main className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-16 pb-16 sm:gap-24 sm:pb-24">
      <HomeHero foto={fotos.get('hero') ?? null} />
      <HomeProduktfenster foto={fotos.get('beispiel') ?? null} />
      <HomeUnterschied />
      <HomeBegleitung />
      <HomeInspiration ziele={inspirationsziele} status={inspiration.status} />
      <HomeVertrauen />
      <section aria-labelledby="abschluss-titel" className={SEITENBREITE}>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-card border border-border bg-card p-6 sm:p-8">
          <div className="min-w-0">
            <h2 id="abschluss-titel" className="text-title text-foreground">{HOMEPAGE_ABSCHLUSS.titel}</h2>
            <p className="mt-1 text-body text-muted-foreground">{HOMEPAGE_ABSCHLUSS.text}</p>
          </div>
          <GastCreateLink
            createHref="/planen"
            createLabel="Meine Reise planen"
            className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-center text-sm font-semibold text-primary-foreground hover:bg-primary/90"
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
