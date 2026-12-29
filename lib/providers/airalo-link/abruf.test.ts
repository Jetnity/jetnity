import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { airaloP2AbrufeZuruecksetzen, airaloP2FeedAbrufen, airaloP2LetzteAbrufe } from '@/lib/providers/airalo-link/abruf'
import { AIRALO_P2_SYNTHETISCHES_XML } from '@/lib/trips/airalo-p2-link/fixture'

const OFFEN = {
  VERCEL_ENV: 'preview',
  AIRALO_P2_PREVIEW: '1',
  AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso',
  AIRALO_P2_FEED_URL: 'https://www.airalo.com/products.xml',
}

describe('AIRALO-P2 Feedabruf', () => {
  test('Production und geschlossene Preview erzeugen 0 Abrufe', async () => {
    airaloP2AbrufeZuruecksetzen()
    let aufrufe = 0
    const fetchImpl = (async () => {
      aufrufe += 1
      return new Response('nope')
    }) as typeof fetch
    const production = await airaloP2FeedAbrufen({
      umgebung: { ...OFFEN, VERCEL_ENV: 'production' },
      fetchImpl,
    })
    const ohneSchutz = await airaloP2FeedAbrufen({
      umgebung: { ...OFFEN, AIRALO_P2_PREVIEW_SCHUTZ: undefined },
      fetchImpl,
    })
    assert.equal(production.diagnose, 'GESCHLOSSEN')
    assert.equal(ohneSchutz.diagnose, 'GESCHLOSSEN')
    assert.equal(aufrufe, 0)
    assert.equal(airaloP2LetzteAbrufe(), 0)
    assert.equal(production.feed, null)
  })

  test('ungültige Quelle, Redirect und Fixture bleiben kontrolliert', async () => {
    airaloP2AbrufeZuruecksetzen()
    const ungueltig = await airaloP2FeedAbrufen({
      umgebung: { ...OFFEN, AIRALO_P2_FEED_URL: 'https://evil.example/feed.xml' },
      fetchImpl: (async () => new Response('x')) as typeof fetch,
    })
    assert.equal(ungueltig.diagnose, 'QUELLE')

    const redirect = await airaloP2FeedAbrufen({
      umgebung: OFFEN,
      fetchImpl: (async () => new Response(null, { status: 302, headers: { location: 'https://evil.example/next' } })) as typeof fetch,
    })
    assert.equal(redirect.diagnose, 'WEITERLEITUNG')

    const fixture = await airaloP2FeedAbrufen({
      umgebung: OFFEN,
      fetchImpl: (async () => new Response(AIRALO_P2_SYNTHETISCHES_XML, { status: 200, headers: { 'content-type': 'application/xml' } })) as typeof fetch,
    })
    assert.equal(fixture.ok, true)
    assert.equal(fixture.quelle, 'fixture')
    assert.equal(fixture.feed?.angebote.some((angebot) => angebot.regulaer.waehrung === 'USD'), true)
  })
})

test('R203 Grössenlimit ohne Content-Length beendet den Stream sofort', async () => {
  let abgebrochen = false
  let teile = 0
  const ergebnis = await airaloP2FeedAbrufen({
    umgebung: OFFEN,
    fetchImpl: async () => new Response(new ReadableStream({
      pull(controller) {
        if (++teile > 3) throw new Error('Zu weit gelesen')
        controller.enqueue(new Uint8Array(1_000_000))
      },
      cancel() { abgebrochen = true },
    }, { highWaterMark: 0 })),
  })
  assert.equal(ergebnis.diagnose, 'GROESSE')
  assert.equal(abgebrochen, true)
  assert.equal(teile, 3)
})
