import { providerOpsRateKennungAus } from '@/lib/provider-ops'
import { cityPhoto } from '@/lib/travel-images/city-photo'
import type { FotoAntwort } from '@/lib/travel-images/foto'
import { ortFuerFotoLesen } from '@/lib/travel-images/ort-lesen'
import { cityPhotoQuery } from '@/lib/travel-images/query'
import { unsplashOrtsfoto } from '@/lib/travel-images/unsplash'

// Ortsfoto zu einer belegten Orts-Kennung (GeoNames) und ihrem Land.
//
// Reihenfolge: Unsplash (Preview/Development; Production bleibt hart aus) → Wikimedia Commons über die
// exakte GeoNames-Kennung (unverändert) → kein Foto. Der Client sendet nie einen Namen, der gesucht wird:
// Namen und Land der Suche kommen aus `public.places` zur Kennung. Die Antwort sagt mit `grund`, ob es
// kein Foto gibt oder ob der Weg gerade nicht verfügbar ist (eine leere Antwort ist kein Fehler).

const LANG = 'public, max-age=3600, s-maxage=86400'
const KURZ = 'public, max-age=30, s-maxage=60'

function antwort(inhalt: FotoAntwort, cacheControl: string, status = 200): Response {
  return Response.json(inhalt, { status, headers: { 'Cache-Control': cacheControl } })
}

export async function GET(request: Request) {
  const params = cityPhotoQuery(new URL(request.url).searchParams)
  if (!params) return antwort({ photo: null, grund: 'ungueltig' }, 'no-store', 400)

  const unsplash = await unsplashOrtsfoto(params.place, params.country, {
    lesen: ortFuerFotoLesen,
    client: providerOpsRateKennungAus(request.headers),
  })
  if (unsplash.art === 'foto') return antwort({ photo: unsplash.foto }, LANG)

  const commons = await cityPhoto(params.place, params.country)
  // «aus» (Production, kein Zugang) ist ein dauerhafter Zustand und darf lang gelten; ein Fehler oder
  // das Limit des Anbieters nicht, damit Unsplash nach der Erholung nicht 24 h lang verdeckt bleibt.
  const unsplashVorlaeufig = unsplash.art === 'nicht-verfuegbar' && unsplash.grund !== 'aus'
  if (commons) return antwort({ photo: commons }, unsplashVorlaeufig ? KURZ : LANG)

  return antwort({ photo: null, grund: unsplashVorlaeufig ? 'nicht-verfuegbar' : 'kein-foto' }, KURZ)
}
