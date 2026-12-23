import { mapPilotConfig } from '@/lib/maps/config'
import { ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN } from '@/lib/maps/routes-kostenvertrag'
import { istPosition, type Position } from '@/lib/maps/reisekarte'
import {
  routesWegBegrenztLesen,
  routesWegContentLengthUeberschritten,
  routesWegHttpHeader,
  routesWegInhaltstypOk,
  routesWegKoerperLesen,
} from '@/lib/maps/routes-anfrage'
import { routesWegErlaubt, routesWegRateKennungAus } from '@/lib/maps/routes-rate-limit'
import { routesWegSitzungLesen } from '@/lib/maps/routes-sitzung'

const antwort = (status: number, body: object = {}, retryAfterSec?: number) =>
  Response.json(body, { status, headers: routesWegHttpHeader(status, retryAfterSec) })
const waypoint = (p: Position) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } })
type Agency = { name?: string; uri?: string }
type GoogleRoute = { distanceMeters?: number; duration?: string; polyline?: { encodedPolyline?: string }; warnings?: string[]
  legs?: { steps?: { transitDetails?: { transitLine?: { agencies?: Agency[] } } }[] }[] }

function gleichePosition(a: Position, b: Position): boolean {
  return a.lat === b.lat && a.lng === b.lng
}

export async function POST(req: Request) {
  const origin = new URL(req.url).origin
  const key = process.env.GOOGLE_MAPS_ROUTES_SERVER_KEY
  if (!key || !mapPilotConfig(process.env, origin)) return antwort(404)
  if (req.headers.get('origin') !== origin || req.headers.get('sec-fetch-site') !== 'same-origin') return antwort(403)

  const sitzung = await routesWegSitzungLesen()
  if (sitzung.art === 'ungueltig') return antwort(401)
  if (sitzung.art === 'unbestaetigt') return antwort(503)

  if (!routesWegInhaltstypOk(req.headers.get('content-type'))) return antwort(415)
  if (routesWegContentLengthUeberschritten(req.headers.get('content-length'))) return antwort(413)

  const begrenzt = await routesWegBegrenztLesen(req.body)
  if (!begrenzt.ok) return antwort(begrenzt.status)
  const gelesen = routesWegKoerperLesen(begrenzt.text)
  if (!gelesen.ok) return antwort(gelesen.status)

  const body = gelesen.wert
  if (!body || typeof body !== 'object' || !('von' in body) || !('nach' in body) || !('mode' in body)) return antwort(400)
  if (!istPosition(body.von) || !istPosition(body.nach) || !['WALK', 'TRANSIT'].includes(String(body.mode))) return antwort(400)
  if (gleichePosition(body.von, body.nach)) return antwort(400)

  const kennung = sitzung.art === 'konto' ? sitzung.kennung : routesWegRateKennungAus(req.headers)
  const erlaubt = await routesWegErlaubt(kennung)
  if (!erlaubt.ok) return antwort(429, {}, erlaubt.retryAfterSec)
  if (!ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN) return antwort(503)

  const fields = ['routes.distanceMeters', 'routes.duration', 'routes.polyline.encodedPolyline', 'routes.warnings']
  if (body.mode === 'TRANSIT') fields.push('routes.legs.steps.transitDetails.transitLine.agencies')
  try {
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(9000),
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fields.join(',') },
      body: JSON.stringify({ origin: waypoint(body.von), destination: waypoint(body.nach), travelMode: body.mode, languageCode: 'de', units: 'METRIC' }),
    })
    if (!res.ok) return antwort(res.status === 429 ? 429 : 502)
    const route: GoogleRoute | undefined = (await res.json()).routes?.[0]
    const path = route?.polyline?.encodedPolyline
    if (!path || path.length > 250000 || !Number.isFinite(route?.distanceMeters) || !/^\d+(\.\d+)?s$/.test(route?.duration ?? '')) return antwort(404)
    const agencies = new Map<string,{ name: string; url: string }>()
    for (const leg of route?.legs ?? []) for (const step of leg.steps ?? []) for (const a of step.transitDetails?.transitLine?.agencies ?? []) {
      if (a.name && a.uri && /^https?:\/\//i.test(a.uri)) agencies.set(a.uri, { name: a.name, url: a.uri })
    }
    return antwort(200, { path, meters: route?.distanceMeters, seconds: Number.parseFloat(route!.duration!), agencies: [...agencies.values()],
      warnings: (route?.warnings ?? []).filter(w => typeof w === 'string') })
  } catch { return antwort(503) }
}
