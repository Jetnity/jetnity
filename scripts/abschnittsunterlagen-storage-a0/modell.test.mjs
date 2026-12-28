import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kostenmodell, speicherbedarfMiB, SZENARIEN } from './kostenmodell.mjs'
import {
  SynthetischerSpeicher,
  dateisignaturLesen,
  objektPfad,
  veroeffentlichteZustaende,
} from './modell.mjs'
import {
  DOKUMENT_ZUSTAENDE,
  IDENTITAETSFELDER,
  vertragKonsistenzPruefen,
} from './vertrag.mjs'

const OWNER = 'owner-synth'
const FREMD = 'owner-fremd'
const TRIP = 'trip-synth'
const ITEM = 'item-stay'
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a])
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const HTML = new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c])

function speicherMitReise() {
  const speicher = new SynthetischerSpeicher()
  speicher.reiseAnlegen({ tripId: TRIP, ownerId: OWNER, itemIds: [ITEM, 'item-flug'] })
  return speicher
}

function speichern(speicher, extra = {}) {
  return speicher.speichern({
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    clientRef: extra.clientRef ?? 'c-1',
    fileName: extra.fileName ?? 'beleg-test.pdf',
    mimeType: extra.mimeType ?? 'application/pdf',
    bytes: extra.bytes ?? PDF,
    category: extra.category ?? 'hotelbestaetigung',
    art: extra.art ?? 'konto',
  })
}

test('A01 Vertragskonsistenz mit dem bestehenden Abschnittsunterlagen-Pin', () => {
  const nachweis = vertragKonsistenzPruefen(process.cwd())
  assert.equal(nachweis.storageLeer, true)
  assert.equal(nachweis.gastItemIdsNichtInNutzlast, true)
  assert.equal(nachweis.reiseAnlegenVergibtNeueItemIds, true)
  assert.equal(nachweis.exportOhneAbschnittsunterlagen, true)
  assert.deepEqual(veroeffentlichteZustaende(), DOKUMENT_ZUSTAENDE)
  assert.deepEqual(IDENTITAETSFELDER.slice(0, 4), ['documentId', 'tripId', 'originalItemId', 'ownerId'])
})

test('A02 Dokument bindet an Reise, Eigentümer und Originalplanpunkt', () => {
  const dokument = speichern(speicherMitReise())
  assert.equal(dokument.tripId, TRIP)
  assert.equal(dokument.ownerId, OWNER)
  assert.equal(dokument.originalItemId, ITEM)
  assert.equal(dokument.zustand, 'gespeichert')
  assert.equal(dokument.objektPfad, objektPfad(OWNER, TRIP, dokument.documentId))
  assert.equal(dokument.objektPfad.includes('beleg'), false)
})

test('A03 Unbekannte Original-ID und fremder Eigentümer werden abgewiesen', () => {
  const speicher = speicherMitReise()
  assert.throws(() => speicher.speichern({
    tripId: TRIP,
    originalItemId: 'fehlt',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    clientRef: 'c-fehlt',
    fileName: 'x.pdf',
    mimeType: 'application/pdf',
    bytes: PDF,
  }), /Unbekannte Original-ID/)
  assert.throws(() => speicher.speichern({
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: FREMD,
    erwartetOwnerId: OWNER,
    clientRef: 'c-fremd',
    fileName: 'x.pdf',
    mimeType: 'application/pdf',
    bytes: PDF,
  }), /Fremde Eigentümeridentität/)
  assert.equal(speicher.bestand().length, 0)
})

test('A04 MIME und Signatur müssen übereinstimmen', () => {
  const speicher = speicherMitReise()
  assert.equal(dateisignaturLesen(PDF), 'application/pdf')
  assert.equal(dateisignaturLesen(JPEG), 'image/jpeg')
  assert.throws(() => speichern(speicher, { mimeType: 'image/jpeg', bytes: PDF }), /nicht zulässig/)
  assert.throws(() => speichern(speicher, { fileName: 'x.html', mimeType: 'text/html', bytes: HTML }), /nicht zulässig/)
})

test('A05 Zwei-Phasen-Speichern ohne Erfolgsmeldung bei Teilfehler', () => {
  const speicher = speicherMitReise()
  speicher.adapterFehler = 'nach_reservierung'
  assert.throws(() => speichern(speicher), /Speichern fehlgeschlagen/)
  assert.equal(speicher.bestand()[0].zustand, 'speichern_fehlgeschlagen')
  assert.equal(speicher.objekte.size, 0)
})

test('A06 Unbestätigtes Objekt bleibt unsichtbar und wird bereinigt', () => {
  const speicher = speicherMitReise()
  speicher.adapterFehler = 'objekt_ohne_bestaetigung'
  assert.throws(() => speichern(speicher), /Speichern fehlgeschlagen/)
  assert.equal(speicher.bestand()[0].zustand, 'speichern_fehlgeschlagen')
  assert.throws(() => speicher.oeffnen({
    documentId: speicher.bestand()[0].documentId,
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  }), /nicht bestätigt gespeichert/)
  speicher.verwaisteBereinigen()
  assert.equal(speicher.bestand().length, 0)
  assert.equal(speicher.objekte.size, 0)
})

test('A07 Retry mit derselben clientRef erzeugt keine zweite Dokument-ID', () => {
  const speicher = speicherMitReise()
  const erst = speichern(speicher)
  const retry = speichern(speicher)
  assert.equal(retry.documentId, erst.documentId)
  assert.equal(speicher.bestand().length, 1)
})

test('A08 Retry nach verlorener Bestätigung schliesst denselben Auftrag ab', () => {
  const speicher = speicherMitReise()
  speicher.adapterFehler = 'nach_objekt'
  assert.throws(() => speichern(speicher), /Speichern fehlgeschlagen/)
  const retry = speichern(speicher)
  assert.equal(retry.zustand, 'gespeichert')
  assert.equal(speicher.bestand().length, 1)
})

test('A09 Retry-Konflikt bei abweichendem Inhalt', () => {
  const speicher = speicherMitReise()
  speichern(speicher)
  const anders = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x35, 0x0a])
  assert.throws(() => speichern(speicher, { bytes: anders }), /Retry-Konflikt/)
})

test('A10 Verwaistes Objekt ohne Metadaten wird erkannt und entfernt', () => {
  const speicher = speicherMitReise()
  speicher.objekte.set(objektPfad(OWNER, TRIP, 'doc-orphan'), PDF)
  const fund = speicher.verwaisteFinden()
  assert.equal(fund.ohneMetadaten.length, 1)
  speicher.verwaisteBereinigen()
  assert.equal(speicher.verwaisteFinden().ohneMetadaten.length, 0)
})

test('A11 Löschfehler bestätigt keine Löschung', () => {
  const speicher = speicherMitReise()
  const dokument = speichern(speicher)
  speicher.adapterFehler = 'loeschen'
  assert.throws(() => speicher.entfernen({
    documentId: dokument.documentId,
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  }), /Entfernen fehlgeschlagen/)
  assert.equal(speicher.bestand()[0].zustand, 'loeschen_fehlgeschlagen')
  assert.equal(speicher.objekte.size, 1)
})

test('A12 Bestätigtes Entfernen löscht Metadaten und Objekt', () => {
  const speicher = speicherMitReise()
  const dokument = speichern(speicher)
  speicher.entfernen({
    documentId: dokument.documentId,
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  })
  assert.equal(speicher.bestand().length, 0)
  assert.equal(speicher.objekte.size, 0)
})

test('A13 Planpunktlöschung setzt entscheid_offen ohne stilles Löschen', () => {
  const speicher = speicherMitReise()
  speichern(speicher)
  const betroffen = speicher.planpunktGeloescht(TRIP, ITEM, OWNER, OWNER)
  assert.equal(betroffen[0].zustand, 'planpunkt_geloescht_entscheid_offen')
  assert.equal(speicher.objekte.size, 1)
  assert.throws(() => speicher.entscheidPlanpunktUnterlagen({
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    entscheid: 'still',
  }), /ausdrücklichen Entscheid/)
  speicher.entscheidPlanpunktUnterlagen({
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    entscheid: 'loeschen',
  })
  assert.equal(speicher.bestand().length, 0)
})

test('A14 Reiselöschung entfernt Objekte vor der Abschlussmeldung', () => {
  const speicher = speicherMitReise()
  speichern(speicher)
  speicher.reiseLoeschen(TRIP, OWNER, OWNER)
  assert.equal(speicher.bestand().length, 0)
  assert.equal(speicher.objekte.size, 0)
  assert.equal(speicher.audit.at(-1).aktion, 'reise_geloescht')
})

test('A15 Kontolöschung erreicht alle Eigentümerobjekte', () => {
  const speicher = speicherMitReise()
  speichern(speicher)
  speicher.kontoLoeschen(OWNER, OWNER)
  assert.equal(speicher.objekte.size, 0)
  assert.equal(speicher.audit.at(-1).aktion, 'konto_geloescht')
})

test('A16 Export ist eigentümergebunden und ohne öffentliche URL', () => {
  const speicher = speicherMitReise()
  speichern(speicher)
  const exportiert = speicher.exportieren(OWNER, OWNER)
  assert.equal(exportiert.oeffentlicheUrl, null)
  assert.equal(exportiert.dokumente.length, 1)
  assert.throws(() => speicher.exportieren(FREMD, OWNER), /Fremde Eigentümeridentität/)
})

test('A17 Gastspeichern und unsichere Übernahme bleiben fail-closed', () => {
  const speicher = speicherMitReise()
  assert.throws(() => speichern(speicher, { art: 'gast' }), /Gastunterlagen/)
  assert.throws(() => speicher.gastUebernahme({
    dokumente: [{ documentId: 'doc-1', originalItemId: 'gast-item' }],
    neueTripId: 'konto-trip',
    kontoOwnerId: OWNER,
  }), /verlustfrei/)
})

test('A18 Übernahme mit stabiler Zuordnung erhält documentId', () => {
  const speicher = speicherMitReise()
  const ergebnis = speicher.gastUebernahme({
    dokumente: [{ documentId: 'doc-1', originalItemId: 'gast-item' }],
    zuordnung: { 'gast-item': 'konto-item' },
    neueTripId: 'konto-trip',
    kontoOwnerId: OWNER,
  })
  assert.equal(ergebnis.umgebunden[0].documentId, 'doc-1')
  assert.equal(ergebnis.umgebunden[0].originalItemId, 'konto-item')
})

test('A19 Übernahme ohne Mapping eines Dokuments bleibt gesperrt', () => {
  const speicher = speicherMitReise()
  assert.throws(() => speicher.gastUebernahme({
    dokumente: [{ documentId: 'doc-1', originalItemId: 'gast-item' }],
    zuordnung: { anderes: 'konto-item' },
    neueTripId: 'konto-trip',
    kontoOwnerId: OWNER,
  }), /stabile Planpunktzuordnung/)
})

test('A20 Kostenmodell bleibt CHF 0 und ohne Live-Kontingent', () => {
  const modell = kostenmodell()
  assert.equal(modell.jetztChf, 0)
  assert.equal(modell.ressourcenbuchung, false)
  assert.equal(modell.liveKontingent, 'BLOCKED')
  assert.equal(speicherbedarfMiB(SZENARIEN[0]), 160)
  assert.equal(speicherbedarfMiB(SZENARIEN[1]), 12000)
  assert.equal(speicherbedarfMiB(SZENARIEN[2]), 80000)
})

test('A21 Audit enthält keine Dokumentinhalte', () => {
  const speicher = speicherMitReise()
  speichern(speicher)
  const roh = JSON.stringify(speicher.audit)
  assert.equal(roh.includes('%PDF'), false)
  assert.equal(roh.includes('JVBERi0'), false)
})

test('A22 Öffnen prüft Reise, Planpunkt und Eigentümer', () => {
  const speicher = speicherMitReise()
  const dokument = speichern(speicher)
  assert.throws(() => speicher.oeffnen({
    documentId: dokument.documentId,
    tripId: 'andere-reise',
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  }), /Falsche Reise-ID/)
})

test('A23 Bestätigte Referenz ohne Objekt bleibt als ungeklärter Bestandsfall erhalten', () => {
  const speicher = speicherMitReise()
  const dokument = speichern(speicher)
  speicher.objekte.delete(dokument.objektPfad)
  const fund = speicher.verwaisteFinden()
  assert.deepEqual(fund.ohneObjekt, [dokument.documentId])
  assert.equal(fund.unbestaetigt.length, 0)
  speicher.verwaisteBereinigen()
  const rest = speicher.bestand()
  assert.equal(rest.length, 1)
  assert.equal(rest[0].documentId, dokument.documentId)
  assert.equal(rest[0].phase, 'bestaetigt')
  assert.equal(rest[0].speicherBestaetigt, true)
  assert.equal(rest[0].bestandUngeklaert, true)
  assert.equal(speicher.anzeige(OWNER, OWNER).vollstaendig, false)
  assert.deepEqual(speicher.anzeige(OWNER, OWNER).ungeklaerteFaelle, [dokument.documentId])
  assert.throws(() => speicher.exportieren(OWNER, OWNER), /Export unvollständig/)
  assert.throws(() => speicher.oeffnen({
    documentId: dokument.documentId,
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  }), /ohne Speicherobjekt/)
})

test('A24 Bereinigung entfernt nur unbestätigte Uploads, nicht bestätigte Altbestände', () => {
  const speicher = speicherMitReise()
  const bestaetigt = speichern(speicher, { clientRef: 'c-alt' })
  speicher.adapterFehler = 'objekt_ohne_bestaetigung'
  assert.throws(() => speichern(speicher, { clientRef: 'c-neu' }), /Speichern fehlgeschlagen/)
  speicher.objekte.delete(bestaetigt.objektPfad)
  speicher.verwaisteBereinigen()
  const rest = speicher.bestand()
  assert.equal(rest.length, 1)
  assert.equal(rest[0].documentId, bestaetigt.documentId)
  assert.equal(rest[0].clientRef, 'c-alt')
  assert.equal(speicher.verwaisteFinden().unbestaetigt.length, 0)
})

test('A25 Planpunktlöschung bestätigt keinen unbestätigten Speichervorgang', () => {
  const speicher = speicherMitReise()
  speicher.adapterFehler = 'nach_reservierung'
  assert.throws(() => speichern(speicher), /Speichern fehlgeschlagen/)
  const vorher = speicher.bestand()[0]
  assert.equal(vorher.speicherBestaetigt, false)
  assert.equal(vorher.zustand, 'speichern_fehlgeschlagen')
  const betroffen = speicher.planpunktGeloescht(TRIP, ITEM, OWNER, OWNER)
  assert.equal(betroffen[0].documentId, vorher.documentId)
  assert.equal(betroffen[0].phase, 'reserviert')
  assert.equal(betroffen[0].speicherBestaetigt, false)
  assert.equal(betroffen[0].planpunktGeloescht, true)
  assert.equal(betroffen[0].zustand, 'speichern_fehlgeschlagen')
  assert.notEqual(betroffen[0].zustand, 'planpunkt_geloescht_entscheid_offen')
  assert.notEqual(betroffen[0].zustand, 'gespeichert')
  assert.throws(() => speicher.oeffnen({
    documentId: vorher.documentId,
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  }), /nicht bestätigt gespeichert/)
  assert.equal(speicher.exportieren(OWNER, OWNER).dokumente.length, 0)
})

test('A26 Fehlgeschlagene Löschung verändert den vorherigen Bestätigungszustand nicht', () => {
  const speicher = speicherMitReise()
  speicher.adapterFehler = 'nach_reservierung'
  assert.throws(() => speichern(speicher, { clientRef: 'c-offen' }), /Speichern fehlgeschlagen/)
  const offen = speicher.bestand()[0]
  speicher.adapterFehler = 'loeschen'
  assert.throws(() => speicher.entfernen({
    documentId: offen.documentId,
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  }), /Entfernen fehlgeschlagen/)
  const nachher = speicher.bestand()[0]
  assert.equal(nachher.phase, 'reserviert')
  assert.equal(nachher.speicherBestaetigt, false)
  assert.equal(nachher.zustand, 'speichern_fehlgeschlagen')
  assert.notEqual(nachher.zustand, 'loeschen_fehlgeschlagen')
  assert.notEqual(nachher.zustand, 'gespeichert')
})

test('A27 Bestätigte Planpunktlöschung bleibt entscheid_offen und speicherseitig bestätigt', () => {
  const speicher = speicherMitReise()
  const dokument = speichern(speicher)
  const betroffen = speicher.planpunktGeloescht(TRIP, ITEM, OWNER, OWNER)
  assert.equal(betroffen[0].zustand, 'planpunkt_geloescht_entscheid_offen')
  assert.equal(betroffen[0].phase, 'bestaetigt')
  assert.equal(betroffen[0].speicherBestaetigt, true)
  const geoeffnet = speicher.oeffnen({
    documentId: dokument.documentId,
    tripId: TRIP,
    originalItemId: ITEM,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  })
  assert.equal(geoeffnet.dokument.speicherBestaetigt, true)
  assert.equal(speicher.exportieren(OWNER, OWNER).dokumente.length, 1)
})

test('A28 Sechs Produktzustände bleiben unverändert', () => {
  assert.deepEqual(veroeffentlichteZustaende(), [
    'ausgewaehlt',
    'speichern_ausstehend',
    'speichern_fehlgeschlagen',
    'gespeichert',
    'loeschen_fehlgeschlagen',
    'planpunkt_geloescht_entscheid_offen',
  ])
})

test('A29 Planpunktlöschung weist fremden Eigentümer ohne Bestandsänderung ab', () => {
  const speicher = speicherMitReise()
  const dokument = speichern(speicher)
  const vorher = JSON.stringify(speicher.bestand())
  assert.throws(() => speicher.planpunktGeloescht(TRIP, ITEM, FREMD, FREMD), /Fremde Eigentümeridentität/)
  assert.equal(JSON.stringify(speicher.bestand()), vorher)
  assert.equal(speicher.bestand()[0].documentId, dokument.documentId)
  assert.equal(speicher.bestand()[0].planpunktGeloescht, false)
  assert.equal(speicher.bestand()[0].zustand, 'gespeichert')
  assert.equal(speicher.reisen.get(TRIP).itemIds.has(ITEM), true)
  assert.equal(speicher.objekte.size, 1)
})

test('A30 Retry bei fehlendem Objekt meldet keinen Speichererfolg und legt keine neue Identität an', () => {
  const speicher = speicherMitReise()
  const dokument = speichern(speicher)
  speicher.objekte.delete(dokument.objektPfad)
  assert.throws(() => speichern(speicher), /bestätigter Bestand ungeklärt/)
  const rest = speicher.bestand()
  assert.equal(rest.length, 1)
  assert.equal(rest[0].documentId, dokument.documentId)
  assert.equal(rest[0].clientRef, 'c-1')
  assert.equal(rest[0].bestandUngeklaert, true)
  assert.equal(rest[0].phase, 'bestaetigt')
  assert.equal(speicher.objekte.size, 0)
  assert.equal(speicher.anzeige(OWNER, OWNER).vollstaendig, false)
  assert.throws(() => speicher.exportieren(OWNER, OWNER), /Export unvollständig/)
})
