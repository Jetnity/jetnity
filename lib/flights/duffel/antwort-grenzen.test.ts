import { after, describe, test } from 'node:test'
import assert from 'node:assert/strict'

import { FLUG_SUCHE_GRENZEN } from '@/lib/flights/domain'
import { duffelAdapter } from '@/lib/flights/duffel/adapter'
import { ANTWORT_GEMISCHT } from '@/lib/flights/duffel/fixtures/angebote'
import { DUFFEL_ANTWORT_GRENZEN } from '@/lib/flights/duffel/konfiguration'
import { duffelAntwortMappen } from '@/lib/flights/duffel/mapping'
import { SUCHANFRAGE } from '@/lib/flights/fixtures/optionen'
import { FlugProviderFehler } from '@/lib/flights/provider'

// Der echte fetch-Weg des Adapters, mit einem Ersatz statt Netz.
const echt = globalThis.fetch
after(() => { globalThis.fetch = echt })

function strom(teil: Uint8Array, anzahl: number) {
  const stand = { gelesen: 0, abgebrochen: false }
  const body = new ReadableStream<Uint8Array>({
    pull(steuer) {
      if (stand.gelesen >= anzahl) return steuer.close()
      stand.gelesen += 1
      steuer.enqueue(teil)
    },
    cancel() { stand.abgebrochen = true },
  }, { highWaterMark: 0 })
  return { stand, body }
}

const suchen = () => duffelAdapter('duffel_test_xxxxxxxx').suchen(SUCHANFRAGE)
const art = (erwartet: string) => (fehler: unknown) => fehler instanceof FlugProviderFehler && fehler.art === erwartet

describe('Duffel: Grenzen der Antwort', () => {
  test('eine gültige Antwort liefert dieselben Angebote wie bisher, auch in kleinen Stücken', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(ANTWORT_GEMISCHT))
    globalThis.fetch = async () => new Response(new ReadableStream({
      start(steuer) {
        for (let i = 0; i < bytes.length; i += 7) steuer.enqueue(bytes.slice(i, i + 7))
        steuer.close()
      },
    }), { status: 201 })
    const treffer = await suchen()
    assert.deepEqual(treffer.options, duffelAntwortMappen(ANTWORT_GEMISCHT).options)
    assert.equal(treffer.options.length, 3)
  })

  test('eine zu grosse Antwort wird beim Lesen abgebrochen, nicht erst danach', async () => {
    const teil = new Uint8Array(1024 * 1024).fill(32)
    const { stand, body } = strom(teil, 1000)
    globalThis.fetch = async () => new Response(body, { status: 201 })
    await assert.rejects(suchen(), art('invalid'))
    assert.equal(stand.gelesen, DUFFEL_ANTWORT_GRENZEN.maxBytes / teil.length + 1)
    assert.equal(stand.abgebrochen, true)
  })

  test('kein lesbares JSON bleibt «invalid»', async () => {
    globalThis.fetch = async () => new Response('<html>', { status: 201 })
    await assert.rejects(suchen(), art('invalid'))
  })

  test('das Zeitlimit gilt auch, wenn nur der Inhalt ausbleibt', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    let liest!: () => void
    const lesen = new Promise<void>((fertig) => { liest = fertig })
    globalThis.fetch = async (_ziel, init) => new Response(new ReadableStream({
      start(steuer) {
        init?.signal?.addEventListener('abort', () => steuer.error(new DOMException('Abbruch', 'AbortError')))
      },
      pull() { liest() },
    }, { highWaterMark: 0 }), { status: 201 })
    const suche = assert.rejects(suchen(), art('timeout'))
    await lesen
    t.mock.timers.tick(FLUG_SUCHE_GRENZEN.timeoutMs)
    await suche
  })

  test('zu viele Angebote werden abgelehnt, ohne eines zu lesen; die Obergrenze selbst bleibt gültig', () => {
    const { angebote } = DUFFEL_ANTWORT_GRENZEN
    const gueltig = ANTWORT_GEMISCHT.data.offers[0]
    assert.equal(duffelAntwortMappen({ data: { offers: Array(angebote).fill(gueltig) } }).options.length, angebote)
    let gelesen = 0
    const falle = new Proxy({}, { get() { gelesen += 1; return undefined } })
    const zuViele = duffelAntwortMappen({ data: { offers: Array(angebote + 1).fill(falle) } })
    assert.deepEqual([zuViele.invalid, zuViele.options.length, gelesen], [true, 0, 0])
  })
})
