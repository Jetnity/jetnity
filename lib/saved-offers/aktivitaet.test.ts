import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { aktivitaetMerkliste, herzStand, istNeuDurchHerz, merkstandLesen, type MerklisteAdapter } from './aktivitaet'
import type { OfferInput, SavedOffer } from './contract'
import { offerReference } from './reference'

/** Nur synthetische Adapter: kein Konto, keine Datenbank, kein Netz. */
const URL_A = 'https://www.getyourguide.com/phuket-city-l187/tour-t411423/'
const URL_B = 'https://www.getyourguide.com/bangkok-l169/tour-t612353/'
const ANGEBOT = { url: URL_A, titel: 'Stadtrundgang', ziel: 'Phuket' }
const GAST = { ok: false as const, message: 'Bitte melde dich an, um Angebote in deinem Konto zu merken.', anmeldung: true as const }

function eintrag(patch: Partial<SavedOffer> = {}): SavedOffer {
  return {
    id: 'alt-1', user_id: 'u', source: 'manual', category: 'activity', title: 'Stadtrundgang', url: URL_A, destination: 'Phuket',
    starts_on: null, ends_on: null, starts_at: null, ends_at: null, start_timezone: null, end_timezone: null,
    provider: 'www.getyourguide.com', offer_ref: '', created_at: '2026-12-01T00:00:00Z', expires_at: null, ...patch,
  }
}

/** Konto mit derselben eindeutigen Kennung wie die Datenbank: Ein Konflikt liefert die vorhandene Zeile zurück. */
function konto(anfang: SavedOffer[] = []) {
  let zeilen = [...anfang], nummer = 0
  const kennung = (z: OfferInput | SavedOffer) => offerReference('manual', z.url, z)
  const adapter = {
    liste: async () => ({ ok: true as const, value: [...zeilen] }),
    merken: async (e: OfferInput) => {
      const vorhanden = zeilen.find(z => z.source === 'manual' && kennung(z) === kennung(e))
      if (vorhanden) return { ok: true as const, value: vorhanden }
      const neu = eintrag({ ...e, id: `neu-${++nummer}` })
      zeilen = [...zeilen, neu]
      return { ok: true as const, value: neu }
    },
    entfernen: async (id: string) => { zeilen = zeilen.filter(z => z.id !== id); return { ok: true as const, value: null } },
  } satisfies MerklisteAdapter
  return { adapter, ids: () => zeilen.map(z => z.id), zeilen: () => zeilen, dazu: (z: SavedOffer) => { zeilen = [...zeilen, z] } }
}

function schranke() {
  let oeffnen = () => {}
  const offen = new Promise<void>(resolve => { oeffnen = resolve })
  return { offen, oeffnen }
}
const ruhe = () => new Promise<void>(resolve => setImmediate(resolve))
async function bereit(adapter: MerklisteAdapter) {
  const liste = aktivitaetMerkliste(adapter)
  await liste.lesen()
  return { liste, stand: (url = URL_A) => herzStand(liste.stand(), url) }
}

describe('B01: Das Herz löscht keinen bestehenden Eintrag', () => {
  test('ein undatierter, von Hand erfasster Eintrag gilt als gemerkt und bleibt bei jedem Klick', async () => {
    const k = konto([eintrag()])
    const { liste, stand } = await bereit(k.adapter)
    assert.equal(stand(), 'geschuetzt')
    for (let i = 0; i < 3; i += 1) assert.match((await liste.umschalten(ANGEBOT))!.text, /bleibt unverändert/)
    assert.deepEqual(k.zeilen(), [eintrag()])
  })

  test('das gilt in jeder Kategorie, weil die Kennung keine Kategorie kennt', async () => {
    for (const category of ['stay', 'flight', 'activity', 'rental_car', 'transfer']) {
      const k = konto([eintrag({ category })])
      const { liste, stand } = await bereit(k.adapter)
      assert.equal(stand(), 'geschuetzt', category)
      await liste.umschalten(ANGEBOT)
      assert.deepEqual(k.ids(), ['alt-1'], category)
    }
  })

  test('datierte Einträge mit derselben Adresse bleiben neben dem neuen Eintrag bestehen', async () => {
    const termine: Partial<SavedOffer>[] = [{ starts_on: '2027-05-10' }, { ends_on: '2027-05-11' }, { starts_on: '2027-05-12', starts_at: '10:00' }]
    const k = konto(termine.map((t, i) => eintrag({ id: `termin-${i}`, ...t })))
    const { liste, stand } = await bereit(k.adapter)
    assert.equal(stand(), 'frei')
    assert.equal((await liste.umschalten(ANGEBOT))!.text, 'In deinem Konto gemerkt.')
    assert.equal(stand(), 'eigen')
    assert.equal((await liste.umschalten(ANGEBOT))!.text, 'Aus deiner Merkliste entfernt.')
    assert.deepEqual(k.ids(), ['termin-0', 'termin-1', 'termin-2'])
  })

  test('mehrere gleichartige Einträge sind nicht eindeutig und damit geschützt, auch neben einem eigenen', () => {
    const eigene = new Set(['a'])
    assert.equal(merkstandLesen([eintrag({ id: 'a' })], eigene)[URL_A]!.eigen, true)
    for (const reihenfolge of [['a', 'b'], ['b', 'a']]) {
      assert.equal(merkstandLesen(reihenfolge.map(id => eintrag({ id })), eigene)[URL_A]!.eigen, false)
    }
    assert.deepEqual(merkstandLesen([eintrag({ source: 'discovercars' })], eigene), {})
  })

  test('neu gemerkt lässt sich in derselben Ansicht zurücknehmen, nach dem Neuladen nur in der Merkliste', async () => {
    const k = konto()
    const erste = await bereit(k.adapter)
    await erste.liste.umschalten(ANGEBOT)
    assert.equal(erste.stand(), 'eigen')
    await erste.liste.lesen()
    assert.equal(erste.stand(), 'eigen', 'Eine neue Lesung verliert den Nachweis nicht')
    const neuGeladen = await bereit(k.adapter)
    assert.equal(neuGeladen.stand(), 'geschuetzt')
    await neuGeladen.liste.umschalten(ANGEBOT)
    assert.deepEqual(k.ids(), ['neu-1'])
    await erste.liste.umschalten(ANGEBOT)
    assert.deepEqual(k.ids(), [])
  })

  test('ein nach dem Laden erfasster Eintrag wird vor dem Merken erkannt', async () => {
    const k = konto()
    const { liste, stand } = await bereit(k.adapter)
    k.dazu(eintrag({ id: 'anderer-tab' }))
    assert.match((await liste.umschalten(ANGEBOT))!.text, /bleibt unverändert/)
    assert.equal(stand(), 'geschuetzt')
    await liste.umschalten(ANGEBOT)
    assert.deepEqual(k.ids(), ['anderer-tab'])
  })

  test('liefert das Speichern einen fremden Eintrag zurück, wird er nicht zum eigenen', async () => {
    const eingabe: OfferInput = { category: 'activity', title: 'Stadtrundgang', url: URL_A, destination: 'Phuket', starts_on: null, ends_on: null, starts_at: null, ends_at: null, start_timezone: null, end_timezone: null }
    assert.equal(istNeuDurchHerz([], eintrag(), eingabe), true)
    assert.equal(istNeuDurchHerz([eintrag()], eintrag(), eingabe), false, 'war schon vorher da')
    for (const anders of [{ category: 'stay' }, { title: 'Meine Notiz' }, { destination: null }, { url: URL_B }, { starts_on: '2027-05-10' }, { start_timezone: 'Asia/Bangkok' }, { source: 'discovercars' }] as Partial<SavedOffer>[]) {
      assert.equal(istNeuDurchHerz([], eintrag(anders), eingabe), false, JSON.stringify(anders))
    }
    // Zwischen Vorprüfung und Speichern entsteht derselbe Link von Hand.
    const k = konto()
    const { liste, stand } = await bereit({ ...k.adapter, merken: e => { k.dazu(eintrag({ id: 'von-hand', title: 'Meine Notiz' })); return k.adapter.merken(e) } })
    await liste.umschalten(ANGEBOT)
    assert.equal(stand(), 'geschuetzt')
    await liste.umschalten(ANGEBOT)
    assert.deepEqual(k.ids(), ['von-hand'])
  })
})

describe('B02: Ein gemeinsamer Merkstand', () => {
  test('parallele Klicks auf Karten mit derselben Adresse speichern genau einmal', async () => {
    const k = konto(), tor = schranke()
    let rufe = 0
    const { liste, stand } = await bereit({ ...k.adapter, merken: async e => { rufe += 1; await tor.offen; return k.adapter.merken(e) } })
    const karte1 = liste.umschalten(ANGEBOT)
    const karte2 = liste.umschalten({ ...ANGEBOT, titel: 'Dieselbe Tour, anderer Titel' })
    assert.equal(liste.stand().laufend.has(URL_A), true, 'Beide Karten sehen die laufende Aktion')
    assert.equal(await karte2, null)
    await ruhe(); tor.oeffnen()
    assert.equal((await karte1)!.text, 'In deinem Konto gemerkt.')
    assert.deepEqual([rufe, k.ids(), stand(), liste.stand().laufend.size], [1, ['neu-1'], 'eigen', 0])
  })

  test('zwei Fenster gleichzeitig ergeben wegen der bestehenden Kennung einen Eintrag', async () => {
    const k = konto()
    const a = await bereit(k.adapter), b = await bereit(k.adapter)
    await Promise.all([a.liste.umschalten(ANGEBOT), b.liste.umschalten(ANGEBOT)])
    assert.deepEqual(k.ids(), ['neu-1'])
  })

  test('verschiedene Angebote sperren sich nicht und überschreiben sich nicht', async () => {
    const k = konto(), tor = schranke()
    const { liste, stand } = await bereit({ ...k.adapter, merken: async e => { if (e.url === URL_A) await tor.offen; return k.adapter.merken(e) } })
    const a = liste.umschalten(ANGEBOT)
    await liste.umschalten({ url: URL_B, titel: 'Nachttour', ziel: 'Bangkok' })
    assert.deepEqual([stand(URL_A), stand(URL_B)], ['frei', 'eigen'])
    tor.oeffnen(); await a
    assert.deepEqual([stand(URL_A), stand(URL_B)], ['eigen', 'eigen'])
  })

  test('eine verspätete Lesung überschreibt keine neuere bestätigte Änderung', async () => {
    for (const aktion of ['merken', 'entfernen'] as const) {
      const k = konto(), tor = schranke()
      let bremsen = false
      const { liste, stand } = await bereit({
        ...k.adapter,
        liste: async () => { const alt = await k.adapter.liste(); if (bremsen) { bremsen = false; await tor.offen } return alt },
      })
      if (aktion === 'entfernen') await liste.umschalten(ANGEBOT)
      else k.dazu(eintrag({ id: 'b', url: URL_B }))
      const erwartet = aktion === 'merken' ? 'eigen' : 'frei'
      bremsen = true
      const alteLesung = liste.lesen()
      await liste.umschalten(ANGEBOT)
      assert.equal(stand(), erwartet)
      tor.oeffnen(); await alteLesung; await ruhe()
      assert.equal(stand(), erwartet, `${aktion}: alte Antwort verworfen`)
    }
  })

  test('eine Lesung, die während des Speicherns begann, wird nach der Bestätigung wiederholt', async () => {
    const k = konto(), speichern = schranke(), lesung = schranke()
    let bremsen = false, lesungen = 0
    const { liste, stand } = await bereit({
      ...k.adapter,
      liste: async () => { lesungen += 1; const alt = await k.adapter.liste(); if (bremsen) { bremsen = false; await lesung.offen } return alt },
      merken: async e => { await speichern.offen; return k.adapter.merken(e) },
    })
    const klick = liste.umschalten(ANGEBOT)
    await ruhe()
    bremsen = true
    const sichtbar = liste.lesen()
    speichern.oeffnen(); await klick
    const vorher = lesungen
    lesung.oeffnen(); await sichtbar
    assert.deepEqual([stand(), lesungen], ['eigen', vorher + 1])
  })

  test('von zwei Lesungen gilt die jüngere, auch wenn sie zuerst antwortet', async () => {
    const k = konto(), tor = schranke()
    let nummer = 0
    const liste = aktivitaetMerkliste({ ...k.adapter, liste: async () => { const alt = await k.adapter.liste(); if (++nummer === 1) await tor.offen; return alt } })
    const erste = liste.lesen()
    k.dazu(eintrag())
    await liste.lesen()
    tor.oeffnen(); await erste
    assert.equal(herzStand(liste.stand(), URL_A), 'geschuetzt')
  })

  test('eine abgelehnte Speicherung zeigt keinen Erfolg', async () => {
    const k = konto()
    const { liste, stand } = await bereit({ ...k.adapter, merken: async () => ({ ok: false, message: 'Die Merkliste konnte nicht gespeichert werden.' }) })
    assert.equal((await liste.umschalten(ANGEBOT))!.text, 'Die Merkliste konnte nicht gespeichert werden.')
    assert.deepEqual([stand(), k.ids(), liste.stand().laufend.size], ['frei', [], 0])
  })

  test('unbestätigt gespeichert: Der Stand wird nachgelesen, eine Wiederholung bleibt ohne Doppel', async () => {
    const k = konto()
    const { liste, stand } = await bereit({ ...k.adapter, merken: async e => { await k.adapter.merken(e); throw new Error('Verbindung weg') } })
    assert.equal((await liste.umschalten(ANGEBOT))!.text, 'In deinem Konto gemerkt.')
    assert.equal(stand(), 'geschuetzt', 'Ohne Antwort ist die Herkunft nicht belegt')
    await liste.umschalten(ANGEBOT)
    assert.deepEqual(k.ids(), ['neu-1'])
  })

  test('unbestätigt und nicht gespeichert: Der zweite Versuch speichert einmal', async () => {
    const k = konto()
    let versuch = 0
    const { liste, stand } = await bereit({ ...k.adapter, merken: async e => { if (++versuch === 1) throw new Error('Verbindung weg'); return k.adapter.merken(e) } })
    assert.match((await liste.umschalten(ANGEBOT))!.text, /nicht bestätigt/)
    assert.equal(stand(), 'frei')
    await liste.umschalten(ANGEBOT)
    assert.deepEqual([stand(), k.ids()], ['eigen', ['neu-1']])
  })

  test('ist auch das Nachlesen gestört, bleibt der Stand unbekannt und ein Klick löscht nie', async () => {
    const k = konto()
    let gestoert = false
    const { liste, stand } = await bereit({
      ...k.adapter,
      liste: async () => { if (gestoert) throw new Error('offline'); return k.adapter.liste() },
      merken: async e => { const antwort = await k.adapter.merken(e); gestoert = true; void antwort; throw new Error('offline') },
    })
    assert.match((await liste.umschalten(ANGEBOT))!.text, /nicht bestätigt/)
    assert.equal(stand(), 'unbekannt')
    assert.equal((await liste.umschalten(ANGEBOT))!.text, 'Der Merkstand konnte nicht geladen werden.')
    gestoert = false
    await liste.umschalten(ANGEBOT)
    assert.deepEqual([stand(), k.ids()], ['geschuetzt', ['neu-1']])
  })

  test('ein eigener Eintrag wird nach einer Lesestörung nicht blind gelöscht', async () => {
    const k = konto()
    let gestoert = false
    const { liste, stand } = await bereit({ ...k.adapter, liste: async () => gestoert ? { ok: false, message: 'Störung' } : k.adapter.liste() })
    await liste.umschalten(ANGEBOT)
    gestoert = true; await liste.lesen()
    assert.equal(stand(), 'unbekannt')
    gestoert = false
    assert.match((await liste.umschalten(ANGEBOT))!.text, /wieder aktuell/)
    assert.deepEqual([stand(), k.ids()], ['eigen', ['neu-1']])
  })

  test('Entfernen: abgelehnt bleibt gemerkt, unbestätigt gilt, was die neue Lesung zeigt', async () => {
    for (const fall of ['abgelehnt', 'unbestätigt-offen', 'unbestätigt-entfernt'] as const) {
      const k = konto()
      const { liste, stand } = await bereit({
        ...k.adapter,
        entfernen: async id => {
          if (fall === 'abgelehnt') return { ok: false, message: 'Abgelehnt.' }
          if (fall === 'unbestätigt-entfernt') await k.adapter.entfernen(id)
          throw new Error('Verbindung weg')
        },
      })
      await liste.umschalten(ANGEBOT)
      const text = (await liste.umschalten(ANGEBOT))!.text
      if (fall === 'unbestätigt-entfernt') assert.deepEqual([text, stand(), k.ids()], ['Aus deiner Merkliste entfernt.', 'frei', []])
      else {
        assert.match(text, fall === 'abgelehnt' ? /Abgelehnt/ : /weiterhin gemerkt/)
        assert.deepEqual([stand(), k.ids()], ['eigen', ['neu-1']], fall)
      }
    }
  })

  test('Gast: Hinweis zur Anmeldung ohne Schreibversuch; eine abgelaufene Anmeldung wird erkannt', async () => {
    let schreiben = 0
    const gast = await bereit({ liste: async () => GAST, merken: async () => { schreiben += 1; return GAST }, entfernen: async () => { schreiben += 1; return GAST } })
    assert.equal(gast.stand(), 'unbekannt')
    assert.deepEqual(await gast.liste.umschalten(ANGEBOT), { text: GAST.message, anmeldung: true })
    assert.equal(schreiben, 0)
    const k = konto()
    let angemeldet = true
    const ablauf = await bereit({ ...k.adapter, liste: async () => angemeldet ? k.adapter.liste() : GAST, merken: async () => { angemeldet = false; return { ok: false, message: GAST.message } } })
    assert.deepEqual(await ablauf.liste.umschalten(ANGEBOT), { text: GAST.message, anmeldung: true })
    assert.deepEqual([ablauf.stand(), k.ids()], ['unbekannt', []])
  })

  test('vor der ersten Lesung und mit ungültiger Adresse schreibt das Herz nichts', async () => {
    const k = konto()
    assert.equal(await aktivitaetMerkliste(k.adapter).umschalten(ANGEBOT), null)
    const { liste } = await bereit(k.adapter)
    assert.ok(await liste.umschalten({ ...ANGEBOT, url: 'https://example.com/' }))
    assert.deepEqual(k.ids(), [])
  })
})
