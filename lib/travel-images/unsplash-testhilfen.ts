import type { TestContext } from 'node:test'

import type { Ort } from '@/lib/places/domain'

// Gemeinsame Testdaten für die Tests der Unsplash-Anbindung. Alle Schlüssel sind erfundene Testwerte.

export const SCHLUESSEL = 'test-zugangsschluessel-4711-nur-fuer-tests'

export const zermattOrt: Ort = {
  id: 'geonames:2657928',
  source: 'geonames',
  sourceId: '2657928',
  name: 'Zermatt',
  sourceName: 'Zermatt',
  typ: 'city',
  country: 'Switzerland',
  countryCode: 'CH',
  region: 'Valais',
  lat: 46.02,
  lon: 7.75,
  iata: null,
  keywords: null,
  population: 5700,
  featureCode: 'PPL',
}

export const bezug = { namen: ['Zermatt'], land: 'CH' }
export const anzeige = { name: 'Zermatt', land: 'CH' }

export function treffer(abweichung: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'Dwu85P9SOIk',
    slug: 'a-mountain-with-snow-on-it-Dwu85P9SOIk',
    width: 5472,
    height: 3648,
    description: 'Matterhorn above Zermatt',
    alt_description: 'a snow covered mountain',
    sponsorship: null,
    urls: { raw: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?ixid=M3wxfGFiYw&ixlib=rb-4.0.3' },
    user: { name: 'Max Muster', username: 'maxmuster' },
    tags: [{ type: 'search', title: 'zermatt' }, { type: 'search', title: 'switzerland' }],
    ...abweichung,
  }
}

export function antwort(ergebnisse: unknown[], kopf: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ total: ergebnisse.length, results: ergebnisse }), {
    status: 200,
    headers: { 'content-type': 'application/json', ...kopf },
  })
}

export type Aufruf = { url: URL; kopf: Headers }

export function netzMocken(t: TestContext, antworten: (n: number, url: URL) => Response | Promise<Response>): Aufruf[] {
  const aufrufe: Aufruf[] = []
  t.mock.method(globalThis, 'fetch', async (eingabe: RequestInfo | URL, optionen?: RequestInit) => {
    const url = new URL(String(eingabe))
    aufrufe.push({ url, kopf: new Headers(optionen?.headers) })
    return antworten(aufrufe.length, url)
  })
  return aufrufe
}
