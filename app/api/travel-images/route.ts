import { ohneServerfreigabe } from '@/lib/privacy/privacybee-cmp/dienste'
import { providerOpsIstProduction, providerOpsRateKennungAus } from '@/lib/provider-ops'
import type { FotoAntwort } from '@/lib/travel-images/foto'
import { ortFuerFotoLesen } from '@/lib/travel-images/ort-lesen'
import { cityPhotoQuery } from '@/lib/travel-images/query'
import { unsplashOrtsfoto } from '@/lib/travel-images/unsplash'

// Ortsfoto zu einer belegten Orts-Kennung (GeoNames) und ihrem Land.
//
// Unsplash ist die einzige Fotoquelle (Preview/Development; Production bleibt hart aus). Gibt es kein passendes Foto
// oder ist Unsplash nicht erreichbar, antwortet der Weg mit `photo: null`, und die Anzeige zeigt das neutrale
// Jetnity-Motiv: nie ein anderes Ortsfoto, nie eine Illustration. Der Client sendet nie einen Namen, der gesucht wird:
// Namen und Land der Suche kommen aus `public.places` zur Kennung. Die Antwort sagt mit `grund`, ob es kein Foto gibt
// oder ob der Weg gerade nicht verfügbar ist (eine leere Antwort ist kein Fehler).

const LANG = 'public, max-age=3600, s-maxage=86400'
const KURZ = 'public, max-age=30, s-maxage=60'
// Production speichert die Antwort nicht im gemeinsamen Cache. Sonst bliebe ein Foto
// nach dem Ausschalten bis zu einem Tag sichtbar. Der Schalter selbst braucht keinen
// neuen Build: er ist serverseitig und wird bei jeder Anfrage gelesen.
const PRODUCTION = 'private, no-store'

function antwort(inhalt: FotoAntwort, cacheControl: string, status = 200): Response {
  const cache = providerOpsIstProduction(process.env.VERCEL_ENV) ? PRODUCTION : cacheControl
  return Response.json(inhalt, { status, headers: { 'Cache-Control': cache } })
}

export async function GET(request: Request) {
  const params = cityPhotoQuery(new URL(request.url).searchParams)
  if (!params) return antwort({ photo: null, grund: 'ungueltig' }, 'no-store', 400)

  if (ohneServerfreigabe('unsplash')) return antwort({ photo: null, grund: 'kein-foto' }, 'no-store')
  const unsplash = await unsplashOrtsfoto(params.place, params.country, {
    lesen: ortFuerFotoLesen,
    client: providerOpsRateKennungAus(request.headers),
  })
  if (unsplash.art === 'foto') return antwort({ photo: unsplash.foto }, LANG)

  // «aus» (Production, kein Zugang) ist ein dauerhafter Zustand; ein Fehler oder das Limit des Anbieters nicht.
  const vorlaeufig = unsplash.art === 'nicht-verfuegbar' && unsplash.grund !== 'aus'
  return antwort({ photo: null, grund: vorlaeufig ? 'nicht-verfuegbar' : 'kein-foto' }, KURZ)
}
