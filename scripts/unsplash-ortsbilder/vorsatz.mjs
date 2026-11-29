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
// Zwei Betriebsarten (`UNSPLASH_VORSATZ_MODUS`): `normal` liefert Testtreffer, `ausfall` antwortet auf jeden Aufruf mit 503
// und zeigt damit, dass bei einem Ausfall von Unsplash nichts leer oder kaputt aussieht.
//
// Auch die Meldung eines gezeigten Fotos (`GET /photos/:id/download`, Pflicht der Unsplash-API) wird beantwortet und
// protokolliert (`ping: true`, Kennung des Fotos, Urteil über den Kopf), damit die Abnahme prüfen kann, dass der Server
// sie genau einmal je Foto sendet und nur für Fotos, die der Browser tatsächlich dargestellt hat.
//
// Gemeinsames Stundenbudget (lib/travel-images/budget.ts): Jeder Aufruf von api.unsplash.com braucht eine Reservierung bei einem gemeinsamen
// Speicher. Diesen Speicher gibt es im Betrieb noch nicht. Der Vorsatz schliesst deshalb einen Zähler im Prozess an
// (40 je Stunde, atomar, weil Node einfädig ist). Das ist ein TESTDOPPELGÄNGER und kein Nachweis für Preview oder
// Production. Mit `UNSPLASH_VORSATZ_OHNE_BUDGET=1` wird nichts angeschlossen: Der echte Build muss dann ganz auf das
// neutrale Motiv zurückfallen und darf nie api.unsplash.com aufrufen (fail-closed).
//
//   UNSPLASH_VORSATZ_SCHLUESSEL=lokal-testschluessel VERCEL_ENV=preview \
//   UNSPLASH_VORSATZ_LOG=/tmp/unsplash-ortsbilder/aufrufe.jsonl \
//   NODE_OPTIONS="--import $PWD/scripts/unsplash-ortsbilder/vorsatz.mjs" npx next start -p 3470

import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const LOG = process.env.UNSPLASH_VORSATZ_LOG ?? '/tmp/unsplash-ortsbilder/aufrufe.jsonl'
const SCHLUESSEL = process.env.UNSPLASH_VORSATZ_SCHLUESSEL ?? ''
const MODUS = process.env.UNSPLASH_VORSATZ_MODUS === 'ausfall' ? 'ausfall' : 'normal'
const OHNE_BUDGET = process.env.UNSPLASH_VORSATZ_OHNE_BUDGET === '1'
const echtesFetch = globalThis.fetch.bind(globalThis)
let verbleibend = 50

if (!OHNE_BUDGET) {
  const zeiten = []
  let reserviert = 0
  globalThis[Symbol.for('jetnity.travel-images.unsplash.budget')] = {
    port: {
      async reservieren() {
        const jetzt = Date.now()
        while (zeiten.length && zeiten[0] <= jetzt - 3_600_000) zeiten.shift()
        if (zeiten.length >= 40) return { ok: false, retryAfterSec: Math.max(1, Math.ceil((zeiten[0] + 3_600_000 - jetzt) / 1000)) }
        zeiten.push(jetzt)
        reserviert += 1
        appendFileSync(LOG, `${JSON.stringify({ zeit: new Date().toISOString(), reservierung: reserviert })}\n`)
        return { ok: true }
      },
    },
  }
}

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
    links: { download_location: `https://api.unsplash.com/photos/${id}/download?ixid=ZG93bmxvYWQtJHtpZH0` },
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
    treffer('BaliGut3', { description: 'Rice terraces near Ubud, Bali', tags: [{ type: 'search', title: 'bali' }, { type: 'search', title: 'indonesia' }] }),
    treffer('BaliGut4', { description: 'Temple gate in Bali', tags: [{ type: 'search', title: 'bali' }, { type: 'search', title: 'indonesia' }] }),
  ],
  // Lissabon: nur ein Foto ohne Ortsbezug: es wird nicht gezeigt, die Karte bleibt still bei der Illustration.
  'Lissabon Portugal': [
    treffer('LissOhneOrt1', { description: 'blue tiles on a wall', tags: [{ type: 'search', title: 'tiles' }] }),
  ],
  // Zermatt: keine Treffer; Amsterdam: ein gutes Foto, dessen Bilddatei in der Abnahme absichtlich nicht ladbar ist.
  'Zermatt Switzerland': [],
  // Salzburg: ein gutes Foto, dessen Bilddatei in der Abnahme nie ladbar ist (404): Es wird nie dargestellt und nie gemeldet.
  'Salzburg Austria': [
    treffer('SalzKaputt1', { description: 'Fortress Hohensalzburg above Salzburg', tags: [{ type: 'search', title: 'salzburg' }, { type: 'search', title: 'austria' }] }),
  ],
  'Wien Austria': [],
  // Bangkok: Kopf der synthetischen Reise «thailand» der Prüfskripte aus PR A (`scripts/premium-redesign-a/`).
  'Bangkok Thailand': [
    treffer('BangkokGut1', { description: 'Temple skyline in Bangkok', tags: [{ type: 'search', title: 'bangkok' }, { type: 'search', title: 'thailand' }] }),
  ],
  'Amsterdam Netherlands': [
    treffer('AmsGut1', { description: 'Canal houses in Amsterdam', tags: [{ type: 'search', title: 'amsterdam' }, { type: 'search', title: 'netherlands' }] }),
  ],
}

globalThis.fetch = async function fetchMitVorsatz(eingabe, optionen) {
  const adresse = new URL(typeof eingabe === 'string' ? eingabe : eingabe instanceof URL ? eingabe.href : eingabe.url)
  if (adresse.hostname !== 'api.unsplash.com') return echtesFetch(eingabe, optionen)

  const kopf = new Headers(optionen?.headers ?? (eingabe instanceof Request ? eingabe.headers : undefined))
  const auth = kopf.get('authorization')
  const urteil = !auth ? 'fehlt' : auth === `Client-ID ${SCHLUESSEL}` && SCHLUESSEL ? 'ok' : 'falsch'
  const suche = adresse.searchParams.get('query') ?? ''
  const meldung = /^\/photos\/([A-Za-z0-9_-]+)\/download$/.exec(adresse.pathname)
  if (meldung) {
    appendFileSync(
      LOG,
      `${JSON.stringify({
        zeit: new Date().toISOString(),
        pfad: adresse.pathname,
        ping: true,
        foto: meldung[1],
        parameter: Object.fromEntries(adresse.searchParams),
        authorization: urteil,
        schluesselInAdresse: SCHLUESSEL ? adresse.href.includes(SCHLUESSEL) : false,
        modus: MODUS,
      })}\n`,
    )
    if (MODUS === 'ausfall') return new Response('{}', { status: 503 })
    return new Response(JSON.stringify({ url: `https://images.unsplash.com/photo-${meldung[1].toLowerCase()}` }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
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
      modus: MODUS,
    })}\n`,
  )
  if (MODUS === 'ausfall') return new Response(JSON.stringify({ errors: ['Service Unavailable'] }), { status: 503 })
  if (urteil !== 'ok') return new Response(JSON.stringify({ errors: ['OAuth error: The access token is invalid'] }), { status: 401 })
  const ergebnisse = ANTWORTEN[suche] ?? []
  return new Response(JSON.stringify({ total: ergebnisse.length, total_pages: 1, results: ergebnisse }), {
    status: 200,
    headers: { 'content-type': 'application/json', 'x-ratelimit-limit': '50', 'x-ratelimit-remaining': String(verbleibend) },
  })
}
