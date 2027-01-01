import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { GET as karte } from '@/app/embed/trip-map/route'
import { GET as viator } from '@/app/embed/viator/route'
import { GET as gyg } from '@/app/embed/getyourguide/route'
import { mapPilotConfig } from '@/lib/maps/config'

const origin = 'https://jetnity.com'
function rahmen(path: string) {
  return new Request(origin + path, { headers: {
    'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'iframe', 'sec-fetch-mode': 'navigate',
  } })
}

test('Even same-origin frame requests cannot load the held activity widgets or analyzer', async () => {
  for (const response of [
    viator(rahmen('/embed/viator?name=Bangkok')),
    gyg(rahmen('/embed/getyourguide?umfang=stadt&code=PT&name=Lissabon&anzahl=12')),
  ]) {
    assert.equal(response.status, 404)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(await response.text(), '')
  }
})

test('Only a valid same-origin map frame gets the pilot configuration, never a top-level request', async t => {
  const config = {
    VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main', JETNITY_MAPS_ENABLED: 'true',
    JETNITY_MAPS_ALLOWED_ORIGIN: origin, GOOGLE_MAPS_MAP_ID: '12345678abcdef00', GOOGLE_MAPS_BROWSER_KEY: 'test-production-browser-key',
  }
  for (const [key, val] of Object.entries(config)) {
    const old = process.env[key]
    t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old })
    process.env[key] = val
  }
  assert.ok(mapPilotConfig(config, origin))
  const frame = karte(rahmen('/embed/trip-map'))
  assert.match(frame.headers.get('content-security-policy') ?? '', /frame-ancestors 'self'/)
  assert.match(await frame.text(), /test-production-browser-key/)
  const res = karte(new Request(origin + '/embed/trip-map'))
  assert.match(res.headers.get('cache-control') ?? '', /no-store/)
  const html = await res.text()
  assert.match(html, /id="map-config" type="application\/json">null</)
  assert.doesNotMatch(html, /test-production-browser-key|12345678abcdef00|https:\/\//)
})

test('Map and weather disclosures separate the two local opt-ins from advertising', () => {
  const page = readFileSync('app/(public)/privacy/page.tsx', 'utf8')
  const section = (id: string) => page.split('<Dienst id="' + id + '">')[1]?.split('</Dienst>')[0] ?? ''
  const map = section('reisekarte')
  const weather = section('reisewetter')
  for (const text of [map, weather]) {
    assert.match(text, /Zustimmung/)
    assert.match(text, /unabhängig von deiner Bannerwahl/)
    assert.match(text, /Widerruf/)
  }
  assert.match(map, /«Karte laden»/)
  assert.match(weather, /«Wetter laden»/)
  assert.match(map, /Browser Google Maps/)
  assert.match(map, /IP-Adresse, Browserdaten und den Kartenausschnitt/)
  assert.match(weather, /Anmeldung/)
  assert.match(weather, /Server [^.]*zwei Dezimalstellen [^.]*an OpenWeather/)
})

test('Image and rental entry points cannot bypass the server holds', () => {
  for (const file of ['app/(public)/page.tsx', 'app/(public)/entdecken/page.tsx',
    'components/trips/organisieren/Stadtbild.tsx', 'app/api/travel-images/route.ts', 'app/api/travel-images/verwendet/route.ts']) {
    assert.ok(readFileSync(file, 'utf8').includes("ohneServerfreigabe('unsplash')"), file)
  }
  for (const file of ['lib/providers/discovercars/search/route.ts', 'lib/saved-offers/actions.ts']) {
    const src = readFileSync(file, 'utf8')
    const gate = src.indexOf("ohneServerfreigabe('discoverCars')")
    assert.ok(gate >= 0 && gate < src.indexOf('createRentalSearch(key)'), file)
  }
})
