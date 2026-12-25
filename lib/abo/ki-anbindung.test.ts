// Die echten Server Actions mit synthetischer Datenbank und synthetischem Modell: wer
// bei welchem Schalterstand gefragt wird, und dass ein Nein nie zu einem Aufruf führt.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, mock, test } from 'node:test'

import { aboStandSchema } from '@/lib/abo/abo-stand'
import { KI_NICHT_VERFUEGBAR, KONTO_ERFORDERLICH, anfrageFingerabdruck, kiAboZustand, kiAblehnungLesen, kiEntscheidungLesen } from '@/lib/abo/ki-anfrage'
import { fixture } from '@/scripts/direct-trip-editing-1/fixture'

const KONTO = '11111111-1111-4111-8111-111111111111'
const REISE = '22222222-2222-4222-8222-222222222222'
const NUTZUNG = '33333333-3333-4333-8333-333333333333'
const GAST = '0123456789abcdef0123456789abcdef'
const TEXT = 'Fünf ruhige Tage in Lissabon mit viel Zeit am Wasser.'
const UMGEBUNG: Record<string, string | undefined> = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:1', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'platzhalter',
  JETNITY_MODELL_AKTIV: 'true', OPENAI_API_KEY: 'platzhalter', JETNITY_MODELL_NAME: undefined, JETNITY_MODELL_AUFWAND: undefined,
  JETNITY_MFA_AAL2_ENFORCEMENT: undefined, JETNITY_KI_ABO: undefined,
}
const umgebung = process.env as Record<string, string | undefined>
const setzen = (werte: Record<string, string | undefined>) => {
  for (const [name, wert] of Object.entries(werte)) {
    if (wert === undefined) delete umgebung[name]
    else umgebung[name] = wert
  }
}
const vorher = Object.fromEntries(Object.keys(UMGEBUNG).map((name) => [name, umgebung[name]]))
const fetchVorher = globalThis.fetch

type Antwort = { data: unknown; error: { code: string; message: string } | null; status: number }
let benutzer: string | null = null
let buchungen: { name: string; argumente: Record<string, unknown> }[] = []
let modellaufrufe = 0
let antwort: Antwort
/** Antworten der Datenbank in dieser Reihenfolge, danach wieder `antwort`. */
let folge: Antwort[] = []
const erlaubt = { data: { entscheidung: 'ERLAUBT', nutzung: NUTZUNG, basis: 'gratis' }, error: null, status: 200 }

const reise = () => ({ ...fixture(), id: REISE, revision: 4 })
const sitzung = async () => ({
  auth: {
    getUser: async () => ({ data: { user: benutzer ? { id: benutzer, user_metadata: {} } : null }, error: null }),
    mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null }) },
  },
})

let aktionen: {
  vorschlag: typeof import('@/lib/reisevorschlag/aktionen')
  aenderung: typeof import('@/lib/reiseaenderung/aktionen')
  begleiter: typeof import('@/lib/reisebegleiter/aktionen')
}
const alleKi = (): [string, () => Promise<{ ok: boolean; meldung?: string }>][] => [
  ['reisevorschlag', () => aktionen.vorschlag.vorschlagErzeugen(TEXT)],
  ['reiseaenderung', () => aktionen.aenderung.aenderungErzeugen({ tripId: REISE, text: 'Bitte einen ruhigen Tag mehr.' })],
  ['reisebegleiter', () => aktionen.begleiter.begleiterFragen({ tripId: REISE, frage: 'Was fehlt in meinem Plan noch?' })],
]

before(async () => {
  mock.module('@/lib/supabase/server', { namedExports: { createServerActionClient: sitzung, createServerComponentClient: sitzung, createRouteHandlerClient: sitzung } })
  mock.module('@/lib/trips/daten', { namedExports: { reiseLaden: async () => ({ zeilen: [reise()], problem: null }) } })
  mock.module('next/headers', { namedExports: { cookies: async () => ({ get: () => ({ value: GAST }), set: () => undefined }) } })
  // Datenbank und Modell sind die einzigen Gegenstellen; beide antworten über `fetch`.
  globalThis.fetch = async (ziel, init) => {
    const url = String(ziel instanceof Request ? ziel.url : ziel)
    if (url.includes('api.openai.com')) {
      modellaufrufe += 1
      return new Response('{}', { status: 500 })
    }
    const name = url.match(/\/rest\/v1\/rpc\/(\w+)/)?.[1]
    if (name === 'modell_nutzung_abschliessen') return new Response(null, { status: 204 })
    if (name !== 'modell_kontingent_beanspruchen' && name !== 'ki_anfrage_beanspruchen') {
      return Response.json({ code: 'PGRST202', message: 'nicht installiert' }, { status: 404 })
    }
    buchungen.push({ name, argumente: JSON.parse(String(init?.body)) })
    const jetzt = folge.shift() ?? antwort
    if (jetzt.status === 0) throw new TypeError('fetch failed')
    return Response.json(jetzt.error ?? jetzt.data, { status: jetzt.status })
  }
  setzen(UMGEBUNG)
  const [vorschlag, aenderung, begleiter] = await Promise.all([
    import('@/lib/reisevorschlag/aktionen'), import('@/lib/reiseaenderung/aktionen'), import('@/lib/reisebegleiter/aktionen'),
  ])
  aktionen = { vorschlag, aenderung, begleiter }
})

after(() => {
  mock.reset()
  globalThis.fetch = fetchVorher
  setzen(vorher)
})

beforeEach(() => {
  setzen(UMGEBUNG)
  benutzer = KONTO
  buchungen = []
  modellaufrufe = 0
  antwort = erlaubt
  folge = []
})

describe('PREPARED_DISABLED: Alles läuft wie vor dem Abo-System', () => {
  test('nur ausdrückliche Werte schalten', () => {
    for (const wert of [undefined, '', '  ', 'false', '0', 'FALSE']) assert.equal(kiAboZustand(wert), 'PREPARED_DISABLED', String(wert))
    for (const wert of ['true', '1', ' True ']) assert.equal(kiAboZustand(wert), 'AKTIV', wert)
    for (const wert of ['ja', 'on', 'ture', 'aktiv', '2']) assert.equal(kiAboZustand(wert), 'BLOCKIERT', wert)
  })

  test('Konto und Gast buchen über den bisherigen Weg mit denselben Argumenten', async () => {
    antwort = { data: NUTZUNG, error: null, status: 200 }
    for (const wer of [KONTO, null]) {
      benutzer = wer
      buchungen = []
      await aktionen.vorschlag.vorschlagErzeugen(TEXT)
      assert.equal(buchungen.length, 1)
      assert.equal(buchungen[0]!.name, 'modell_kontingent_beanspruchen')
      assert.deepEqual(buchungen[0]!.argumente, { _funktion: 'reisevorschlag', _modell: 'gpt-5.6-terra', _gastkennung: GAST, ...(wer ? { _konto: wer } : {}) })
    }
    assert.equal(modellaufrufe, 2)
  })

  test('auch ein Gast ändert seine Reise wie bisher', async () => {
    antwort = { data: NUTZUNG, error: null, status: 200 }
    benutzer = null
    await aktionen.aenderung.aenderungErzeugenGast({ reise: reise(), text: 'Bitte einen ruhigen Tag mehr.' })
    assert.deepEqual(buchungen.map((b) => b.name), ['modell_kontingent_beanspruchen'])
    assert.equal(modellaufrufe, 1)
  })
})

describe('Eingeschaltet: Konto, Testkontingent, Abo', () => {
  beforeEach(() => setzen({ JETNITY_KI_ABO: 'true' }))

  test('alle drei KI-Funktionen fragen die neue Stelle und nur sie', async () => {
    for (const [funktion, stellen] of alleKi()) {
      buchungen = []
      modellaufrufe = 0
      await stellen()
      assert.equal(buchungen.length, 1, funktion)
      assert.equal(buchungen[0]!.name, 'ki_anfrage_beanspruchen')
      const { _fingerabdruck, ...rest } = buchungen[0]!.argumente
      assert.deepEqual(rest, { _funktion: funktion, _modell: 'gpt-5.6-terra', _konto: KONTO })
      assert.match(String(_fingerabdruck), /^[0-9a-f]{64}$/)
      assert.equal(modellaufrufe, 1, funktion)
    }
  })

  test('ein Gast bekommt den Hinweis auf das Konto, ohne Buchung und ohne Aufruf', async () => {
    benutzer = null
    assert.deepEqual(await aktionen.vorschlag.vorschlagErzeugen(TEXT), { ok: false, klasse: 'gesperrt', meldung: KONTO_ERFORDERLICH })
    const gast = await aktionen.aenderung.aenderungErzeugenGast({ reise: reise(), text: 'Bitte einen ruhigen Tag mehr.' })
    assert.equal(gast.ok, false)
    assert.deepEqual([buchungen.length, modellaufrufe], [0, 0])
  })

  test('jedes Nein und jede unlesbare Antwort endet ohne Modellaufruf', async () => {
    const neins: Antwort[] = [
      ...['NICHT_FREIGEGEBEN', 'KONTO_ERFORDERLICH', 'ABO_ERFORDERLICH', 'ABO_UNKLAR', 'WIEDERHOLUNG_ERSCHOEPFT', 'NEU_UND_UNBEKANNT']
        .map((entscheidung) => ({ data: { entscheidung }, error: null, status: 200 })),
      ...[null, '', NUTZUNG, true, [], {}, { entscheidung: 'ERLAUBT' }, { entscheidung: 'ERLAUBT', nutzung: 'x', basis: 'gratis' }, { entscheidung: 'ERLAUBT', nutzung: NUTZUNG }]
        .map((data) => ({ data, error: null, status: 200 })),
      { data: null, error: { code: 'PGRST202', message: 'Could not find the function' }, status: 404 },
      { data: null, error: { code: '42501', message: 'permission denied' }, status: 403 },
      { data: null, error: { code: '53400', message: 'Für heute ist die Zahl der Reisevorschläge erreicht.' }, status: 400 },
      { data: null, error: { code: '', message: 'fetch failed' }, status: 0 },
    ]
    for (const nein of neins) {
      antwort = nein
      for (const [funktion, stellen] of alleKi()) {
        const ergebnis = await stellen()
        assert.equal(ergebnis.ok, false)
        assert.ok(ergebnis.meldung && !/permission|function|fetch/.test(ergebnis.meldung), `${funktion}: ${ergebnis.meldung}`)
      }
    }
    assert.equal(modellaufrufe, 0)
  })

  test('der zweite Modellaufruf derselben Anfrage trägt denselben Fingerabdruck, eine andere Anfrage nicht', async () => {
    setzen({ JETNITY_MODELL_NAME: 'gpt-5.6-sol' })
    await aktionen.vorschlag.vorschlagErzeugen(TEXT)
    assert.deepEqual(buchungen.map((b) => b.argumente._modell), ['gpt-5.6-sol', 'gpt-5.6-terra'])
    assert.equal(new Set(buchungen.map((b) => b.argumente._fingerabdruck)).size, 1)
    await aktionen.vorschlag.vorschlagErzeugen(`${TEXT} Mit Kindern.`)
    assert.equal(new Set(buchungen.map((b) => b.argumente._fingerabdruck)).size, 2)
    assert.notEqual(await anfrageFingerabdruck(['a', REISE, 1]), await anfrageFingerabdruck(['a', REISE, 2]), 'nach einer Änderung ist dieselbe Frage eine neue')
  })

  test('eine frühere Zusage trägt nicht weiter: ein Nein vor dem zweiten Modellaufruf beendet die Anfrage', async () => {
    setzen({ JETNITY_MODELL_NAME: 'gpt-5.6-sol' })
    for (const entscheidung of ['ABO_ERFORDERLICH', 'ABO_UNKLAR', 'NICHT_FREIGEGEBEN', 'WIEDERHOLUNG_ERSCHOEPFT']) {
      const nein: Antwort = { data: { entscheidung }, error: null, status: 200 }
      folge = [erlaubt, nein]
      buchungen = []
      modellaufrufe = 0
      const ergebnis = await aktionen.vorschlag.vorschlagErzeugen(TEXT)
      assert.equal(ergebnis.ok, false)
      assert.deepEqual([buchungen.length, modellaufrufe], [2, 1], entscheidung)
      assert.deepEqual('meldung' in ergebnis && { ok: false, meldung: ergebnis.meldung }, kiEntscheidungLesen(nein.data))
    }
  })

  test('jede Entscheidung aus dem SQL-Paket hat in der Anwendung eine Antwort', () => {
    const sql = readFileSync('scripts/db/abo-ki-kontingent-1/install.sql', 'utf8')
    const neins = new Set([...sql.matchAll(/'entscheidung', '([A-Z_]+)'\)/g)].map((treffer) => treffer[1]!))
    assert.deepEqual([...neins].sort(), ['ABO_ERFORDERLICH', 'ABO_UNKLAR', 'KONTO_ERFORDERLICH', 'NICHT_FREIGEGEBEN', 'WIEDERHOLUNG_ERSCHOEPFT'])
    const meldungen = new Set([...neins].map((entscheidung) => { const g = kiEntscheidungLesen({ entscheidung }); return g.ok ? '' : g.meldung }))
    assert.equal(meldungen.size, neins.size, 'keine zwei Gründe teilen sich eine Meldung')
  })
})

test('ein unbekannter Schalterwert sperrt KI, statt sie am Kontingent vorbei zu öffnen', async () => {
  setzen({ JETNITY_KI_ABO: 'ture' })
  for (const [, stellen] of alleKi()) assert.equal((await stellen()).meldung, KI_NICHT_VERFUEGBAR)
  assert.deepEqual([buchungen.length, modellaufrufe], [0, 0])
})

describe('Selbst planen bleibt kostenlos und hängt nicht am Abo', () => {
  test('manuelle Änderungen laufen, auch wenn jede KI-Anfrage abgelehnt würde', async () => {
    for (const schalter of [undefined, 'true', 'ture']) {
      setzen({ JETNITY_KI_ABO: schalter })
      antwort = { data: null, error: { code: '42501', message: 'permission denied' }, status: 403 }
      const vorschau = await aktionen.aenderung.manuelleAenderungVorschau({ tripId: REISE, basisRevision: 4, seed: KONTO, eingabe: { title: 'Sommer am Meer' } })
      assert.equal(vorschau.ok, true)
    }
    assert.deepEqual([buchungen.length, modellaufrufe], [0, 0])
  })

  test('die Prüfung hängt an genau einer Stelle, und nur die drei KI-Wege erreichen sie', () => {
    const quellen = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'app', 'components', 'lib', 'proxy.ts'], { encoding: 'utf8' })
      .split('\n').filter((datei) => /\.tsx?$/.test(datei) && !/\.test\.tsx?$/.test(datei))
    const mit = (muster: RegExp) => quellen.filter((datei) => muster.test(readFileSync(datei, 'utf8'))).sort()
    // Die Planungsseite liest nur den Schalter, damit ihr Hinweis zum Serverentscheid passt. Entscheiden tut sie nichts.
    assert.deepEqual(mit(/from '@\/lib\/abo\//), ['app/(public)/planen/page.tsx', 'lib/modell/kontingent.ts'])
    assert.deepEqual(mit(/JETNITY_KI_ABO/), ['app/(public)/planen/page.tsx', 'lib/modell/kontingent.ts'])
    const seite = readFileSync('app/(public)/planen/page.tsx', 'utf8')
    assert.match(seite, /kontoNoetig=\{kiAboZustand\(process\.env\.JETNITY_KI_ABO\) === 'AKTIV'\}/)
    assert.doesNotMatch(readFileSync('components/trips/TripPlanner.tsx', 'utf8'), /kontoNoetig|JETNITY_KI_ABO/, 'selbst planen bleibt ohne Konto')
    const wege = ['lib/reiseaenderung/aktionen.ts', 'lib/reisebegleiter/aktionen.ts', 'lib/reisevorschlag/aktionen.ts']
    assert.deepEqual(mit(/from '@\/lib\/modell\/kontingent'/), wege)
    assert.deepEqual(mit(/import \{ modellAufrufen \} from/), wege)
    for (const datei of wege) assert.equal(readFileSync(datei, 'utf8').match(/kontingentBeanspruchen\(/g)?.length, 1, datei)
  })
})

test('der Abo-Vertrag nimmt keinen Betrag, keinen unbekannten Status und keinen verkehrten Zeitraum', () => {
  const stand = {
    anbieter: 'probe', anbieterRef: 'abo-1', konto: KONTO, status: 'aktiv',
    gueltigAb: '2026-01-01T00:00:00Z', gueltigBis: '2026-02-01T00:00:00Z', anbieterStand: '2026-01-01T00:00:01Z',
  }
  assert.equal(aboStandSchema.safeParse(stand).success, true)
  for (const falsch of [{ betrag: 900 }, { status: 'active' }, { gueltigBis: stand.gueltigAb }, { gueltigBis: undefined }, { konto: 'x' }, { anbieter: 'Mit Leerzeichen' }]) {
    assert.equal(aboStandSchema.safeParse({ ...stand, ...falsch }).success, false, JSON.stringify(falsch))
  }
})

test('was Reisende bei eingeschaltetem Schalter lesen, nennt Jetnity Pro und nie KI', async () => {
  setzen({ JETNITY_KI_ABO: 'true' })
  const sql = readFileSync('scripts/db/abo-ki-kontingent-1/install.sql', 'utf8')
  const ausDerDatenbank = [...sql.matchAll(/RAISE EXCEPTION '([^']+)'/g)].map((treffer) => treffer[1]!)
  assert.ok(ausDerDatenbank.some((meldung) => /\bKI\b/.test(meldung)), 'die Meldung des Pakets ist die, die ersetzt wird')
  const antworten: Antwort[] = [
    ...['NICHT_FREIGEGEBEN', 'KONTO_ERFORDERLICH', 'ABO_ERFORDERLICH', 'ABO_UNKLAR', 'WIEDERHOLUNG_ERSCHOEPFT', 'UNBEKANNT'].map((entscheidung) => ({ data: { entscheidung }, error: null, status: 200 })),
    { data: null, error: null, status: 200 },
    ...ausDerDatenbank.map((message) => ({ data: null, error: { code: '22023', message }, status: 400 })),
    { data: null, error: { code: '53400', message: 'Für heute ist die Zahl der Reisevorschläge erreicht.' }, status: 400 },
    { data: null, error: { code: 'PGRST202', message: 'Could not find the function' }, status: 404 },
  ]
  const gelesen: string[] = []
  for (const a of antworten) {
    antwort = a
    for (const [funktion, stellen] of alleKi()) {
      const ergebnis = await stellen()
      assert.equal(ergebnis.ok, false, funktion)
      gelesen.push(ergebnis.meldung ?? '')
    }
  }
  benutzer = null
  const gast = await aktionen.vorschlag.vorschlagErzeugen(TEXT)
  gelesen.push('meldung' in gast ? String(gast.meldung) : '')
  for (const meldung of gelesen) assert.ok(meldung && !/\bKI\b/.test(meldung), meldung)
  assert.ok(gelesen.includes(KONTO_ERFORDERLICH) && KONTO_ERFORDERLICH.startsWith('Für Jetnity Pro '))
  assert.equal(kiAblehnungLesen({ code: '53400', message: 'Diese KI-Anfrage' }), 'Diese KI-Anfrage', 'nur der Code 22023 des Pakets wird ersetzt')
})

test('der Hinweis am Planungsformular widerspricht dem Serverentscheid nicht', () => {
  const idee = readFileSync('components/trips/Reiseidee.tsx', 'utf8')
  assert.match(idee, /kontoNoetig = false/, 'ohne Angabe bleibt der bisherige Hinweis')
  assert.match(idee, /kontoNoetig \? 'Jetnity-Konto erforderlich' : 'Ohne Konto möglich'/)
  assert.doesNotMatch(idee, /\bKI\b/)
  for (const [wert, erwartet] of [[undefined, false], ['', false], ['false', false], ['ture', false], ['true', true], ['1', true]] as const) {
    assert.equal(kiAboZustand(wert) === 'AKTIV', erwartet, String(wert))
  }
})

test('eine Zusage gilt nur vollständig und ohne Unbekanntes', () => {
  assert.deepEqual(kiEntscheidungLesen(erlaubt.data), { ok: true, id: NUTZUNG })
  assert.deepEqual(kiEntscheidungLesen({ ...erlaubt.data, neu: 1 }), { ok: false, meldung: KI_NICHT_VERFUEGBAR })
})
