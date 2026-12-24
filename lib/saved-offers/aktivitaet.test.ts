import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { aktivitaetMerkliste, herzStand, merkstandLesen, type MerklisteAdapter } from './aktivitaet'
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
    assert.equal(stand(), 'gemerkt')
    for (let i = 0; i < 3; i += 1) assert.match((await liste.merken(ANGEBOT))!.text, /bleibt unverändert/)
    assert.deepEqual(k.zeilen(), [eintrag()])
  })

  test('das gilt in jeder Kategorie, weil die Kennung keine Kategorie kennt', async () => {
    for (const category of ['stay', 'flight', 'activity', 'rental_car', 'transfer']) {
      const k = konto([eintrag({ category })])
      const { liste, stand } = await bereit(k.adapter)
      assert.equal(stand(), 'gemerkt', category)
      await liste.merken(ANGEBOT)
      assert.deepEqual(k.ids(), ['alt-1'], category)
    }
  })

  test('datierte Einträge mit derselben Adresse bleiben neben dem neuen Eintrag bestehen', async () => {
    const termine: Partial<SavedOffer>[] = [{ starts_on: '2027-05-10' }, { ends_on: '2027-05-11' }, { starts_on: '2027-05-12', starts_at: '10:00' }]
    const k = konto(termine.map((t, i) => eintrag({ id: `termin-${i}`, ...t })))
    const { liste, stand } = await bereit(k.adapter)
    assert.equal(stand(), 'frei')
    assert.equal((await liste.merken(ANGEBOT))!.text, 'In deinem Konto gemerkt.')
    assert.equal(stand(), 'gemerkt')
    assert.match((await liste.merken(ANGEBOT))!.text, /bleibt unverändert/)
    assert.deepEqual(k.ids(), ['termin-0', 'termin-1', 'termin-2', 'neu-1'])
  })

  test('mehrere gleichartige Einträge gelten einmal als gemerkt und bleiben alle; fremde Quellen zählen nicht', async () => {
    const k = konto([eintrag({ id: 'a' }), eintrag({ id: 'b' })])
    const { liste, stand } = await bereit(k.adapter)
    assert.equal(stand(), 'gemerkt')
    await liste.merken(ANGEBOT)
    assert.deepEqual(k.ids(), ['a', 'b'])
    assert.equal(merkstandLesen([eintrag({ source: 'discovercars' })]).size, 0)
  })

  test('neu gemerkt bleibt gemerkt: weitere Klicks und ein Neuladen ändern nichts', async () => {
    const k = konto()
    const erste = await bereit(k.adapter)
    assert.equal((await erste.liste.merken(ANGEBOT))!.text, 'In deinem Konto gemerkt.')
    for (const ansicht of [erste, await bereit(k.adapter)]) {
      assert.equal(ansicht.stand(), 'gemerkt')
      assert.match((await ansicht.liste.merken(ANGEBOT))!.text, /bleibt unverändert/)
      assert.deepEqual(k.ids(), ['neu-1'])
    }
  })

  test('ein nach dem Laden erfasster Eintrag wird vor dem Merken erkannt', async () => {
    const k = konto()
    const { liste, stand } = await bereit(k.adapter)
    k.dazu(eintrag({ id: 'anderer-tab' }))
    assert.match((await liste.merken(ANGEBOT))!.text, /bleibt unverändert/)
    assert.equal(stand(), 'gemerkt')
    await liste.merken(ANGEBOT)
    assert.deepEqual(k.ids(), ['anderer-tab'])
  })

  test('B01-R1: legt eine zweite Ansicht zwischen Vorablesung und Speichern denselben Inhalt an, löscht keine Ansicht', async () => {
    const k = konto(), tor = schranke()
    let loeschrufe = 0
    // Ein Löschzugang wäre vorhanden. Das Herz darf ihn trotzdem nie benutzen.
    const mitLoeschen = { ...k.adapter, entfernen: async () => { loeschrufe += 1; return { ok: true as const, value: null } } }
    const erste = await bereit({ ...mitLoeschen, merken: async e => { await tor.offen; return k.adapter.merken(e) } })
    const zweite = await bereit(mitLoeschen)

    const klick = erste.liste.merken(ANGEBOT)
    await ruhe()
    assert.deepEqual([k.ids(), erste.liste.stand().laufend.has(URL_A)], [[], true], 'Vorablesung ist durch, Speichern wartet')
    await zweite.liste.merken(ANGEBOT)
    const bestand = k.zeilen()
    assert.deepEqual(k.ids(), ['neu-1'])
    tor.oeffnen()
    assert.equal((await klick)!.text, 'In deinem Konto gemerkt.', 'Der Server bestätigt den Eintrag der zweiten Ansicht')

    for (let i = 0; i < 2; i += 1) for (const ansicht of [erste, zweite]) {
      assert.equal(ansicht.stand(), 'gemerkt')
      assert.match((await ansicht.liste.merken(ANGEBOT))!.text, /bleibt unverändert/)
      await ansicht.liste.lesen()
    }
    assert.deepEqual([k.zeilen(), loeschrufe], [bestand, 0])
  })
})

describe('B02: Ein gemeinsamer Merkstand', () => {
  test('parallele Klicks auf Karten mit derselben Adresse speichern genau einmal', async () => {
    const k = konto(), tor = schranke()
    let rufe = 0
    const { liste, stand } = await bereit({ ...k.adapter, merken: async e => { rufe += 1; await tor.offen; return k.adapter.merken(e) } })
    const karte1 = liste.merken(ANGEBOT)
    const karte2 = liste.merken({ ...ANGEBOT, titel: 'Dieselbe Tour, anderer Titel' })
    assert.equal(liste.stand().laufend.has(URL_A), true, 'Beide Karten sehen die laufende Aktion')
    assert.equal(await karte2, null)
    await ruhe(); tor.oeffnen()
    assert.equal((await karte1)!.text, 'In deinem Konto gemerkt.')
    assert.deepEqual([rufe, k.ids(), stand(), liste.stand().laufend.size], [1, ['neu-1'], 'gemerkt', 0])
  })

  test('zwei Fenster gleichzeitig ergeben wegen der bestehenden Kennung einen Eintrag', async () => {
    const k = konto()
    const a = await bereit(k.adapter), b = await bereit(k.adapter)
    await Promise.all([a.liste.merken(ANGEBOT), b.liste.merken(ANGEBOT)])
    assert.deepEqual(k.ids(), ['neu-1'])
  })

  test('verschiedene Angebote sperren sich nicht und überschreiben sich nicht', async () => {
    const k = konto(), tor = schranke()
    const { liste, stand } = await bereit({ ...k.adapter, merken: async e => { if (e.url === URL_A) await tor.offen; return k.adapter.merken(e) } })
    const a = liste.merken(ANGEBOT)
    await liste.merken({ url: URL_B, titel: 'Nachttour', ziel: 'Bangkok' })
    assert.deepEqual([stand(URL_A), stand(URL_B)], ['frei', 'gemerkt'])
    tor.oeffnen(); await a
    assert.deepEqual([stand(URL_A), stand(URL_B)], ['gemerkt', 'gemerkt'])
  })

  test('eine verspätete Lesung überschreibt keine neuere bestätigte Speicherung', async () => {
    const k = konto(), tor = schranke()
    let bremsen = false
    const { liste, stand } = await bereit({
      ...k.adapter,
      liste: async () => { const alt = await k.adapter.liste(); if (bremsen) { bremsen = false; await tor.offen } return alt },
    })
    bremsen = true
    const alteLesung = liste.lesen()
    await liste.merken(ANGEBOT)
    assert.equal(stand(), 'gemerkt')
    tor.oeffnen(); await alteLesung; await ruhe()
    assert.equal(stand(), 'gemerkt', 'alte Antwort verworfen')
  })

  test('eine Lesung, die während des Speicherns begann, wird nach der Bestätigung wiederholt', async () => {
    const k = konto(), speichern = schranke(), lesung = schranke()
    let bremsen = false, lesungen = 0
    const { liste, stand } = await bereit({
      ...k.adapter,
      liste: async () => { lesungen += 1; const alt = await k.adapter.liste(); if (bremsen) { bremsen = false; await lesung.offen } return alt },
      merken: async e => { await speichern.offen; return k.adapter.merken(e) },
    })
    const klick = liste.merken(ANGEBOT)
    await ruhe()
    bremsen = true
    const sichtbar = liste.lesen()
    speichern.oeffnen(); await klick
    const vorher = lesungen
    lesung.oeffnen(); await sichtbar
    assert.deepEqual([stand(), lesungen], ['gemerkt', vorher + 1])
  })

  test('von zwei Lesungen gilt die jüngere, auch wenn sie zuerst antwortet', async () => {
    const k = konto(), tor = schranke()
    let nummer = 0
    const liste = aktivitaetMerkliste({ ...k.adapter, liste: async () => { const alt = await k.adapter.liste(); if (++nummer === 1) await tor.offen; return alt } })
    const erste = liste.lesen()
    k.dazu(eintrag())
    await liste.lesen()
    tor.oeffnen(); await erste
    assert.equal(herzStand(liste.stand(), URL_A), 'gemerkt')
  })

  test('eine abgelehnte Speicherung zeigt keinen Erfolg', async () => {
    const k = konto()
    const { liste, stand } = await bereit({ ...k.adapter, merken: async () => ({ ok: false, message: 'Die Merkliste konnte nicht gespeichert werden.' }) })
    assert.equal((await liste.merken(ANGEBOT))!.text, 'Die Merkliste konnte nicht gespeichert werden.')
    assert.deepEqual([stand(), k.ids(), liste.stand().laufend.size], ['frei', [], 0])
  })

  test('unbestätigt gespeichert: Der Stand wird nachgelesen, eine Wiederholung bleibt ohne Doppel', async () => {
    const k = konto()
    const { liste, stand } = await bereit({ ...k.adapter, merken: async e => { await k.adapter.merken(e); throw new Error('Verbindung weg') } })
    assert.equal((await liste.merken(ANGEBOT))!.text, 'In deinem Konto gemerkt.')
    assert.equal(stand(), 'gemerkt')
    await liste.merken(ANGEBOT)
    assert.deepEqual(k.ids(), ['neu-1'])
  })

  test('unbestätigt und nicht gespeichert: Der zweite Versuch speichert einmal', async () => {
    const k = konto()
    let versuch = 0
    const { liste, stand } = await bereit({ ...k.adapter, merken: async e => { if (++versuch === 1) throw new Error('Verbindung weg'); return k.adapter.merken(e) } })
    assert.match((await liste.merken(ANGEBOT))!.text, /nicht bestätigt/)
    assert.equal(stand(), 'frei')
    await liste.merken(ANGEBOT)
    assert.deepEqual([stand(), k.ids()], ['gemerkt', ['neu-1']])
  })

  test('ist auch das Nachlesen gestört, bleibt der Stand unbekannt, bis eine Lesung gelingt', async () => {
    const k = konto()
    let gestoert = false
    const { liste, stand } = await bereit({
      ...k.adapter,
      liste: async () => { if (gestoert) throw new Error('offline'); return k.adapter.liste() },
      merken: async e => { const antwort = await k.adapter.merken(e); gestoert = true; void antwort; throw new Error('offline') },
    })
    assert.match((await liste.merken(ANGEBOT))!.text, /nicht bestätigt/)
    assert.equal(stand(), 'unbekannt')
    assert.equal((await liste.merken(ANGEBOT))!.text, 'Der Merkstand konnte nicht geladen werden.')
    gestoert = false
    await liste.merken(ANGEBOT)
    assert.deepEqual([stand(), k.ids()], ['gemerkt', ['neu-1']])
  })

  test('nach einer Lesestörung wird ein gemerkter Eintrag wieder erkannt und nicht erneut gespeichert', async () => {
    const k = konto()
    let gestoert = false, rufe = 0
    const { liste, stand } = await bereit({
      ...k.adapter,
      liste: async () => gestoert ? { ok: false, message: 'Störung' } : k.adapter.liste(),
      merken: async e => { rufe += 1; return k.adapter.merken(e) },
    })
    await liste.merken(ANGEBOT)
    gestoert = true; await liste.lesen()
    assert.equal(stand(), 'unbekannt')
    gestoert = false
    assert.match((await liste.merken(ANGEBOT))!.text, /bleibt unverändert/)
    assert.deepEqual([stand(), k.ids(), rufe], ['gemerkt', ['neu-1'], 1])
  })

  test('Gast: Hinweis zur Anmeldung ohne Schreibversuch; eine abgelaufene Anmeldung wird erkannt', async () => {
    let schreiben = 0
    const gast = await bereit({ liste: async () => GAST, merken: async () => { schreiben += 1; return GAST } })
    assert.equal(gast.stand(), 'unbekannt')
    assert.deepEqual(await gast.liste.merken(ANGEBOT), { text: GAST.message, anmeldung: true })
    assert.equal(schreiben, 0)
    const k = konto()
    let angemeldet = true
    const ablauf = await bereit({ ...k.adapter, liste: async () => angemeldet ? k.adapter.liste() : GAST, merken: async () => { angemeldet = false; return { ok: false, message: GAST.message } } })
    assert.deepEqual(await ablauf.liste.merken(ANGEBOT), { text: GAST.message, anmeldung: true })
    assert.deepEqual([ablauf.stand(), k.ids()], ['unbekannt', []])
  })

  test('vor der ersten Lesung und mit ungültiger Adresse schreibt das Herz nichts', async () => {
    const k = konto()
    assert.equal(await aktivitaetMerkliste(k.adapter).merken(ANGEBOT), null)
    const { liste } = await bereit(k.adapter)
    assert.ok(await liste.merken({ ...ANGEBOT, url: 'https://example.com/' }))
    assert.deepEqual(k.ids(), [])
  })
})
