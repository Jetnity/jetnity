// scripts/unsplash-ortsbilder/vorsatz.mjs
//
// Vorsatz für `next start` (node --import): ersetzt NUR Aufrufe an api.unsplash.com durch feste Testdaten.
// Alles andere läuft unverändert weiter. Es wird nichts Externes angefragt, kein echter Schlüssel verwendet.
//
// Geprüft wird dabei, was die echte Route sendet: Adresse, Parameter und der Kopf `Authorization`.
// Das Protokoll (`UNSPLASH_VORSATZ_LOG`) enthält je Aufruf Suchbegriff, Parameter und das Urteil über den
// Kopf (ok / fehlt / falsch), nie den Schlüssel selbst.
//
// Der Vorsatz kennt den erwarteten Testschlüssel aus UNSPLASH_VORSATZ_SCHLUESSEL und vergleicht ihn mit dem Kopf der
// Anfrage. Die Anwendung bekommt denselben Testwert unter ihrem eigenen Variablennamen (siehe README, Abschnitt
// «Starten»). Der Name der Anwendungsvariablen steht absichtlich nur in `lib/travel-images/unsplash.ts`.
//
//   UNSPLASH_VORSATZ_SCHLUESSEL=lokal-testschluessel VERCEL_ENV=preview \
//   UNSPLASH_VORSATZ_LOG=/tmp/unsplash-ortsbilder/aufrufe.jsonl \
//   NODE_OPTIONS="--import $PWD/scripts/unsplash-ortsbilder/vorsatz.mjs" npx next start -p 3470

import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const LOG = process.env.UNSPLASH_VORSATZ_LOG ?? '/tmp/unsplash-ortsbilder/aufrufe.jsonl'
const SCHLUESSEL = process.env.UNSPLASH_VORSATZ_SCHLUESSEL ?? ''
const echtesFetch = globalThis.fetch.bind(globalThis)
let verbleibend = 50

mkdirSync(dirname(LOG), { recursive: true })

function treffer(id, abweichung = {}) {
  return {
    id,
    slug: `testbild-${id}`,
    width: 4800,
    height: 3200,
    description: null,
    alt_description: null,
    sponsorship: null,
    urls: { raw: `https://images.unsplash.com/photo-1700000000000-${id.toLowerCase()}aa11bb22cc` },
    user: { name: 'Erika Testbild', username: 'erikatestbild' },
    tags: [],
    ...abweichung,
  }
}

/** Je Suchbegriff die Treffer, die die API liefern würde. Die Namen der Fotografen sind frei erfunden. */
const ANTWORTEN = {
  'Graz Austria': [
    treffer('GrazFalsch1', { description: 'Graz, Germany', tags: [{ type: 'search', title: 'graz' }, { type: 'search', title: 'germany' }] }),
    treffer('GrazOhneOrt2', { description: 'old town street at dusk', tags: [{ type: 'search', title: 'street' }] }),
    treffer('GrazKlein3', { width: 900, height: 600, description: 'Graz skyline', tags: [{ type: 'search', title: 'graz' }] }),
    treffer('GrazGut4', {
      description: 'Uhrturm on the Schlossberg in Graz',
      alt_description: 'a clock tower on a hill',
      tags: [{ type: 'search', title: 'graz' }, { type: 'search', title: 'austria' }],
    }),
  ],
  'Bali Indonesia': [
    treffer('BaliOhneOrt1', { description: 'tropical beach with palm trees', tags: [{ type: 'search', title: 'beach' }] }),
    treffer('BaliHochformat2', { width: 3000, height: 4500, description: 'Bali temple', tags: [{ type: 'search', title: 'bali' }] }),
  ],
}

globalThis.fetch = async function fetchMitVorsatz(eingabe, optionen) {
  const adresse = new URL(typeof eingabe === 'string' ? eingabe : eingabe instanceof URL ? eingabe.href : eingabe.url)
  if (adresse.hostname !== 'api.unsplash.com') return echtesFetch(eingabe, optionen)

  const kopf = new Headers(optionen?.headers ?? (eingabe instanceof Request ? eingabe.headers : undefined))
  const auth = kopf.get('authorization')
  const urteil = !auth ? 'fehlt' : auth === `Client-ID ${SCHLUESSEL}` && SCHLUESSEL ? 'ok' : 'falsch'
  const suche = adresse.searchParams.get('query') ?? ''
  verbleibend = Math.max(0, verbleibend - 1)
  appendFileSync(
    LOG,
    `${JSON.stringify({
      zeit: new Date().toISOString(),
      pfad: adresse.pathname,
      suche,
      parameter: Object.fromEntries([...adresse.searchParams].filter(([name]) => name !== 'query')),
      authorization: urteil,
      schluesselInAdresse: SCHLUESSEL ? adresse.href.includes(SCHLUESSEL) : false,
      verbleibend,
    })}\n`,
  )
  if (urteil !== 'ok') return new Response(JSON.stringify({ errors: ['OAuth error: The access token is invalid'] }), { status: 401 })
  const ergebnisse = ANTWORTEN[suche] ?? []
  return new Response(JSON.stringify({ total: ergebnisse.length, total_pages: 1, results: ergebnisse }), {
    status: 200,
    headers: { 'content-type': 'application/json', 'x-ratelimit-limit': '50', 'x-ratelimit-remaining': String(verbleibend) },
  })
}
