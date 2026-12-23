import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import FlugSuche from '@/components/trips/FlugSuche'
import HotelBereich from '@/components/trips/HotelBereich'
import { beispielreise } from '@/lib/reiseaenderung/fixtures/reise'

const KAYAK_KUNDENWEG = [
  'KAYAK · Testvorschau',
  'nicht buchbar',
  'Testangebote ansehen',
  'Weitere Flugsuche öffnen',
  'Gegenden und weitere Unterkunftssuche öffnen',
  'Der passende Flug für deine Reise.',
  'Ein guter Ort zum Ankommen.',
]

describe('KAYAK-Testvorschau ist aus dem Kundenweg entfernt', () => {
  test('die Vorschau-Komponenten sind nicht mehr vorhanden', () => {
    assert.equal(existsSync(new URL('../../components/trips/kayak/KayakFlights.tsx', import.meta.url)), false)
    assert.equal(existsSync(new URL('../../components/trips/kayak/KayakHotels.tsx', import.meta.url)), false)
    assert.equal(existsSync(new URL('../../components/trips/kayak/PreviewShared.tsx', import.meta.url)), false)
  })

  test('Flug- und Hotelsuche binden die Testvorschau nicht mehr ein', () => {
    const flug = readFileSync(new URL('../../components/trips/FlugSuche.tsx', import.meta.url), 'utf8')
    const hotel = readFileSync(new URL('../../components/trips/HotelBereich.tsx', import.meta.url), 'utf8')
    assert.doesNotMatch(flug, /kayak|Kayak|PreviewShared|ExistingSearch/)
    assert.doesNotMatch(hotel, /kayak|Kayak|PreviewShared|ExistingSearch/)
    assert.match(flug, /fetch\('\/api\/flights\/search'/)
    assert.match(hotel, /fetch\('\/api\/hotels\/search'/)
  })

  test('der Kundenpfad verdrahtet die verbleibende Sandbox-Route nicht', () => {
    const kundenDateien = [
      '../../components/trips/FlugSuche.tsx',
      '../../components/trips/HotelBereich.tsx',
      '../../components/trips/GastArbeitsbereich.tsx',
      '../../components/trips/KontoArbeitsbereich.tsx',
      '../../components/trips/TripWorkspace.tsx',
      '../../app/(public)/reisen/[tripId]/page.tsx',
    ]
    for (const datei of kundenDateien) {
      const quelle = readFileSync(new URL(datei, import.meta.url), 'utf8')
      assert.doesNotMatch(quelle, /api\/kayak\/preview|providers\/kayak|KayakFlights|KayakHotels|PreviewShared/)
    }
    const sandbox = readFileSync(new URL('../../app/api/kayak/preview/route.ts', import.meta.url), 'utf8')
    assert.match(sandbox, /kayakPreviewRequest/)
    const sandboxHandler = readFileSync(new URL('../../lib/providers/kayak/route.ts', import.meta.url), 'utf8')
    assert.match(sandboxHandler, /KAYAK_SANDBOX_ENABLED !== 'true'/)
  })

  test('die sichtbare Flug- und Unterkunftssuche zeigt die reguläre Suche ohne Beispieldaten', () => {
    const reise = beispielreise()
    const flug = renderToStaticMarkup(createElement(FlugSuche, {
      reise,
      tagId: reise.days[0]?.id ?? null,
      onUebernehmen: async () => null,
    }))
    const hotel = renderToStaticMarkup(createElement(HotelBereich, { reise }))
    for (const text of KAYAK_KUNDENWEG) {
      assert.equal(flug.includes(text), false, text)
      assert.equal(hotel.includes(text), false, text)
    }
    assert.match(flug, /Flüge suchen/)
    assert.match(hotel, /Unterkunft/)
    assert.match(hotel, /2 Nächte/)
  })
})
