import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, test, type TestContext } from 'node:test'

import { ENTWICKLUNGS_PROJEKT_REF, PRODUKTIONS_PROJEKT_REF } from '@/lib/account/kontoloeschung-vertrag'
import { budgetAnschliessen, budgetIstAngeschlossen, type BudgetBindung, type GemeinsamesBudget } from './budget'
import { budgetBereitstellen } from './budget-datenbank'
import { unsplashProduktionsprobe } from './produktion'
import { unsplashOrtsfoto, unsplashZuruecksetzen, unsplashZustand, type OrtLesung, type OrtsfotoOptionen } from './unsplash'
import { SCHLUESSEL, antwort, netzMocken, treffer, zermattOrt } from './unsplash-testhilfen'

const KENNUNG = '00000000-0000-4000-8000-0000000000aa'

function dienstJwt(ref: string, rolle = 'service_role'): string {
  const kopf = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const nutzlast = Buffer.from(JSON.stringify({ iss: 'supabase', ref, role: rolle })).toString('base64url')
  return `${kopf}.${nutzlast}.signaturteil`
}

function produktion(zusatz: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return {
    VERCEL_ENV: 'production',
    UNSPLASH_PRODUCTION_ENABLED: '1',
    UNSPLASH_ACCESS_KEY: SCHLUESSEL,
    NEXT_PUBLIC_SUPABASE_URL: `https://${PRODUKTIONS_PROJEKT_REF}.supabase.co`,
    SUPABASE_SERVICE_ROLE_KEY: dienstJwt(PRODUKTIONS_PROJEKT_REF),
    ...zusatz,
  }
}

function probeVon(umgebung: Record<string, string | undefined>) {
  return unsplashProduktionsprobe(umgebung, umgebung.UNSPLASH_ACCESS_KEY)
}

const port: GemeinsamesBudget = {
  freigeben: async () => ({ ok: true, kennung: KENNUNG }),
  sendungSchliessen: async () => undefined,
}

const produktionsbindung: BudgetBindung = {
  umgebung: 'production',
  projekt: PRODUKTIONS_PROJEKT_REF,
  origin: `https://${PRODUKTIONS_PROJEKT_REF}.supabase.co`,
}

function produktionsport(speicher: GemeinsamesBudget = port): void {
  budgetAnschliessen(speicher, 'datenbank', produktionsbindung)
}

function optionen(umgebung: Record<string, string | undefined>): OrtsfotoOptionen {
  const lesung: OrtLesung = { art: 'ort', ort: zermattOrt }
  return { lesen: async () => lesung, client: undefined, umgebung }
}

afterEach(() => {
  unsplashZuruecksetzen()
  budgetAnschliessen(null)
})

test('Probe: fehlender Schalter, falsches Projekt, Preview, Schlüssel, Dienst und Budget bleiben zu', () => {
  const faelle: Array<[string, Record<string, string | undefined>]> = [
    ['schalter-fehlt', produktion({ UNSPLASH_PRODUCTION_ENABLED: undefined })],
    ['schalter-leer', produktion({ UNSPLASH_PRODUCTION_ENABLED: '' })],
    ['schalter-false', produktion({ UNSPLASH_PRODUCTION_ENABLED: 'false' })],
    ['schalter-yes', produktion({ UNSPLASH_PRODUCTION_ENABLED: 'yes' })],
    ['schalter-on', produktion({ UNSPLASH_PRODUCTION_ENABLED: 'on' })],
    ['schalter-2', produktion({ UNSPLASH_PRODUCTION_ENABLED: '2' })],
    ['preview', produktion({ VERCEL_ENV: 'preview' })],
    ['development', produktion({ VERCEL_ENV: 'development' })],
    ['projekt', produktion({ NEXT_PUBLIC_SUPABASE_URL: `https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co` })],
    ['projekt-port', produktion({ NEXT_PUBLIC_SUPABASE_URL: `https://${PRODUKTIONS_PROJEKT_REF}.supabase.co:8443` })],
    ['projekt-http', produktion({ NEXT_PUBLIC_SUPABASE_URL: `http://${PRODUKTIONS_PROJEKT_REF}.supabase.co` })],
    ['schluessel', produktion({ UNSPLASH_ACCESS_KEY: '' })],
    ['schluessel-kurz', produktion({ UNSPLASH_ACCESS_KEY: 'zu-kurz' })],
    ['schluessel-leerzeichen', produktion({ UNSPLASH_ACCESS_KEY: 'test schluessel mit leerzeichen' })],
    ['dienst-fehlt', produktion({ SUPABASE_SERVICE_ROLE_KEY: undefined })],
    ['dienst-klartext', produktion({ SUPABASE_SERVICE_ROLE_KEY: 'kein-echter-schluessel' })],
    ['dienst-anon', produktion({ SUPABASE_SERVICE_ROLE_KEY: dienstJwt(PRODUKTIONS_PROJEKT_REF, 'anon') })],
    ['dienst-fremdes-projekt', produktion({ SUPABASE_SERVICE_ROLE_KEY: dienstJwt(ENTWICKLUNGS_PROJEKT_REF) })],
  ]
  for (const [name, umgebung] of faelle) {
    const probe = probeVon(umgebung)
    assert.equal(probe.bereit, false, name)
    assert.equal(JSON.stringify(probe).includes(SCHLUESSEL), false, name)
    assert.equal(JSON.stringify(probe).includes('signaturteil'), false, name)
  }
  budgetAnschliessen(port, 'datenbank')
  assert.deepEqual(probeVon(produktion()), { bereit: false, grund: 'budget' })
  produktionsport()
  assert.deepEqual(probeVon(produktion()), { bereit: true })
  assert.deepEqual(probeVon(produktion({ UNSPLASH_PRODUCTION_ENABLED: 'true' })), { bereit: true })
  assert.equal(probeVon(produktion()).bereit, true)
})

test('Negative Tore rufen den Anbieter nicht auf und liefern das Motiv', async (t) => {
  const aufrufe = netzMocken(t, () => antwort([treffer()]))
  produktionsport()
  for (const umgebung of [
    produktion({ UNSPLASH_PRODUCTION_ENABLED: undefined }),
    produktion({ NEXT_PUBLIC_SUPABASE_URL: 'https://beispiel.invalid' }),
    produktion({ VERCEL_ENV: 'preview' }),
    produktion({ UNSPLASH_ACCESS_KEY: undefined }),
    produktion({ SUPABASE_SERVICE_ROLE_KEY: undefined }),
  ]) {
    assert.equal((await unsplashOrtsfoto('geonames:2657928', 'CH', optionen(umgebung))).art === 'foto', false)
  }
  budgetAnschliessen(port)
  const ohneDatenbank = probeVon(produktion())
  assert.equal(ohneDatenbank.bereit, false)
  if (!ohneDatenbank.bereit) assert.equal(ohneDatenbank.grund, 'budget')
  assert.deepEqual(unsplashZustand(produktion()), { aktiv: false, grund: 'ohne-gemeinsames-budget' })
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen(produktion())), { art: 'nicht-verfuegbar', grund: 'aus' })
  assert.equal(aufrufe.length, 0)
})

test('Aktive Sperre und offene Sendung geben keine Freigabe und senden nicht', async (t) => {
  const aufrufe = netzMocken(t, () => antwort([treffer()]))
  const gesperrt: GemeinsamesBudget = {
    freigeben: async () => ({ ok: false, retryAfterSec: 60 }),
    sendungSchliessen: async () => undefined,
  }
  produktionsport(gesperrt)
  assert.deepEqual(await unsplashOrtsfoto('geonames:2657928', 'CH', optionen(produktion())), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 0)
})

test('Abschaltung nach einer Freigabe kehrt ohne weiteren Aufruf zum Motiv zurück', async (t: TestContext) => {
  const aufrufe = netzMocken(t, () => antwort([treffer()]))
  produktionsport()
  const an = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen(produktion()))
  assert.equal(an.art, 'foto', JSON.stringify(an))
  assert.equal(aufrufe.length, 1)
  unsplashZuruecksetzen()
  const aus = await unsplashOrtsfoto('geonames:2657928', 'CH', optionen(produktion({ UNSPLASH_PRODUCTION_ENABLED: undefined })))
  assert.deepEqual(aus, { art: 'nicht-verfuegbar', grund: 'aus' })
  assert.equal(aufrufe.length, 1)
})

test('Preview und Development-Zielschutz: der Production-Schalter schliesst dort keinen Dienst an', () => {
  budgetAnschliessen(null)
  budgetBereitstellen(produktion({ VERCEL_ENV: 'preview' }))
  assert.equal(budgetIstAngeschlossen(), false)
  budgetBereitstellen(produktion({
    VERCEL_ENV: 'development',
    NEXT_PUBLIC_SUPABASE_URL: `https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co`,
    SUPABASE_SERVICE_ROLE_KEY: 'kein-echter-schluessel',
  }))
  assert.equal(budgetIstAngeschlossen(), true, 'Development bleibt am bekannten Origin, ohne Dienst-JWT')
  budgetBereitstellen(produktion({ VERCEL_ENV: 'development' }))
  assert.equal(budgetIstAngeschlossen(), false, 'Development am Production-Projekt bleibt getrennt')
})

test('Die Probe ist kein öffentlicher Weg und der Dienstschlüssel steht in keiner Route', () => {
  const route = readFileSync(join(process.cwd(), 'app/api/travel-images/route.ts'), 'utf8')
  const baum = readFileSync(join(process.cwd(), 'lib/travel-images/produktion.ts'), 'utf8')
  assert.equal(route.includes('unsplashProduktionsprobe'), false)
  assert.equal(route.includes('SUPABASE_SERVICE_ROLE_KEY'), false)
  assert.equal(route.includes('UNSPLASH_ACCESS_KEY'), false)
  assert.equal(baum.includes("import 'server-only'"), true)
  const app = readFileSync(join(process.cwd(), 'app/api/travel-images/verwendet/route.ts'), 'utf8')
  assert.equal(app.includes('unsplashProduktionsprobe'), false)
})
