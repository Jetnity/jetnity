import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

import type { SupabaseClient } from '@supabase/supabase-js'

import {
  KONTO_DATENEXPORT_MAX_ZEILEN,
  KONTO_DATENEXPORT_SCHEMA_VERSION,
  KONTO_DATENEXPORT_SEITE,
  KONTO_DATENEXPORT_SPALTEN,
  KONTO_DATENEXPORT_TABELLEN,
  KONTO_DATENEXPORT_VOLLSTAENDIGKEIT,
  kontoDatenexportDateiname,
  kontoDatenexportDokument,
  kontoDatenexportErzeugen,
  kontoDatenexportSpaltenliste,
} from '@/lib/account/datenexport'
import type { Database } from '@/types/supabase'
import { einstellungenText } from '@/lib/localization/einstellungen-texte'

const hier = dirname(fileURLToPath(import.meta.url))

function quelle(relativ: string) {
  return readFileSync(join(hier, relativ), 'utf8')
}

const helfer = quelle('datenexport.ts')
const route = quelle('../../app/api/account/export/route.ts')
const settings = quelle('../../components/account/ui-einstellungen-1/EinstellungenInhalt.tsx')
const settingsSeite = quelle('../../app/account/settings/page.tsx')
const loeschen = quelle('../../components/account/KontoLoeschen.tsx')
const proxy = quelle('../../proxy.ts')

const VERBOTENE_TABELLEN = [
  'security_events',
  'blocked_ips',
  'payments',
  'refunds',
  'trip_item_commercial_provenance',
  'auth.users',
]

type MockFehler = { message: string; code?: string; status?: number }

function mockClient(args: {
  zeilen?: Partial<Record<string, unknown[]>>
  fehler?: Partial<Record<string, MockFehler>>
  gesehen?: { tabelle: string; userId: string; select: string; order: string | null; von: number; bis: number }[]
  gleicheSeite?: unknown[]
}): SupabaseClient<Database> {
  const zeilen = args.zeilen ?? {}
  const fehler = args.fehler ?? {}
  const gesehen = args.gesehen

  return {
    from(tabelle: string) {
      let userId = ''
      let select = ''
      let order: string | null = null
      const kette = {
        select(spalten: string) {
          select = spalten
          return kette
        },
        eq(spalte: string, wert: string) {
          assert.equal(spalte, 'user_id')
          userId = wert
          return kette
        },
        order(spalte: string, optionen: { ascending?: boolean }) {
          order = `${spalte}.${optionen.ascending === false ? 'desc' : 'asc'}`
          return kette
        },
        range(von: number, bis: number) {
          gesehen?.push({ tabelle, userId, select, order, von, bis })
          const eintrag = fehler[tabelle]
          if (eintrag) {
            return Promise.resolve({
              data: null,
              error: { message: eintrag.message, code: eintrag.code ?? null },
              status: eintrag.status ?? 500,
            })
          }
          if (args.gleicheSeite && tabelle === 'account_visits') {
            return Promise.resolve({ data: args.gleicheSeite, error: null, status: 200 })
          }
          const alle = [...(zeilen[tabelle] ?? [])]
          if (order === 'id.asc') {
            alle.sort((links, rechts) =>
              String((links as { id?: unknown }).id).localeCompare(String((rechts as { id?: unknown }).id)),
            )
          }
          return Promise.resolve({
            data: alle.slice(von, bis + 1),
            error: null,
            status: 200,
          })
        },
      }
      return kette
    },
  } as unknown as SupabaseClient<Database>
}

describe('V1 Account Data Export 1 Vertrag', () => {
  test('Scope ist genau die freigegebene Tabellenliste', () => {
    assert.deepEqual([...KONTO_DATENEXPORT_TABELLEN], [
      'profiles',
      'account_travellers',
      'account_traveller_citizenships',
      'account_traveller_documents',
      'account_visits',
      'trips',
      'trip_stages',
      'trip_days',
      'trip_items',
      'trip_travellers',
      'trip_traveller_citizenships',
      'trip_traveller_documents',
      'trip_readiness_items',
      'saved_offers',
    ])
    for (const tabelle of KONTO_DATENEXPORT_TABELLEN) {
      assert.match(helfer, new RegExp(`\\.from\\('${tabelle}'\\)`))
    }
    for (const verboten of VERBOTENE_TABELLEN) {
      assert.equal(helfer.includes(`.from('${verboten}')`), false, verboten)
      assert.equal(route.includes(`.from('${verboten}')`), false, verboten)
    }
  })

  test('Dateiname enthält weder E-Mail noch Namen noch User-Id', () => {
    assert.equal(
      kontoDatenexportDateiname('2026-09-18T10:49:00.000Z'),
      'jetnity-account-export-2026-09-18.json',
    )
    assert.equal(kontoDatenexportDateiname('ungueltig'), 'jetnity-account-export.json')
    const name = kontoDatenexportDateiname('2026-09-18T10:49:00.000Z')
    assert.equal(name.includes('@'), false)
    assert.equal(/[A-Za-z]+ [A-Za-z]+/.test(name), false)
    assert.equal(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(name),
      false,
    )
    const dateinameFn = helfer.slice(
      helfer.indexOf('export function kontoDatenexportDateiname'),
      helfer.indexOf('export function kontoDatenexportDokument'),
    )
    assert.equal(dateinameFn.includes('email'), false)
    assert.equal(dateinameFn.includes('display_name'), false)
    assert.equal(route.includes('email'), false)
    assert.equal(route.includes('user.email'), false)
    assert.equal(route.includes('user.user_metadata'), false)
  })

  test('jeder Export-Read nutzt eine explizite Spalten-Allowlist, niemals select *', async () => {
    assert.equal(helfer.includes(".select('*')"), false)
    assert.equal(helfer.includes('.select("*")'), false)
    assert.equal(helfer.includes('.select(`*`)'), false)
    assert.doesNotMatch(helfer, /\.select\(\s*['"`]\s*\*\s*['"`]\s*\)/)
    assert.match(helfer, /export const KONTO_DATENEXPORT_SPALTEN/)
    assert.match(helfer, /A later migration must not enter/)
    assert.match(helfer, /export-contract review/)
    assert.match(helfer, /`schemaVersion` is `jetnity\.account-export\.v2`/)
    assert.deepEqual(Object.keys(KONTO_DATENEXPORT_SPALTEN), [...KONTO_DATENEXPORT_TABELLEN])

    for (const tabelle of KONTO_DATENEXPORT_TABELLEN) {
      const spalten = KONTO_DATENEXPORT_SPALTEN[tabelle]
      assert.ok(Array.isArray(spalten) && spalten.length > 0, tabelle)
      assert.equal(spalten.includes('*'), false, tabelle)
      assert.equal(new Set(spalten).size, spalten.length, `duplikat ${tabelle}`)
      assert.equal(kontoDatenexportSpaltenliste(tabelle), spalten.join(','))
      assert.equal(kontoDatenexportSpaltenliste(tabelle).includes('*'), false, tabelle)
      assert.match(helfer, new RegExp(`\\.from\\('${tabelle}'\\)[\\s\\S]{0,80}\\.select\\(spalten\\)`))
    }

    const gesehen: { tabelle: string; userId: string; select: string; order: string | null; von: number; bis: number }[] = []
    const leer = await kontoDatenexportErzeugen(
      mockClient({ gesehen }),
      '55555555-5555-5555-5555-555555555555',
    )
    assert.equal(leer.ok, true)
    assert.deepEqual(
      gesehen.map((eintrag) => eintrag.tabelle),
      [...KONTO_DATENEXPORT_TABELLEN],
    )
    for (const eintrag of gesehen) {
      assert.equal(eintrag.select, kontoDatenexportSpaltenliste(eintrag.tabelle as (typeof KONTO_DATENEXPORT_TABELLEN)[number]))
      assert.notEqual(eintrag.select, '*')
      assert.equal(eintrag.select.includes('*'), false, eintrag.tabelle)
      assert.equal(eintrag.userId, '55555555-5555-5555-5555-555555555555')
      assert.equal(eintrag.order, 'id.asc')
      assert.equal(eintrag.von, 0)
      assert.equal(eintrag.bis, KONTO_DATENEXPORT_SEITE - 1)
    }
  })

  test('Dokument hat stabile Schemaversion und generatedAt', () => {
    const leer = {} as Record<(typeof KONTO_DATENEXPORT_TABELLEN)[number], unknown[]>
    for (const tabelle of KONTO_DATENEXPORT_TABELLEN) leer[tabelle] = []
    const dokument = kontoDatenexportDokument({
      generatedAt: '2026-09-18T10:49:00.000Z',
      data: leer,
    })
    assert.equal(dokument.schemaVersion, 'jetnity.account-export.v2')
    assert.equal(dokument.schemaVersion, KONTO_DATENEXPORT_SCHEMA_VERSION)
    assert.equal(dokument.generatedAt, '2026-09-18T10:49:00.000Z')
    assert.equal(dokument.scope.completeness, KONTO_DATENEXPORT_VOLLSTAENDIGKEIT)
    assert.equal(dokument.scope.owner, 'authenticated-session')
    assert.deepEqual([...dokument.scope.tables], [...KONTO_DATENEXPORT_TABELLEN])
    for (const tabelle of KONTO_DATENEXPORT_TABELLEN) {
      assert.deepEqual(dokument.data[tabelle], [])
    }
  })

  test('leere eigene Tabellen bleiben leere Arrays, ein Tabellenfehler beendet den Export', async () => {
    const leer = await kontoDatenexportErzeugen(
      mockClient({}),
      '11111111-1111-1111-1111-111111111111',
      () => new Date('2026-09-18T10:49:00.000Z'),
    )
    assert.equal(leer.ok, true)
    if (!leer.ok) throw new Error('erwartet ok')
    assert.equal(leer.dokument.generatedAt, '2026-09-18T10:49:00.000Z')
    for (const tabelle of KONTO_DATENEXPORT_TABELLEN) {
      assert.deepEqual(leer.dokument.data[tabelle], [])
    }

    const gesehen: { tabelle: string; userId: string; select: string; order: string | null; von: number; bis: number }[] = []
    const fehl = await kontoDatenexportErzeugen(
      mockClient({
        gesehen,
        zeilen: { profiles: [{ id: 'p1' }] },
        fehler: { trips: { message: 'permission denied', status: 500 } },
      }),
      '22222222-2222-2222-2222-222222222222',
    )
    assert.equal(fehl.ok, false)
    if (fehl.ok) throw new Error('erwartet Fehler')
    assert.equal(fehl.problem.status, 500)
    assert.equal(gesehen.some((eintrag) => eintrag.tabelle === 'trips'), true)
    assert.equal(
      gesehen.every((eintrag) => eintrag.userId === '22222222-2222-2222-2222-222222222222'),
      true,
    )
    assert.equal(gesehen.some((eintrag) => eintrag.tabelle === 'trip_stages'), false)
  })

  test('Seiten werden gelesen, eine überschrittene Grenze wird nicht still abgeschnitten', async () => {
    const volleSeite = Array.from({ length: KONTO_DATENEXPORT_SEITE }, (_, i) => ({ id: `p${i}` }))
    const ok = await kontoDatenexportErzeugen(
      mockClient({
        zeilen: { account_visits: [...volleSeite, { id: 'rest' }] },
      }),
      '33333333-3333-3333-3333-333333333333',
    )
    assert.equal(ok.ok, true)
    if (!ok.ok) throw new Error('erwartet ok')
    assert.equal(ok.dokument.data.account_visits.length, KONTO_DATENEXPORT_SEITE + 1)

    const zuViel = Array.from({ length: KONTO_DATENEXPORT_MAX_ZEILEN + 1 }, (_, i) => ({ id: `x${i}` }))
    const grenze = await kontoDatenexportErzeugen(
      mockClient({ zeilen: { account_visits: zuViel } }),
      '44444444-4444-4444-4444-444444444444',
    )
    assert.equal(grenze.ok, false)
    if (grenze.ok) throw new Error('erwartet Fehler')
    assert.equal(grenze.problem.status, 500)
    assert.match(grenze.problem.message, /überschreitet die Exportgrenze/)
  })

  test('Seiten stehen auf id und wiederholen, doppeln oder verwerfen keine Kennung', async () => {
    const seite = KONTO_DATENEXPORT_SEITE
    const tausend = Array.from({ length: seite }, (_, index) => ({ id: `b${String(index).padStart(4, '0')}` }))
    const tausendUndEins = [...tausend, { id: 'b1000' }]
    const genauGrenze = Array.from({ length: KONTO_DATENEXPORT_MAX_ZEILEN }, (_, index) => ({
      id: `c${String(index).padStart(5, '0')}`,
    }))
    const gesehen: { tabelle: string; userId: string; select: string; order: string | null; von: number; bis: number }[] = []

    const voll = await kontoDatenexportErzeugen(
      mockClient({ gesehen, zeilen: { account_visits: tausend } }),
      '66666666-6666-6666-6666-666666666666',
    )
    assert.equal(voll.ok, true)
    if (!voll.ok) throw new Error('erwartet ok')
    assert.equal(voll.dokument.data.account_visits.length, seite)
    const besuche = gesehen.filter((eintrag) => eintrag.tabelle === 'account_visits')
    assert.equal(
      besuche.every(
        (eintrag) =>
          eintrag.userId === '66666666-6666-6666-6666-666666666666' && eintrag.select.includes('id'),
      ),
      true,
    )
    assert.deepEqual(
      besuche.map((eintrag) => [eintrag.von, eintrag.bis, eintrag.order]),
      [
        [0, seite - 1, 'id.asc'],
        [seite, seite * 2 - 1, 'id.asc'],
      ],
    )

    const einsMehr = await kontoDatenexportErzeugen(
      mockClient({ zeilen: { account_visits: tausendUndEins } }),
      '66666666-6666-6666-6666-666666666666',
    )
    assert.equal(einsMehr.ok, true)
    if (!einsMehr.ok) throw new Error('erwartet ok')
    assert.equal(einsMehr.dokument.data.account_visits.length, seite + 1)

    const grenze = await kontoDatenexportErzeugen(
      mockClient({ zeilen: { account_visits: genauGrenze } }),
      '77777777-7777-7777-7777-777777777777',
    )
    assert.equal(grenze.ok, true)
    if (!grenze.ok) throw new Error('erwartet ok')
    assert.equal(grenze.dokument.data.account_visits.length, KONTO_DATENEXPORT_MAX_ZEILEN)

    const ungeordnet = [{ id: 'm' }, { id: 'a' }, { id: 'z' }]
    const sortiert = await kontoDatenexportErzeugen(
      mockClient({ zeilen: { trips: ungeordnet } }),
      '88888888-8888-8888-8888-888888888888',
    )
    assert.equal(sortiert.ok, true)
    if (!sortiert.ok) throw new Error('erwartet ok')
    assert.deepEqual(
      sortiert.dokument.data.trips.map((zeile) => (zeile as { id: string }).id),
      ['a', 'm', 'z'],
    )

    const doppelt = await kontoDatenexportErzeugen(
      mockClient({
        zeilen: {
          account_visits: [...tausend, { id: tausend[3]?.id }],
        },
      }),
      '99999999-9999-9999-9999-999999999999',
    )
    assert.equal(doppelt.ok, false)
    if (doppelt.ok) throw new Error('erwartet Fehler')
    assert.match(doppelt.problem.message, /wiederholte Kennung/)

    const stillstand = await kontoDatenexportErzeugen(
      mockClient({ gleicheSeite: tausend }),
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    )
    assert.equal(stillstand.ok, false)
    if (stillstand.ok) throw new Error('erwartet Fehler')
    assert.match(stillstand.problem.message, /keine neue Seite/)

    const ohneKennung = await kontoDatenexportErzeugen(
      mockClient({ zeilen: { profiles: [{ id: 'ok' }, { id: '' }] } }),
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    )
    assert.equal(ohneKennung.ok, false)
    if (ohneKennung.ok) throw new Error('erwartet Fehler')
    assert.match(ohneKennung.problem.message, /ohne gültige Kennung/)
    assert.equal('dokument' in ohneKennung, false)
  })

  test('Route ist sessiongebunden, fail-closed und ohne Service-Role', () => {
    assert.match(route, /createRouteHandlerClient<Database>\(\)/)
    assert.match(route, /auth\.getUser\(\)/)
    assert.match(route, /if \(error \|\| !data\.user\)/)
    assert.match(route, /status: 401/)
    assert.match(route, /kontoDatenexportErzeugen\(supabase, data\.user\.id\)/)
    assert.match(route, /Cache-Control': 'no-store'/)
    assert.match(route, /Content-Type': 'application\/json; charset=utf-8'/)
    assert.match(route, /Content-Disposition': `attachment; filename="\$\{dateiname\}"`/)
    assert.match(route, /export async function GET\(/)
    assert.equal(route.includes('export async function POST'), false)
    assert.equal(route.includes('searchParams'), false)
    assert.equal(route.includes('req.url'), false)
    assert.equal(route.includes('req.json'), false)
    assert.equal(route.includes('params'), false)
    assert.equal(/user_id.*query|query.*user_id/.test(route), false)
    for (const verboten of [
      'SERVICE_ROLE',
      'service_role',
      'createAdminClient',
      'SUPABASE_SERVICE_ROLE_KEY',
      'createClient(',
    ]) {
      assert.equal(route.includes(verboten), false, verboten)
      assert.equal(helfer.includes(verboten), false, verboten)
    }
    assert.match(helfer, /import 'server-only'/)
    assert.match(helfer, /from '@\/lib\/api\/datenbank-lesen'/)
    assert.equal(helfer.includes('providerOpsInMemoryCostGuard'), false)
    assert.equal(route.includes('providerOpsInMemoryCostGuard'), false)
    assert.equal(helfer.includes('rate-limit'), false)
    assert.equal(route.includes('rate-limit'), false)
    for (const verboten of ['.insert(', '.update(', '.upsert(', '.delete(', '.rpc(']) {
      assert.equal(helfer.includes(verboten), false, verboten)
      assert.equal(route.includes(verboten), false, verboten)
    }
  })

  test('Einstellungen bieten den Export ehrlich und die Löschung getrennt an', () => {
    assert.match(settings, /KontoDatenexportAktion/)
    assert.equal(settings.includes('href="/api/account/export"'), false)
    assert.match(einstellungenText('de', 'export.scope'), /keine einzelne atomare Momentaufnahme/)
    assert.match(settings, /einstellungenText\(sprache, 'export.scope'\)/)
    assert.match(settings, /aria-labelledby="account-datenexport-title"/)
    assert.match(settings, /<h2[\s\S]*id="account-datenexport-title"/)
    assert.match(einstellungenText('de', 'export.description'), /aktuell von Jetnity gespeicherten Konto- und Reisedaten/)
    assert.match(einstellungenText('de', 'export.description'), /sensible Reise- und Reisendenangaben/)
    assert.match(settings, /einstellungenText\(sprache, 'export.description'\)/)
    assert.match(einstellungenText('de', 'export.scope'), /kein[\s\S]*vollständiger rechtlicher Datenauszug/)
    assert.match(einstellungenText('de', 'export.scope'), /keine Kontolöschung/)
    assert.match(settings, /einstellungenText\(sprache, 'export.exclusion'\)/)
    assert.match(einstellungenText('de', 'export.exclusion'), /Kontosprache.*nicht enthalten/)
    assert.equal(settings.includes('/account/delete'), false)
    assert.equal(settings.includes('DSGVO'), false)
    assert.equal(settings.includes('CH-DSG'), false)
    assert.match(settings, /KontoLoeschen/)
    assert.match(loeschen, /href="\/api\/account\/export"/)
    assert.match(settingsSeite, /loeschUmgebungErlaubt\(process\.env\.NEXT_PUBLIC_SUPABASE_URL\)/)
    assert.match(settingsSeite, /loeschungAngeboten=\{loeschungAngeboten\}/)
    assert.match(settings, /loeschungAngeboten \? <KontoLoeschen sprache=\{sprache\} \/> : null/)
    assert.equal(settings.includes('headers('), false)
    assert.match(einstellungenText('de', 'security.description'), /aktuelle Sitzung/)
    assert.match(settings, /einstellungenText\(sprache, 'security.description'\)/)
    assert.match(settings, /href="\/account\/security"/)
    assert.match(settings, /min-h-11/)
  })

  test('Merkliste saved_offers gehört zum eigenen Export und bleibt sitzungsgebunden', async () => {
    const gesehen: { tabelle: string; userId: string; select: string; order: string | null; von: number; bis: number }[] = []
    const eigene = {
      id: 'offer-1',
      user_id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      title: 'Hotel am See',
      category: 'stay',
    }
    const ok = await kontoDatenexportErzeugen(
      mockClient({
        gesehen,
        zeilen: { saved_offers: [eigene] },
      }),
      'cccccccc-cccc-cccc-cccc-cccccccccccc',
    )
    assert.equal(ok.ok, true)
    if (!ok.ok) throw new Error('erwartet ok')
    assert.deepEqual(ok.dokument.data.saved_offers, [eigene])
    const merkliste = gesehen.filter((eintrag) => eintrag.tabelle === 'saved_offers')
    assert.equal(merkliste.length > 0, true)
    assert.equal(
      merkliste.every((eintrag) => eintrag.userId === 'cccccccc-cccc-cccc-cccc-cccccccccccc'),
      true,
    )
    assert.equal(merkliste[0]?.select.includes('*'), false)
    assert.equal(merkliste[0]?.select, kontoDatenexportSpaltenliste('saved_offers'))
    assert.match(helfer, /\.from\('saved_offers'\)/)
    assert.equal(helfer.includes('service_role'), false)

    const leer = await kontoDatenexportErzeugen(
      mockClient({}),
      'dddddddd-dddd-dddd-dddd-dddddddddddd',
    )
    assert.equal(leer.ok, true)
    if (!leer.ok) throw new Error('erwartet ok')
    assert.deepEqual(leer.dokument.data.saved_offers, [])

    const fehl = await kontoDatenexportErzeugen(
      mockClient({
        fehler: { saved_offers: { message: 'permission denied', status: 500 } },
      }),
      'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
    )
    assert.equal(fehl.ok, false)
    if (fehl.ok) throw new Error('erwartet Fehler')
    assert.equal(fehl.problem.status, 500)
  })

  test('Proxy bleibt unverändert und schützt /api/account nicht anstelle der Route', () => {
    assert.match(proxy, /pathname\.startsWith\('\/account'\)/)
    assert.equal(proxy.includes("/api/account"), false)
    assert.match(proxy, /pathname\.startsWith\('\/api\/admin'\)/)
  })
})
