import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { after, afterEach, test } from 'node:test'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'

const laden = createRequire(import.meta.url)
laden.extensions['.css'] = () => {} // Next verarbeitet CSS unabhängig von der serverseitigen Routenauswahl.
laden('../supabase/server')
const server = laden.cache[laden.resolve('../supabase/server')]!
const original = server.exports
const url = 'NEXT_PUBLIC_SUPABASE_URL'
const schluessel = 'NEXT_PUBLIC_SUPABASE_ANON_KEY'
const ursprung = [process.env[url], process.env[schluessel]]
function konfiguration(adresse?: string, anonym?: string) {
  for (const [name, wert] of [[url, adresse], [schluessel, anonym]] as const) {
    if (wert === undefined) delete process.env[name]
    else process.env[name] = wert
  }
}

afterEach(() => {
  konfiguration(...ursprung)
})
after(() => { server.exports = original })

type Element = ReactElement<Record<string, unknown>>
function elemente(knoten: ReactNode): Element[] {
  return Children.toArray(knoten).flatMap((kind) => isValidElement<Record<string, unknown>>(kind)
    ? [kind, ...elemente(kind.props.children as ReactNode)]
    : [])
}
function finde(baum: Element[], name: string) {
  return baum.find((el) => typeof el.type === 'function' && el.type.name === name)
}
type Sitzung = 'gast' | 'konto' | 'fehler' | 'sitzungsfehler' | 'unklar' | 'ausnahme'
let aufrufe = 0
let stand: Sitzung

function backend(neu: Sitzung) {
  aufrufe = 0
  stand = neu
}

server.exports = {
  ...original,
  async createServerComponentClient() {
    aufrufe++
    if (!process.env[url] || !process.env[schluessel]) throw Error('Client ohne Konfiguration initialisiert')
    if (stand === 'ausnahme') throw Error('Synthetischer Initialisierungsfehler')
    const user = stand === 'konto' ? { id: 'synthetisches-konto' } : null
    return {
      auth: {
        getSession: async () => ({
          data: { session: stand === 'gast' || stand === 'sitzungsfehler' ? null : {} },
          error: stand === 'sitzungsfehler' ? { message: 'Testfehler' } : null,
        }),
        getUser: async () => ({
          data: { user },
          error: stand === 'fehler' ? { message: 'Testfehler' } : null,
        }),
      },
    }
  },
}

async function seite(route: 'reisen' | 'planen', parameter: Record<string, string | string[]> = {}) {
  const modul = laden(`../../app/(public)/${route}/page.tsx`)
  return elemente(await modul.default({ searchParams: Promise.resolve(parameter) }))
}

for (const [fall, adresse, anonym] of [
  ['beide fehlen', undefined, undefined], ['URL fehlt', undefined, 'test'], ['Schlüssel fehlt', 'https://test.invalid', undefined],
] as const) {
  for (const route of ['reisen', 'planen'] as const) {
    test(`${route}, ${fall}: lokaler Einstieg ohne Clientinitialisierung`, async () => {
      konfiguration(adresse, anonym)
      backend('ausnahme')
      const baum = await seite(route, { idee: 'Mit dem Zug', ziel: 'Teststadt' })
      assert.equal(aufrufe, 0)
      if (route === 'reisen') {
        assert.ok(finde(baum, 'GastReisen')?.props.nurLokal)
        assert.ok(!finde(baum, 'KontoReisen'))
      } else {
        assert.ok(finde(baum, 'PlanenCreateGate'))
        const formular = finde(baum, 'TripPlanner')?.props
        assert.equal(formular?.nurLokal, true)
        assert.equal(formular.initialIdea, 'Mit dem Zug')
        assert.equal(formular.initialDestination, 'Teststadt')
      }
    })
  }
}

for (const stand of ['gast', 'konto', 'fehler', 'sitzungsfehler', 'unklar', 'ausnahme'] as const) {
  test(`Konfiguriert: ${stand} auf beiden Einstiegen`, async () => {
    konfiguration('https://test.invalid', 'test')
    backend(stand)
    const liste = await seite('reisen')
    const plan = await seite('planen')
    assert.equal(aufrufe, 2)
    assert.equal(Boolean(finde(liste, 'KontoReisen')), stand === 'konto')
    assert.equal(Boolean(finde(liste, 'GastReisen')), stand === 'gast')
    const gate = finde(plan, 'PlanenCreateGate')
    if (stand === 'konto' || stand === 'gast') {
      assert.equal(gate?.props.angemeldet, stand === 'konto')
      assert.ok(finde(plan, 'TripPlanner'))
    } else {
      assert.ok(!gate)
      assert.ok(!finde(plan, 'TripPlanner'))
      assert.ok(finde(plan, 'EinstiegHinweis'))
      assert.ok(finde(liste, 'EinstiegHinweis'))
    }
  })
}

test('Ziel und Mehrzielroute bleiben bei fehlender Bestätigung wiederholbar', async () => {
  konfiguration()
  backend('ausnahme')
  for (const parameter of [{ zielId: 'geonames:1' }, { zielIds: ['geonames:1', 'geonames:2'] }] as Record<string, string | string[]>[]) {
    const baum = await seite('planen', parameter)
    assert.equal(finde(baum, 'RouteZielHandoffFehler')?.props.wiederholen, true)
    assert.ok(!finde(baum, 'TripPlanner'))
  }
  assert.equal(aufrufe, 0)
})
