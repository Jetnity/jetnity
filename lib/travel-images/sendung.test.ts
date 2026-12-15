import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Ortsbild } from '@/components/inspiration/Ortsbild'

import { budgetAnschliessen } from './budget'
import { gemeinsamesBudgetDoppelgaenger } from './budget-doppelgaenger'
import { unsplashFotoAus, unsplashOrtsfoto, unsplashSendungsfehler, unsplashVerwendungMelden, unsplashZuruecksetzen, type OrtsfotoErgebnis, type OrtsfotoOptionen } from './unsplash'
import { SCHLUESSEL, anzeige, antwort, bezug, netzMocken, treffer, zermattOrt } from './unsplash-testhilfen'

const umgebung = { VERCEL_ENV: 'preview', UNSPLASH_ACCESS_KEY: SCHLUESSEL }
const optionen: OrtsfotoOptionen = { umgebung, lesen: async () => ({ art: 'ort', ort: zermattOrt }) }
const suche = (nr = 1) => unsplashOrtsfoto(`geonames:${nr}`, 'CH', optionen)
const suchantwort = () => antwort([treffer({ links: { download_location: 'https://api.unsplash.com/photos/Dwu85P9SOIk/download' } })])

async function meldekennung() {
  const e = await suche()
  assert.ok(e.art === 'foto' && e.foto.meldung)
  return e.foto.meldung
}

beforeEach(() => {
  unsplashZuruecksetzen()
  budgetAnschliessen(gemeinsamesBudgetDoppelgaenger())
})
afterEach(() => {
  budgetAnschliessen(null)
  unsplashZuruecksetzen()
})

test('Meldung: Annahme bleibt gültig, dauerhafter Abschlussfehler bleibt getrennt erkennbar', async (t) => {
  const aufrufe = netzMocken(t, n => n === 1 ? suchantwort() : new Response('{}'))
  const meldung = await meldekennung()
  const port = gemeinsamesBudgetDoppelgaenger()
  const versuche: string[] = []
  budgetAnschliessen({
    ...port,
    async sendungSchliessen(kennung) {
      versuche.push(kennung)
      throw new Error('Abschluss nicht erreichbar')
    },
  })
  const status = await unsplashVerwendungMelden(meldung, { umgebung })
  assert.deepEqual(await suche(2), { art: 'nicht-verfuegbar', grund: 'limit' })
  assert.equal(aufrufe.length, 2)
  assert.equal(port.reserviert(), 1)
  assert.equal(status, 'gemeldet')
  assert.deepEqual(unsplashSendungsfehler(), { vorgang: 'meldung', phase: 'abschluss', kennungBekannt: true, angenommen: true })
  assert.equal(await unsplashVerwendungMelden(meldung, { umgebung }), 'bereits')
  assert.equal(aufrufe.length, 2)
  assert.equal(new Set(versuche).size, 1)
  assert.equal(versuche.length, 3)
})

test('Suche: einmaliger Ausfall beim Abschluss – nur Abschluss wiederholen, nächste Suche bleibt möglich', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger()
  const versuche: string[] = []
  budgetAnschliessen({
    ...port,
    async sendungSchliessen(kennung) {
      versuche.push(kennung)
      if (versuche.length === 1) throw new Error('Abschluss nicht erreichbar')
      await port.sendungSchliessen(kennung)
    },
  })
  const aufrufe = netzMocken(t, suchantwort)
  assert.equal((await suche()).art, 'foto')
  assert.equal(aufrufe.length, 1)
  assert.equal(port.reserviert(), 1)
  assert.equal((await suche(2)).art, 'foto')
  assert.equal(versuche.length, 3)
  assert.equal(versuche[0], versuche[1])
  assert.notEqual(versuche[1], versuche[2])
  assert.equal(aufrufe.length, 2)
})

test('Suche und Meldung warten jeweils auf das Körperende und den Abschluss der eigenen Freigabe', async (t) => {
  const port = gemeinsamesBudgetDoppelgaenger()
  const ablauf: string[] = []
  const kennungen: string[] = []
  budgetAnschliessen({
    async freigeben() {
      const urteil = await port.freigeben()
      if (urteil.ok) {
        kennungen.push(urteil.kennung)
        ablauf.push('freigabe')
      }
      return urteil
    },
    async sendungSchliessen(kennung) {
      await port.sendungSchliessen(kennung)
      ablauf.push('abschluss')
    },
  })
  const aufrufe = netzMocken(t, async (_, url) => {
    const art = url.pathname.endsWith('/download') ? 'meldung' : 'suche'
    ablauf.push(art)
    const daten = await (art === 'meldung' ? new Response('{}') : suchantwort()).bytes()
    return new Response(new ReadableStream({
      start(controller) { controller.enqueue(daten) },
      pull(controller) {
        ablauf.push('vollstaendig')
        controller.close()
      },
    }))
  })
  const meldung = await meldekennung()
  assert.equal(await unsplashVerwendungMelden(meldung, { umgebung }), 'gemeldet')
  assert.equal(await unsplashVerwendungMelden(meldung, { umgebung }), 'bereits')
  assert.equal((await suche(2)).art, 'foto')
  assert.deepEqual(ablauf, ['suche', 'meldung', 'suche'].flatMap(art => ['freigabe', art, 'vollstaendig', 'abschluss']))
  assert.equal(new Set(kennungen).size, 3)
  assert.equal(aufrufe.length, 3)
  assert.equal(unsplashSendungsfehler(), null)
})

test('Meldung: verzögerter Abschluss mit Wiederholung bindet gleichzeitig wartende Aufrufer', async (t) => {
  const aufrufe = netzMocken(t, (_, url) => url.pathname.endsWith('/download') ? new Response('{}') : suchantwort())
  const meldung = await meldekennung()
  const port = gemeinsamesBudgetDoppelgaenger()
  const begonnen = Promise.withResolvers<void>()
  const weiter = Promise.withResolvers<void>()
  const versuche: string[] = []
  budgetAnschliessen({
    ...port,
    async sendungSchliessen(kennung) {
      versuche.push(kennung)
      if (versuche.length === 1) throw new Error('Zeitüberschreitung')
      begonnen.resolve()
      await weiter.promise
      await port.sendungSchliessen(kennung)
    },
  })
  const erste = unsplashVerwendungMelden(meldung, { umgebung })
  await begonnen.promise
  const zweite = unsplashVerwendungMelden(meldung, { umgebung })
  assert.equal(port.reserviert(), 1)
  assert.equal(aufrufe.length, 2)
  weiter.resolve()
  assert.deepEqual(await Promise.all([erste, zweite]), ['gemeldet', 'gemeldet'])
  assert.equal(versuche.length, 2)
  assert.equal(versuche[0], versuche[1])
  assert.equal(aufrufe.length, 2)
  assert.equal(unsplashSendungsfehler(), null)
  assert.equal((await suche(2)).art, 'foto')
})

for (const vorgang of ['suche', 'meldung'] as const) {
  for (const phase of ['anbieter', 'antwort'] as const) {
    test(`${vorgang}: Fehlerphase ${phase} – kein Abschluss, auch nach über einer Stunde keine zweite Freigabe`, async (t) => {
      let jetzt = Date.now()
      t.mock.method(Date, 'now', () => jetzt)
      const aufrufe = netzMocken(t, n => {
        if (vorgang === 'meldung' && n === 1) return suchantwort()
        if (phase === 'anbieter') throw new Error('synthetischer Netzfehler')
        return new Response(new ReadableStream({
          start(controller) { controller.enqueue(new Uint8Array([123])) },
          pull(controller) { controller.error(new Error('synthetischer Abbruch')) },
        }))
      })
      const meldung = vorgang === 'meldung' ? await meldekennung() : null
      const port = gemeinsamesBudgetDoppelgaenger()
      const abschluss = t.mock.fn(port.sendungSchliessen)
      budgetAnschliessen({ ...port, sendungSchliessen: abschluss })
      if (meldung) assert.equal(await unsplashVerwendungMelden(meldung, { umgebung }), 'zurueckgestellt')
      else assert.deepEqual(await suche(), { art: 'nicht-verfuegbar', grund: 'fehler' })
      assert.deepEqual(unsplashSendungsfehler(), { vorgang, phase, kennungBekannt: true, angenommen: false })
      jetzt += 3_601_000
      assert.deepEqual(await suche(2), { art: 'nicht-verfuegbar', grund: 'limit' })
      assert.equal(aufrufe.length, meldung ? 2 : 1)
      assert.equal(abschluss.mock.callCount(), 0)
      assert.equal(port.reserviert(), 1)
    })
  }
}

test('Besuchersicht: Foto bleibt, neuer Ort zeigt Motiv, nach bestätigtem Abschluss wieder Fotos', async (t) => {
  const html = (e: OrtsfotoErgebnis) => renderToStaticMarkup(createElement(Ortsbild, { foto: e.art === 'foto' ? e.foto : null }))
  let jetzt = Date.now()
  t.mock.method(Date, 'now', () => jetzt)
  const port = gemeinsamesBudgetDoppelgaenger()
  const wartet = Promise.withResolvers<void>()
  const weiter = Promise.withResolvers<void>()
  budgetAnschliessen({
    ...port,
    async sendungSchliessen(kennung) {
      if (port.reserviert() === 2) {
        wartet.resolve()
        await weiter.promise
      }
      await port.sendungSchliessen(kennung)
    },
  })
  const aufrufe = netzMocken(t, (_, url) => url.pathname.endsWith('/download') ? new Response('{}') : suchantwort())
  const foto = await suche()
  assert.ok(foto.art === 'foto' && foto.foto.meldung)
  const sichtbar = html(foto)
  assert.match(sichtbar, /images\.unsplash\.com/)
  const meldung = unsplashVerwendungMelden(foto.foto.meldung, { umgebung })
  await wartet.promise
  assert.equal(html(await suche()), sichtbar)
  for (let i = 0; i < 5; i++) assert.match(html(await suche(2)), /data-ortsmotiv/)
  assert.equal(port.abgelehnt(), 1)
  assert.equal(aufrufe.length, 2)
  weiter.resolve()
  assert.equal(await meldung, 'gemeldet')
  assert.match(html(await suche(3)), /images\.unsplash\.com/)
  jetzt += 301_000 // nur der kurzlebige Fehlercache läuft ab, die Sendung ist bereits geschlossen
  assert.match(html(await suche(2)), /images\.unsplash\.com/)
  assert.equal(aufrufe.length, 4)
})

test('Zeitlimit: nur die eigene Sendung am ursprünglichen Port abschliessen, kein zweiter Aufruf', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const port = gemeinsamesBudgetDoppelgaenger()
  const fremd = gemeinsamesBudgetDoppelgaenger()
  const andere = await fremd.freigeben() // absichtlich dieselbe synthetische UUID
  const kennungen: string[] = []
  budgetAnschliessen({
    ...port,
    async sendungSchliessen(kennung) {
      kennungen.push(kennung)
      if (kennungen.length === 1) return new Promise<void>(() => undefined)
      await port.sendungSchliessen(kennung)
    },
  })
  const aufrufe = netzMocken(t, suchantwort)
  const lauf = suche()
  await new Promise(fertig => setImmediate(fertig))
  assert.equal(kennungen.length, 1)
  assert.ok(andere.ok && andere.kennung === kennungen[0])
  budgetAnschliessen(fremd)
  t.mock.timers.tick(2000)
  assert.equal((await lauf).art, 'foto')
  assert.equal(kennungen.length, 2)
  assert.equal(kennungen[0], kennungen[1])
  assert.equal(aufrufe.length, 1)
  assert.equal((await fremd.freigeben()).ok, false)
  assert.equal((await port.freigeben()).ok, true)
})

test('Annahme mit Limit-Header: nur die Limitsperre schliesst, keine zweite Meldung', async (t) => {
  const aufrufe = netzMocken(t, n => n === 1 ? suchantwort() : new Response('{}', { headers: { 'x-ratelimit-remaining': '1' } }))
  const meldung = await meldekennung()
  const port = gemeinsamesBudgetDoppelgaenger()
  const normal = t.mock.fn(port.sendungSchliessen)
  budgetAnschliessen({ ...port, sendungSchliessen: normal })
  assert.equal(await unsplashVerwendungMelden(meldung, { umgebung }), 'gemeldet')
  assert.equal(await unsplashVerwendungMelden(meldung, { umgebung }), 'bereits')
  assert.deepEqual(port.anbieterLimits(), [900])
  assert.equal(normal.mock.callCount(), 0)
  assert.equal(aufrufe.length, 2)
})

function meldungOhneSuche(id: string) {
  const links = { download_location: `https://api.unsplash.com/photos/${id}/download` }
  const foto = unsplashFotoAus(treffer({ id, links }), bezug, anzeige, SCHLUESSEL)
  assert.ok(foto?.meldung)
  return foto.meldung
}

const niedrigerRest = { 'x-ratelimit-remaining': '1' }
const sperrfehler = { vorgang: 'meldung', phase: 'limitsperre', kennungBekannt: true, angenommen: false }

for (const fall of ['vollständig', 'abgebrochen', 'abgelehnt'] as const) {
  test(`Fehlgeschlagene Limitsperre: Anbieterantwort ${fall}, keine zweite Sendung`, async (t) => {
    const meldung = meldungOhneSuche('FotoLimit')
    const port = gemeinsamesBudgetDoppelgaenger()
    const normal = t.mock.fn(port.sendungSchliessen)
    const freigeben = t.mock.fn(port.freigeben)
    const versuche: string[] = []
    budgetAnschliessen({
      freigeben, sendungSchliessen: normal,
      async anbieterLimit(_, kennung) {
        versuche.push(kennung)
        throw new Error('Sperre nicht geschrieben')
      },
    })
    let vorEnde: ReturnType<typeof unsplashSendungsfehler> = null
    const aufrufe = netzMocken(t, () => new Response(new ReadableStream({
      start(controller) { controller.enqueue(new TextEncoder().encode('{}')) },
      pull(controller) {
        vorEnde = unsplashSendungsfehler()
        if (fall === 'abgebrochen') controller.error(new Error('Körper abgebrochen'))
        else controller.close()
      },
    }, { highWaterMark: 0 }), { status: fall === 'abgelehnt' ? 429 : 200, headers: niedrigerRest }))

    const angenommen = fall === 'vollständig'
    assert.equal(await unsplashVerwendungMelden(meldung, { umgebung }), angenommen ? 'gemeldet' : 'zurueckgestellt')
    if (fall !== 'abgelehnt') assert.deepEqual(vorEnde, sperrfehler)
    assert.deepEqual(unsplashSendungsfehler(), { ...sperrfehler, angenommen })
    assert.equal(await unsplashVerwendungMelden(meldung, { umgebung }), angenommen ? 'bereits' : 'zurueckgestellt')
    assert.equal(aufrufe.length, 1)
    assert.equal(freigeben.mock.callCount(), 1)
    const urteil = await freigeben.mock.calls[0]!.result
    assert.ok(urteil?.ok)
    assert.deepEqual(versuche, [urteil.kennung, urteil.kennung, urteil.kennung])
    assert.equal(normal.mock.callCount(), 0)
    assert.equal((await port.freigeben()).ok, false)
    assert.equal(port.reserviert(), 1)
    assert.deepEqual(unsplashSendungsfehler(), { ...sperrfehler, angenommen })
  })
}

test('Limitsperre: spätes Körperende überschreibt keine fremde Diagnose bei gleicher UUID an anderem Port', async (t) => {
  const ersteGestartet = Promise.withResolvers<void>()
  const ersteLiest = Promise.withResolvers<void>()
  const ende = Promise.withResolvers<void>()
  const zweiteGestartet = Promise.withResolvers<void>()
  const kennungen = new Set<string>()
  const port = () => ({
    ...gemeinsamesBudgetDoppelgaenger(),
    async anbieterLimit(_: number, kennung: string) {
      kennungen.add(kennung)
      throw new Error('Sperre nicht geschrieben')
    },
  })
  netzMocken(t, async n => {
    if (n === 2) {
      zweiteGestartet.resolve()
      await ersteLiest.promise
      return new Response('{}', { status: 429 })
    }
    ersteGestartet.resolve()
    await zweiteGestartet.promise
    return new Response(new ReadableStream({
      async pull(controller) {
        ersteLiest.resolve()
        await ende.promise
        controller.close()
      },
    }, { highWaterMark: 0 }), { headers: niedrigerRest })
  })
  budgetAnschliessen(port())
  const erste = unsplashVerwendungMelden(meldungOhneSuche('FotoEins'), { umgebung })
  await ersteGestartet.promise
  budgetAnschliessen(port())
  assert.equal(await unsplashVerwendungMelden(meldungOhneSuche('FotoZwei'), { umgebung }), 'zurueckgestellt')
  assert.equal(kennungen.size, 1)
  assert.deepEqual(unsplashSendungsfehler(), sperrfehler)
  ende.resolve()
  assert.equal(await erste, 'gemeldet')
  assert.deepEqual(unsplashSendungsfehler(), sperrfehler)
})
