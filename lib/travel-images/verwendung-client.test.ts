import assert from 'node:assert/strict'
import { afterEach, beforeEach, test, type TestContext } from 'node:test'

import { bildFehlgeschlagen, bildIstFehlgeschlagen, bildZustandAbonnieren, bildZustandZuruecksetzen } from './bild-zustand'
import type { UnsplashFoto } from './foto'
import { fotoVerwendet, verwendungZuruecksetzen } from './verwendung-client'

const SITZUNG = 'jetnity.unsplash.verwendet'

function foto(id = 'Dwu85P9SOIk', meldung: string | null = 'nutzlast.signatur'): UnsplashFoto {
  return {
    quelle: 'unsplash',
    src: `https://images.unsplash.com/photo-${id}?w=1600`,
    srcKlein: `https://images.unsplash.com/photo-${id}?w=720`,
    alt: 'Zermatt, Schweiz',
    fotograf: 'Max Muster',
    fotografUrl: 'https://unsplash.com/@maxmuster?utm_source=jetnity&utm_medium=referral',
    fotoUrl: `https://unsplash.com/photos/${id}?utm_source=jetnity&utm_medium=referral`,
    plattformUrl: 'https://unsplash.com/?utm_source=jetnity&utm_medium=referral',
    lizenzUrl: 'https://unsplash.com/license',
    ...(meldung ? { meldung } : {}),
  }
}

function sitzungsspeicher(werfen = false): Map<string, string> {
  const inhalt = new Map<string, string>()
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => {
        if (werfen) throw new Error('gesperrt')
        return inhalt.get(k) ?? null
      },
      setItem: (k: string, v: string) => {
        if (werfen) throw new Error('gesperrt')
        inhalt.set(k, v)
      },
    },
  })
  return inhalt
}

type Aufruf = { url: string; init: RequestInit }
function netz(t: TestContext, antwort: (n: number) => Response | Promise<Response>): Aufruf[] {
  const aufrufe: Aufruf[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    aufrufe.push({ url, init })
    return antwort(aufrufe.length)
  })
  return aufrufe
}
const status = (s: string) => new Response(JSON.stringify({ status: s }), { status: 200 })
async function warten() {
  for (let i = 0; i < 10; i += 1) await new Promise((fertig) => setImmediate(fertig))
}

beforeEach(() => {
  verwendungZuruecksetzen()
  bildZustandZuruecksetzen()
})
afterEach(() => {
  delete (globalThis as { sessionStorage?: unknown }).sessionStorage
})

test('ohne Meldekennung, ohne Foto oder für ein anderes Objekt wird nichts gesendet', async (t) => {
  sitzungsspeicher()
  const aufrufe = netz(t, () => status('gemeldet'))
  fotoVerwendet(null)
  fotoVerwendet(undefined)
  fotoVerwendet(foto('Dwu85P9SOIk', null))
  await warten()
  assert.equal(aufrufe.length, 0)
})

test('eine Meldung: POST an die eigene Adresse, nur die Kennung im Inhalt, ohne Cookies', async (t) => {
  sitzungsspeicher()
  const aufrufe = netz(t, () => status('gemeldet'))
  fotoVerwendet(foto())
  await warten()
  assert.equal(aufrufe.length, 1)
  assert.equal(aufrufe[0]!.url, '/api/travel-images/verwendet', 'nur eine Adresse der eigenen Seite, nie unsplash.com')
  assert.equal(aufrufe[0]!.init.method, 'POST')
  assert.equal(aufrufe[0]!.init.credentials, 'omit')
  assert.equal(aufrufe[0]!.init.keepalive, true, 'überlebt das Verlassen der Seite')
  assert.deepEqual(aufrufe[0]!.init.headers, { 'content-type': 'application/json' })
  assert.deepEqual(JSON.parse(String(aufrufe[0]!.init.body)), { meldung: 'nutzlast.signatur' })
})

test('Entdoppelung: dasselbe Foto an mehreren Stellen (Kopf, Karte, Miniatur) wird je Seitenaufruf einmal gemeldet', async (t) => {
  sitzungsspeicher()
  const aufrufe = netz(t, () => status('gemeldet'))
  for (let i = 0; i < 6; i += 1) fotoVerwendet(foto())
  fotoVerwendet({ ...foto(), src: 'https://images.unsplash.com/photo-Dwu85P9SOIk?w=720' })
  await warten()
  assert.equal(aufrufe.length, 1)
  fotoVerwendet(foto('ANDERES123', 'zwei.sig'))
  await warten()
  assert.equal(aufrufe.length, 2, 'ein anderes Foto wird eigens gemeldet')
})

test('Sitzung: ein gemeldetes Foto wird beim nächsten Seitenaufruf derselben Sitzung nicht noch einmal gesendet', async (t) => {
  const speicher = sitzungsspeicher()
  const aufrufe = netz(t, () => status('gemeldet'))
  fotoVerwendet(foto())
  await warten()
  assert.deepEqual(JSON.parse(speicher.get(SITZUNG)!), ['/photos/Dwu85P9SOIk'])
  verwendungZuruecksetzen()
  fotoVerwendet(foto())
  await warten()
  assert.equal(aufrufe.length, 1)
})

test('Sitzung: «bereits» und «aus» gelten als erledigt', async (t) => {
  for (const zustand of ['bereits', 'aus']) {
    verwendungZuruecksetzen()
    const speicher = sitzungsspeicher()
    netz(t, () => status(zustand))
    fotoVerwendet(foto())
    await warten()
    assert.equal(JSON.parse(speicher.get(SITZUNG) ?? '[]').length, 1, zustand)
    t.mock.restoreAll()
  }
})

test('Fehlschlag: «zurückgestellt», «ungültig», Serverfehler und Netzfehler werden nicht gemerkt; nie eine Schleife, erst der nächste Seitenaufruf versucht es wieder', async (t) => {
  for (const art of ['zurueckgestellt', 'ungueltig', 'text', 'netz', '500']) {
    verwendungZuruecksetzen()
    const speicher = sitzungsspeicher()
    const aufrufe = netz(t, () => {
      if (art === 'netz') throw new Error('offline')
      if (art === 'text') return new Response('<html>', { status: 200 })
      if (art === '500') return new Response('boom', { status: 500 })
      return status(art)
    })
    fotoVerwendet(foto())
    await warten()
    for (let i = 0; i < 4; i += 1) fotoVerwendet(foto())
    await warten()
    assert.equal(aufrufe.length, 1, `${art}: innerhalb des Seitenaufrufs kein zweiter Versuch`)
    assert.equal(speicher.has(SITZUNG), false, `${art}: nicht als erledigt gemerkt`)
    verwendungZuruecksetzen()
    fotoVerwendet(foto())
    await warten()
    assert.equal(aufrufe.length, 2, `${art}: der nächste Seitenaufruf versucht es noch einmal`)
    t.mock.restoreAll()
  }
})

test('ein gesperrter Sitzungsspeicher wirft nie; die Meldung wird je Seitenaufruf trotzdem einmal gesendet', async (t) => {
  sitzungsspeicher(true)
  const aufrufe = netz(t, () => status('gemeldet'))
  assert.doesNotThrow(() => fotoVerwendet(foto()))
  await warten()
  fotoVerwendet(foto())
  await warten()
  assert.equal(aufrufe.length, 1)
})

test('der Sitzungsspeicher bleibt klein: höchstens 60 Einträge, ältere fallen weg', async (t) => {
  const speicher = sitzungsspeicher()
  netz(t, () => status('gemeldet'))
  for (let i = 0; i < 70; i += 1) {
    fotoVerwendet(foto(`Foto${String(i).padStart(6, '0')}`))
    await warten()
  }
  const liste = JSON.parse(speicher.get(SITZUNG)!) as string[]
  assert.equal(liste.length, 60)
  assert.equal(liste.at(-1), '/photos/Foto000069')
  assert.ok(!liste.includes('/photos/Foto000000'))
})

test('fehlerhafter Inhalt im Sitzungsspeicher wird ignoriert', async (t) => {
  const speicher = sitzungsspeicher()
  speicher.set(SITZUNG, '{kaputt')
  const aufrufe = netz(t, () => status('gemeldet'))
  fotoVerwendet(foto())
  await warten()
  assert.equal(aufrufe.length, 1)
  speicher.set(SITZUNG, JSON.stringify({ nicht: 'eine Liste' }))
  verwendungZuruecksetzen()
  fotoVerwendet(foto('ANDERES123', 'z.y'))
  await warten()
  assert.equal(aufrufe.length, 2)
})

test('Fehlerzustand der Bilddateien: gemeinsam für Bild und ⓘ, einmal benachrichtigt, abbestellbar, begrenzt', () => {
  const src = 'https://images.unsplash.com/photo-Dwu85P9SOIk?w=720'
  assert.equal(bildIstFehlgeschlagen(src), false)
  assert.equal(bildIstFehlgeschlagen(null), false)
  let a = 0
  let b = 0
  const abbestellen = bildZustandAbonnieren(() => (a += 1))
  bildZustandAbonnieren(() => (b += 1))
  bildFehlgeschlagen(src)
  bildFehlgeschlagen(src)
  bildFehlgeschlagen('')
  assert.deepEqual([a, b], [1, 1], 'ein Fehler benachrichtigt jeden Abonnenten genau einmal')
  assert.equal(bildIstFehlgeschlagen(src), true)
  assert.equal(bildIstFehlgeschlagen(src.replace('720', '1600')), false, 'nur genau diese Datei')
  abbestellen()
  bildFehlgeschlagen('https://images.unsplash.com/photo-ANDERES123?w=720')
  assert.deepEqual([a, b], [1, 2])
  for (let i = 0; i < 250; i += 1) bildFehlgeschlagen(`https://images.unsplash.com/photo-Viele${i}`)
  assert.equal(bildIstFehlgeschlagen('https://images.unsplash.com/photo-Viele249'), true)
  assert.equal(bildIstFehlgeschlagen(src), false, 'der Speicher ist auf 200 Einträge begrenzt')
})
