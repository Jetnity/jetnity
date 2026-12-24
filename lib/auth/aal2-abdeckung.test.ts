// Kein Server-Einstieg darf den zweiten Faktor vergessen. Teil 1 ruft die Lesewege
// wirklich auf, Teil 2 hält fest, wer eine Sitzung öffnet und wer sie prüft.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, describe, mock, test } from 'node:test'

const ADRESSE = 'http://127.0.0.1:1'
const FAKTOR = { id: 'f1', factor_type: 'totp', status: 'verified', created_at: '2026-12-01T00:00:00Z' }
const KONTO = '11111111-1111-4111-8111-111111111111'
const UMGEBUNG = {
  NEXT_PUBLIC_SUPABASE_URL: ADRESSE, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'platzhalter',
  JETNITY_UI_AUDIT: '1', NODE_ENV: 'test',
  // Der Nachweis ist unter dieser Adresse nie lesbar: Die Pflicht hält, auch ohne Anker.
  JETNITY_MFA_AAL2_ENFORCEMENT: '',
}
const umgebung = process.env as Record<string, string | undefined>
const vorher = Object.fromEntries(Object.keys(UMGEBUNG).map((name) => [name, umgebung[name]]))

let aal: 'aal1' | 'aal2' = 'aal1'
let nutzerAbfragen = 0
let datenzugriffe: string[] = []

/** Antwortet auf jede Abfragekette mit einer leeren, fehlerfreien Liste. */
function kette(): unknown {
  return new Proxy(() => undefined, {
    get: (_ziel, name) =>
      name === 'then'
        ? (fertig: (wert: unknown) => void) => fertig({ data: [], error: null, status: 200 })
        : () => kette(),
  })
}

const client = async () => ({
  auth: {
    getUser: async () => {
      nutzerAbfragen += 1
      return { data: { user: { id: KONTO, factors: [FAKTOR], user_metadata: {} } }, error: null }
    },
    updateUser: async () => { datenzugriffe.push('updateUser'); return { data: { user: { id: KONTO } }, error: null } },
    mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: aal, nextLevel: 'aal2' }, error: null }) },
  },
  from: (tabelle: string) => { datenzugriffe.push(tabelle); return kette() },
  rpc: (name: string) => { datenzugriffe.push(name); return kette() },
})

type Leser = { name: string; ziel: string; lesen: () => Promise<{ gesperrt: boolean }> }
let leser: Leser[] = []

before(async () => {
  mock.module('@/lib/supabase/server', {
    namedExports: {
      createServerComponentClient: client, createServerActionClient: client, createRouteHandlerClient: client,
      getServerSupabaseUrl: () => umgebung.NEXT_PUBLIC_SUPABASE_URL,
    },
  })
  Object.assign(umgebung, UMGEBUNG)
  const [trips, sammlung, besuche, buchungen, registry, wetter, sprache] = await Promise.all([
    import('@/lib/trips/daten'), import('@/lib/trips/reisen-sammlung-daten'), import('@/lib/account/besuche-daten'),
    import('@/lib/account/buchungen-daten'), import('@/lib/traveller/account-registry-daten'),
    import('@/lib/reisewetter/global-quota-server'), import('@/lib/account/ui-einstellungen-1/server'),
  ])
  const lesung = async (antwort: Promise<{ problem: { status: number } | null }>) => ({ gesperrt: (await antwort).problem?.status === 503 })
  leser = [
    { name: 'reisenLaden', ziel: 'trips', lesen: () => lesung(trips.reisenLaden()) },
    { name: 'reiseLaden', ziel: 'trips', lesen: () => lesung(trips.reiseLaden(KONTO)) },
    { name: 'reisenSammlung', ziel: 'trips', lesen: () => lesung(sammlung.reisenSammlungAusParametern({})) },
    { name: 'besucheLaden', ziel: 'account_visits', lesen: () => lesung(besuche.besucheLaden()) },
    { name: 'registryLaden', ziel: 'account_travellers', lesen: () => lesung(registry.registryLaden()) },
    {
      name: 'buchungenFuerParameter', ziel: 'trip_items',
      lesen: async () => {
        const antwort = await buchungen.buchungenFuerParameter({})
        return { gesperrt: !antwort.ok && antwort.grund === 'lesen' && antwort.status === 503 }
      },
    },
    {
      name: 'reserveGlobalWeatherRequest', ziel: 'reisewetter_reservieren_v1',
      lesen: async () => {
        const antwort = await wetter.reserveGlobalWeatherRequest()
        return { gesperrt: !antwort.ok && antwort.status === 401 }
      },
    },
    {
      name: 'uiEinstellungenFuerAktionSpeichern', ziel: 'updateUser',
      lesen: async () => {
        const antwort = await sprache.uiEinstellungenFuerAktionSpeichern({ erwarteteBenutzerId: KONTO, sprache: 'en' })
        return { gesperrt: !antwort.ok && antwort.code === 'nicht_verfuegbar' }
      },
    },
  ]
})

after(() => {
  mock.reset()
  for (const [name, wert] of Object.entries(vorher)) {
    if (wert === undefined) delete umgebung[name]
    else umgebung[name] = wert
  }
})

beforeEach(() => {
  aal = 'aal1'
  nutzerAbfragen = 0
  datenzugriffe = []
  Object.assign(umgebung, UMGEBUNG)
})

describe('Lesewege prüfen den zweiten Faktor selbst, auch ohne Proxy davor', () => {
  test('AAL1 mit bestätigtem Faktor: kein Datenzugriff, und der Zustand ist ein Fehler statt «leer»', async () => {
    for (const { name, lesen } of leser) {
      datenzugriffe = []
      assert.equal((await lesen()).gesperrt, true, name)
      assert.deepEqual(datenzugriffe, [], name)
    }
  })

  test('AAL2: der Zugriff geht durch', async () => {
    aal = 'aal2'
    for (const { name, ziel, lesen } of leser) {
      datenzugriffe = []
      await lesen()
      assert.ok(datenzugriffe.includes(ziel), `${name}: ${datenzugriffe.join()}`)
    }
  })

  test('nicht installiert: AAL1 liest wie bisher, ohne zusätzliche Abfrage beim Auth-Server', async (t) => {
    const server = createServer((_req, res) => { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"code":"PGRST202"}') })
    await new Promise<void>((fertig) => server.listen(0, '127.0.0.1', fertig))
    t.after(() => { server.closeAllConnections(); server.close() })
    umgebung.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    for (const { name, ziel, lesen } of leser) {
      datenzugriffe = []
      nutzerAbfragen = 0
      await lesen()
      assert.ok(datenzugriffe.includes(ziel), name)
      if (ziel.startsWith('trip') || ziel.startsWith('account_')) assert.equal(nutzerAbfragen, 0, name)
    }
  })
})

// Öffnet eine Sitzung, prüft den zweiten Faktor aber nicht selbst. Jeder Eintrag
// braucht einen Grund. Wer Kontodaten liest oder schreibt, gehört nicht hierher.
const ADMIN_LAYOUT = 'requireAdminPage() im Layout der Administration'
const ADMIN_ROUTE = 'requireAdminApi() oder requireAdminPage() in jedem Aufrufer'
const OHNE_EIGENE_PRUEFUNG: Record<string, string> = {
  'app/(public)/login/page.tsx': 'Anmeldung: nur Weiterleitung und Anzeigesprache',
  'app/(public)/register/page.tsx': 'Registrierung: nur Weiterleitung',
  'app/(public)/planen/page.tsx': 'öffentliche Ortsdaten; Proxy davor',
  'app/(public)/reisen/[tripId]/page.tsx': 'nur Identität; Daten über reiseLaden() und registryLaden()',
  'app/account/page.tsx': 'nur Name und E-Mail aus der eigenen Sitzung; Proxy davor',
  'app/account/security/logout-action.ts': 'Abmelden muss immer gehen',
  'app/auth/sign-out.ts': 'Abmelden muss immer gehen',
  'app/api/flights/search/route.ts': 'öffentliche Flughafendaten; eine Reise nur über reiseLaden()',
  'app/api/readiness/at-visa/route.ts': 'öffentliche Einreiseregel ohne Kontobezug',
  'app/api/search/airports/route.ts': 'öffentliche Referenzdaten',
  'app/api/search/places/route.ts': 'öffentliche Referenzdaten',
  'lib/places/aktionen.ts': 'öffentliche Referenzdaten',
  'lib/places/lesen.ts': 'öffentliche Referenzdaten',
  'lib/route/flughafen-lesen.ts': 'öffentliche Referenzdaten',
  'lib/maps/routes-sitzung.ts': 'nur Zählschlüssel; auch Gäste dürfen',
  'lib/modell/kontingent.ts': 'nur Zählschlüssel; auch Gäste dürfen',
  'lib/trips/einstieg-sitzung.ts': 'nur Darstellung; das Schreibziel wird erneut geprüft',
  'lib/readiness/official-truth-accepted-store-trip-integration-1/database-server.ts': 'Reise zuerst über reiseLaden()',
  'lib/readiness/official-truth-ch-de-application-pilot-1/database-server.ts': 'Reise zuerst über reiseLaden()',
  'lib/readiness/official-truth-ch-de-application-pilot-1/request-server.ts': 'Reise zuerst über reiseLaden()',
  'lib/auth/wiederherstellung-anfrage.ts': 'eigene Regeln: Einlösen muss mit AAL1 gehen, Erstellen verlangt AAL2',
  'components/admin/home/AdminHealthCards.tsx': ADMIN_LAYOUT,
  'components/admin/home/AdminStatsStrip.tsx': ADMIN_LAYOUT,
  'components/admin/home/AdminTimeSeries.tsx': ADMIN_LAYOUT,
  'lib/admin/content/cms-editor-2/server.ts': 'requireAdminApi() in der Route; sonst nur veröffentlichte Inhalte',
  'lib/admin/marketing/drafts/server.ts': ADMIN_ROUTE,
  'lib/admin/provider-ops-board/runtime.ts': ADMIN_ROUTE,
  'lib/admin/system-health/runtime.ts': ADMIN_ROUTE,
  'lib/admin/kontostatus-schutz-server.ts': ADMIN_ROUTE,
  'lib/readiness/official-truth-product-v3/method/human-server.ts': ADMIN_ROUTE,
  'lib/readiness/official-truth-product-v3/runtime/guard-server.ts': ADMIN_ROUTE,
}
const EIGENE_PRUEFUNG = /\b(?:zweiterFaktorFehlt|leserOhneZweitenFaktor|sitzungAalPruefen)\(/
// Verlangt AAL2 in jedem Rollout-Zustand.
const ADMIN_PRUEFUNG = /\b(?:requireAdmin\w*|evaluateAdminAccess|adminGuard)\b/

describe('Abdeckung: jede Datei, die eine Sitzung öffnet', () => {
  const dateien = execFileSync('git', ['ls-files', '--', 'app', 'lib', 'components'], { encoding: 'utf8' })
    .split('\n').filter((datei) => /\.tsx?$/.test(datei) && !/\.test\.tsx?$/.test(datei) && datei !== 'lib/supabase/server.ts')
  const mitSitzung = dateien.filter((datei) =>
    /import\s*\{[^}]*\bcreate(?:ServerComponent|ServerAction|RouteHandler)Client\b[^}]*\}\s*from '@\/lib\/supabase\/server'/.test(readFileSync(datei, 'utf8')))

  test('prüft selbst, gehört zur Administration oder steht begründet auf der Liste', () => {
    assert.ok(mitSitzung.length > 40, `nur ${mitSitzung.length} Dateien gefunden`)
    const offen = mitSitzung.filter((datei) => {
      const text = readFileSync(datei, 'utf8')
      return !EIGENE_PRUEFUNG.test(text) && !ADMIN_PRUEFUNG.test(text) && !(datei in OHNE_EIGENE_PRUEFUNG)
    })
    assert.deepEqual(offen, [])
  })

  test('die Liste enthält nichts Veraltetes', () => {
    const veraltet = Object.keys(OHNE_EIGENE_PRUEFUNG).filter((datei) =>
      !mitSitzung.includes(datei) || EIGENE_PRUEFUNG.test(readFileSync(datei, 'utf8')))
    assert.deepEqual(veraltet, [])
  })
})
