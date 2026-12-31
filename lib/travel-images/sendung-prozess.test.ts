import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { budgetAnschliessen, type BudgetUrteil } from './budget'
import { gemeinsamesBudgetDoppelgaenger } from './budget-doppelgaenger'
import { unsplashOrtsfoto, unsplashVerwendungMelden } from './unsplash'
import { SCHLUESSEL, antwort, treffer, zermattOrt } from './unsplash-testhilfen'

// Echte unabhängige Node-Prozesse. Nur der Elternprozess besitzt den synthetischen
// Speicher. Ein beendeter Suchprozess kann dessen Zustand nicht aufräumen.
type Auftrag = 'mischlast' | 'abbruch' | 'gesperrt'
type Nachricht = { art: 'freigabe' | 'suche' | 'meldung' } | { art: 'abschluss'; kennung: string }

async function kind(auftrag: Auftrag) {
  async function frage(nachricht: Nachricht) {
    const rueckgabe = once(process, 'message')
    process.send!(nachricht)
    return (await rueckgabe)[0]
  }
  budgetAnschliessen({
    freigeben: async () => await frage({ art: 'freigabe' }) as BudgetUrteil,
    async sendungSchliessen(kennung) {
      if (!await frage({ art: 'abschluss', kennung })) throw new Error('Abschluss abgelehnt')
    },
  })
  let nr = 0
  globalThis.fetch = async eingabe => {
    const meldung = new URL(String(eingabe)).pathname.endsWith('/download')
    await frage({ art: meldung ? 'meldung' : 'suche' })
    if (auftrag === 'abbruch') process.exit(23)
    if (meldung) return new Response('{}')
    const id = 'FotoTest' + ++nr
    return antwort([treffer({ id, links: { download_location: `https://api.unsplash.com/photos/${id}/download` } })])
  }
  const umgebung = { VERCEL_ENV: 'preview', UNSPLASH_ACCESS_KEY: SCHLUESSEL }
  for (let i = 1; i <= (auftrag === 'mischlast' ? 10 : 1); i++) {
    const e = await unsplashOrtsfoto(`geonames:${i}`, 'CH', { umgebung, lesen: async () => ({ art: 'ort', ort: zermattOrt }) })
    if (auftrag === 'gesperrt') {
      assert.deepEqual(e, { art: 'nicht-verfuegbar', grund: 'limit' })
      return
    }
    assert.ok(e.art === 'foto' && e.foto.meldung)
    assert.equal(await unsplashVerwendungMelden(e.foto.meldung, { umgebung }), 'gemeldet')
  }
}

function gemeinsamerSpeicher() {
  const port = gemeinsamesBudgetDoppelgaenger()
  const abschluesse = new Set<string>()
  const aufrufe = { suche: 0, meldung: 0 }
  async function ausfuehren(auftrag: Auftrag) {
    const prozess = fork(fileURLToPath(import.meta.url), [auftrag], {
      execArgv: ['--import', './scripts/server-only-test-register.mjs', '--import', 'tsx'],
      env: { NODE_ENV: 'test', PATH: process.env.PATH, TMPDIR: process.env.TMPDIR },
      timeout: 30_000,
    })
    prozess.on('message', async (nachricht: Nachricht) => {
      if (nachricht.art === 'freigabe') return prozess.send(await port.freigeben())
      if (nachricht.art === 'abschluss') {
        try {
          await port.sendungSchliessen(nachricht.kennung)
          abschluesse.add(nachricht.kennung)
        } catch {
          return prozess.send(false)
        }
      } else {
        aufrufe[nachricht.art]++
      }
      prozess.send(true)
    })
    const [code] = await once(prozess, 'exit')
    assert.equal(code, auftrag === 'abbruch' ? 23 : 0)
  }
  return { port, abschluesse, aufrufe, ausfuehren }
}

if (process.send && ['mischlast', 'abbruch', 'gesperrt'].includes(process.argv[2] ?? '')) {
  void kind(process.argv[2] as Auftrag).then(() => process.disconnect())
} else {
  test('Zwei Prozesse teilen 40 Reservierungen für Suche und Meldung, ein dritter bleibt gesperrt', async () => {
    const s = gemeinsamerSpeicher()
    await s.ausfuehren('mischlast')
    await s.ausfuehren('mischlast')
    await s.ausfuehren('gesperrt')
    assert.equal(s.port.reserviert(), 40)
    assert.equal(s.abschluesse.size, 40)
    assert.deepEqual(s.aufrufe, { suche: 20, meldung: 20 })
    assert.equal(s.port.abgelehnt(), 1)
  })

  test('Prozessende nach Sendebeginn: neuer Prozess bleibt gesperrt, keine automatische Wiederaufnahme', async () => {
    const s = gemeinsamerSpeicher()
    await s.ausfuehren('abbruch')
    await s.ausfuehren('gesperrt')
    assert.equal(s.port.reserviert(), 1)
    assert.equal(s.abschluesse.size, 0)
    assert.deepEqual(s.aufrufe, { suche: 1, meldung: 0 })
    assert.equal(s.port.abgelehnt(), 1)
  })
}
