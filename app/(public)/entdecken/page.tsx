import { ohneServerfreigabe } from '@/lib/privacy/privacybee-cmp/dienste'
import type { Metadata } from 'next'
import InspirationExplorer from '@/components/inspiration/explorer-1/InspirationExplorer'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { entdeckerParams } from '@/lib/inspiration/explorer-1/katalog'
import { publicInspiration } from '@/lib/inspiration/cms-public-server'
import { leseOptionalRequestParam, type PageRequestParam } from '@/lib/next/request-api'
import { oeffentlicheMetadataOrigin } from '@/lib/seo/oeffentliche-metadata'
import { seitenfotos } from '@/lib/travel-images/seiten'

const beschreibung = 'Ausgewählte Reiseideen zum Anpassen: Nimm eine Idee und mach in der Planung deine eigene Reise daraus.'
const canonical = new URL('/entdecken', oeffentlicheMetadataOrigin()).href
export const metadata: Metadata = {
  title: 'Reiseideen entdecken',
  description: beschreibung,
  alternates: { canonical },
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  openGraph: { title: 'Reiseideen entdecken – Jetnity', description: beschreibung, url: canonical },
  twitter: { title: 'Reiseideen entdecken – Jetnity', description: beschreibung },
}

export default async function EntdeckenSeite({ searchParams }: {
  searchParams?: PageRequestParam<Record<string, string | string[] | undefined>>
}) {
  const [query, inspiration] = await Promise.all([leseOptionalRequestParam(searchParams), publicInspiration()])
  const initial = entdeckerParams(query ?? {})
  const fotos = ohneServerfreigabe('unsplash') ? {} : Object.fromEntries(await seitenfotos(inspiration.ziele.map((ziel) => ({ schluessel: ziel.zielId, place: ziel.zielId }))))
  return (
    <main className={`${SEITENBREITE} pb-16 pt-8 text-foreground sm:pb-24 sm:pt-12`}>
      <h1 className="text-display text-foreground">Wohin soll es gehen?</h1>
      <p className="mb-8 mt-2 max-w-prose text-body text-muted-foreground">Nimm eine Idee und mach in der Planung deine eigene Reise daraus.</p>
      <InspirationExplorer initial={initial} ziele={inspiration.ziele} status={inspiration.status} fotos={fotos} />
    </main>
  )
}
