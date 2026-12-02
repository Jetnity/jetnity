#!/usr/bin/env node
// scripts/unsplash-ortsbilder/orte-server.mjs
//
// Kleiner Loopback-Ersatz für die Supabase-REST-Schnittstelle, nur für die Tabelle `places` (nur lesend).
// Er beantwortet `GET /rest/v1/places?...id=in.(geonames:…)` mit festen Testzeilen. Alles andere ist 404.
// Kein Produktionszugriff, keine Anmeldung. `next build`/`next start` bekommen diese Adresse als
// NEXT_PUBLIC_SUPABASE_URL.
//
//   node scripts/unsplash-ortsbilder/orte-server.mjs [Port=54399] [Protokoll=/tmp/unsplash-ortsbilder/orte.jsonl]

import { appendFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname } from 'node:path'

const PORT = Number(process.argv[2] ?? 54399)
const LOG = process.argv[3] ?? '/tmp/unsplash-ortsbilder/orte.jsonl'
mkdirSync(dirname(LOG), { recursive: true })

function zeile(id, name, typ, country, countryCode, region, lat, lon, keywords, featureCode) {
  return {
    id: `geonames:${id}`,
    source: 'geonames',
    source_id: String(id),
    name,
    typ,
    country,
    country_code: countryCode,
    region,
    lat,
    lon,
    iata: null,
    keywords,
    population: 280000,
    feature_code: featureCode,
  }
}

const ORTE = [
  zeile(2778067, 'Graz', 'city', 'Austria', 'AT', 'Styria', 47.0707, 15.4395, 'Gratz,Graz', 'PPLA'),
  zeile(1650535, 'Bali', 'region', 'Indonesia', 'ID', 'Bali', -8.33333, 115.16667, 'Pulau Bali', 'ADM1'),
  zeile(2267057, 'Lissabon', 'city', 'Portugal', 'PT', 'Lisbon', 38.71667, -9.13333, 'Lisbon,Lisboa', 'PPLC'),
  zeile(2657928, 'Zermatt', 'city', 'Switzerland', 'CH', 'Valais', 46.02073, 7.74913, 'Zermatt', 'PPL'),
  zeile(2759794, 'Amsterdam', 'city', 'Netherlands', 'NL', 'North Holland', 52.37403, 4.88969, 'Amsterdam', 'PPLC'),
  zeile(2761369, 'Wien', 'city', 'Austria', 'AT', 'Vienna', 48.2082, 16.3738, 'Vienna,Wien', 'PPLC'),
  zeile(1609350, 'Bangkok', 'city', 'Thailand', 'TH', 'Bangkok', 13.7563, 100.5018, 'Bangkok,Krung Thep', 'PPLC'),
  zeile(2766824, 'Salzburg', 'city', 'Austria', 'AT', 'Salzburg', 47.79941, 13.04399, 'Salzburg', 'PPLA'),
]

createServer((anfrage, antwort) => {
  const url = new URL(anfrage.url ?? '/', `http://127.0.0.1:${PORT}`)
  appendFileSync(LOG, `${JSON.stringify({ zeit: new Date().toISOString(), methode: anfrage.method, pfad: url.pathname, filter: url.searchParams.get('id') })}\n`)
  if (anfrage.method === 'GET' && url.pathname === '/rest/v1/places') {
    const filter = url.searchParams.get('id') ?? ''
    const ids = (filter.match(/^in\.\((.*)\)$/)?.[1] ?? '').split(',').map((id) => id.trim().replace(/^"|"$/g, ''))
    const zeilen = ORTE.filter((ort) => ids.includes(ort.id))
    antwort.writeHead(200, { 'content-type': 'application/json', 'content-range': `0-${Math.max(0, zeilen.length - 1)}/*` })
    antwort.end(JSON.stringify(zeilen))
    return
  }
  antwort.writeHead(404, { 'content-type': 'application/json' })
  antwort.end(JSON.stringify({ message: 'nicht vorhanden' }))
}).listen(PORT, '127.0.0.1', () => console.log(`Orte-Fixture auf http://127.0.0.1:${PORT}`))
