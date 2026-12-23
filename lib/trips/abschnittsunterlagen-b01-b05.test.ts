import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { gastreiseSpeichern } from '@/lib/trips/gastspeicher'
import {
  IsolierterDokumentenspeicher,
  dokumentAuswahlBestaetigen,
  dokumentAuswahlLesen,
  dokumentAuswahlSchema,
  dokumentMetadatenLesen,
  gastPersistenzOhneDokumentinhalt,
  kanonischerDokumentenbestand,
  reiseJsonOhneDokumentvertrag,
  reiseaenderungSchleustKeineDokumenteEin,
  vorbereiteterAbschnittsunterlagenVertrag,
  whatIfDarfDokumenteNichtVeraendern,
} from '@/lib/trips/abschnittsunterlagen'
import type { Trip } from '@/types/trips'

const VERTRAG: typeof vorbereiteterAbschnittsunterlagenVertrag = vorbereiteterAbschnittsunterlagenVertrag
const OWNER = 'owner-synth'
const FREMD = 'owner-fremd'
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a])
const PDF2 = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x35, 0x0a])

function reise(): Trip {
  const basis = aufenthaltFixture()
  const flug = aufenthaltFlugFixture().days[0]!.items[0]!
  basis.days[0]!.items = [...basis.days[0]!.items, { ...flug, dayId: 'day-1', stageId: 'stage-a' }]
  basis.days[2]!.items = [n12Punkt({
    id: 'act-1', kind: 'activity', title: 'TEST Markt', dayId: 'day-3', stageId: 'stage-b',
  })]
  return basis
}

function auswahl(fileName = 'beleg-test.pdf', bytes = PDF) {
  return dokumentAuswahlLesen({ fileName, mimeType: 'application/pdf', bytes })
}

function speichern(speicher: IsolierterDokumentenspeicher, aktuell: Trip, clientRef: string, fileName = 'beleg-test.pdf', bytes = PDF) {
  return speicher.speichern({
    vertrag: VERTRAG,
    reise: aktuell,
    originalItemId: 'stay',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    clientRef,
    expectedRevision: speicher.revision(),
    auswahl: auswahl(fileName, bytes),
  })
}

function stand(speicher: IsolierterDokumentenspeicher, aktuell: Trip) {
  return {
    revision: speicher.revision(),
    bestand: kanonischerDokumentenbestand(speicher.alleFuerReise(aktuell.id, OWNER, OWNER)),
  }
}

test('B01 Entfernen prüft Eigentümer, Reise, Planpunkt und Dokument wie Öffnen', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, aktuell, 'c-1')
  const vorher = stand(speicher, aktuell)

  assert.throws(() => speicher.entfernen({
    vertrag: VERTRAG, documentId: dokument.documentId, tripId: aktuell.id, originalItemId: 'stay',
    ownerId: FREMD, erwartetOwnerId: FREMD, expectedRevision: speicher.revision(),
  }), /Fremde Eigentümeridentität/)
  assert.throws(() => speicher.entfernen({
    vertrag: VERTRAG, documentId: dokument.documentId, tripId: 'trip-fremd', originalItemId: 'stay',
    ownerId: OWNER, erwartetOwnerId: OWNER, expectedRevision: speicher.revision(),
  }), /Falsche Reise-ID/)
  assert.throws(() => speicher.entfernen({
    vertrag: VERTRAG, documentId: dokument.documentId, tripId: aktuell.id, originalItemId: 'roundtrip',
    ownerId: OWNER, erwartetOwnerId: OWNER, expectedRevision: speicher.revision(),
  }), /Unbekannte Original-ID/)
  assert.throws(() => speicher.oeffnen({
    vertrag: VERTRAG, documentId: dokument.documentId, tripId: aktuell.id, originalItemId: 'stay',
    ownerId: FREMD, erwartetOwnerId: FREMD,
  }), /Fremde Eigentümeridentität/)
  assert.deepEqual(stand(speicher, aktuell), vorher)
})

test('B01 Abgelehnte Operationen ändern weder Dokumente noch Revision', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  speichern(speicher, aktuell, 'c-1')
  const vorher = stand(speicher, aktuell)
  assert.throws(() => speicher.speichern({
    vertrag: VERTRAG, reise: aktuell, originalItemId: 'stay', ownerId: FREMD, erwartetOwnerId: OWNER,
    clientRef: 'c-2', expectedRevision: speicher.revision(), auswahl: auswahl(),
  }), /Fremde Eigentümeridentität/)
  assert.throws(() => speicher.liste(aktuell.id, 'stay', FREMD, OWNER), /Fremde Eigentümeridentität/)
  assert.deepEqual(stand(speicher, aktuell), vorher)
})

test('B02 What-if vergleicht den vollständigen kanonischen Bestand', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, aktuell, 'c-1')
  whatIfDarfDokumenteNichtVeraendern([dokument], [{ ...dokument }])
  assert.throws(() => whatIfDarfDokumenteNichtVeraendern([dokument], [{ ...dokument, ownerId: FREMD }]), /What-if/)
  assert.throws(() => whatIfDarfDokumenteNichtVeraendern([dokument], [{ ...dokument, displayName: 'anders.pdf' }]), /What-if/)
  assert.throws(() => whatIfDarfDokumenteNichtVeraendern([dokument], [{ ...dokument, zustand: 'loeschen_fehlgeschlagen' }]), /What-if/)
  assert.throws(() => whatIfDarfDokumenteNichtVeraendern([dokument], [{ ...dokument, revision: dokument.revision + 1 }]), /What-if/)
  assert.throws(() => whatIfDarfDokumenteNichtVeraendern([dokument], [{ ...dokument, originalItemId: 'roundtrip' }]), /What-if/)
})

test('B02 Reiseänderung schützt denselben Originalbestand und zulässige Verschiebung', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, aktuell, 'c-1')
  reiseaenderungSchleustKeineDokumenteEin([dokument], [{ ...dokument }])
  assert.throws(() => reiseaenderungSchleustKeineDokumenteEin([dokument], []), /einschleusen/)
  assert.throws(() => reiseaenderungSchleustKeineDokumenteEin([dokument], [{ ...dokument, tripId: 'trip-anders' }]), /einschleusen/)
  const verschoben = { ...dokument }
  reiseaenderungSchleustKeineDokumenteEin([dokument], [verschoben])
  assert.equal(verschoben.documentId, dokument.documentId)
  assert.equal(verschoben.originalItemId, 'stay')
})

test('B03 Speichergrenze wendet das Metadatenschema und die Auswahlprüfung an', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, aktuell, 'c-1')
  assert.equal(dokumentMetadatenLesen(dokument).byteSize, PDF.byteLength)
  assert.equal(dokumentAuswahlSchema.parse({ displayName: 'beleg-test.pdf', mimeType: 'application/pdf', byteSize: PDF.byteLength }).byteSize, PDF.byteLength)
  assert.equal(dokumentAuswahlBestaetigen(auswahl()).byteSize, PDF.byteLength)
  assert.throws(() => speicher.speichern({
    vertrag: VERTRAG, reise: aktuell, originalItemId: 'stay', ownerId: OWNER, erwartetOwnerId: OWNER,
    clientRef: 'c-bad', expectedRevision: speicher.revision(),
    auswahl: { displayName: 'beleg-test.pdf', mimeType: 'application/pdf', byteSize: 1, bytes: PDF },
  }), /stimmen nicht überein/)
})

test('B03 Retry nur bei gleichem Auftrag, sonst Konflikt ohne zweite ID', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const erst = speichern(speicher, aktuell, 'retry-1')
  const retry = speicher.speichern({
    vertrag: VERTRAG, reise: aktuell, originalItemId: 'stay', ownerId: OWNER, erwartetOwnerId: OWNER,
    clientRef: 'retry-1', expectedRevision: 0, auswahl: auswahl(),
  })
  assert.equal(retry.documentId, erst.documentId)
  assert.throws(() => speicher.speichern({
    vertrag: VERTRAG, reise: aktuell, originalItemId: 'stay', ownerId: OWNER, erwartetOwnerId: OWNER,
    clientRef: 'retry-1', expectedRevision: speicher.revision(), auswahl: auswahl('anders-test.pdf', PDF2),
  }), /Retry-Konflikt/)
  assert.equal(speicher.liste(aktuell.id, 'stay', OWNER, OWNER).length, 1)
})

test('B03 Zurückgegebene Referenzen verändern den gespeicherten Bestand nicht', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, aktuell, 'c-1')
  dokument.displayName = 'mutiert.pdf'
  const geoeffnet = speicher.oeffnen({
    vertrag: VERTRAG, documentId: dokument.documentId, tripId: aktuell.id, originalItemId: 'stay',
    ownerId: OWNER, erwartetOwnerId: OWNER,
  })
  geoeffnet.dokument.displayName = 'auch-mutiert.pdf'
  geoeffnet.bytes[0] = 0
  const gelesen = speicher.oeffnen({
    vertrag: VERTRAG, documentId: dokument.documentId, tripId: aktuell.id, originalItemId: 'stay',
    ownerId: OWNER, erwartetOwnerId: OWNER,
  })
  assert.equal(gelesen.dokument.displayName, 'beleg-test.pdf')
  assert.equal(gelesen.bytes[0], 0x25)
})

test('B05 Isolierter Datenvertrag ohne Dokumentinhalt in Gastpersistenz, Logs und Freigabe', () => {
  const vorher = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const ablage = new Map<string, string>()
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => ablage.get(key) ?? null,
        setItem: (key: string, value: string) => ablage.set(key, value),
        removeItem: (key: string) => ablage.delete(key),
      },
    },
  })
  try {
    const aktuell = aufenthaltFixture()
    gastreiseSpeichern(aktuell)
    const roh = [...ablage.values()].join('\n')
    assert.equal(gastPersistenzOhneDokumentinhalt(roh), true)
    assert.equal(reiseJsonOhneDokumentvertrag(aktuell), true)
    const speicher = new IsolierterDokumentenspeicher()
    speichern(speicher, aktuell, 'c-1', 'geheim-test.pdf')
    assert.equal(gastPersistenzOhneDokumentinhalt([...ablage.values()].join('\n')), true)
    assert.doesNotMatch(speicher.letzteProtokollzeile, /geheim|%PDF|JVBERi0/)
    assert.equal(speicher.alleFuerReise(aktuell.id, FREMD, FREMD).length, 0)
    assert.match(readFileSync('lib/trips/abschnittsunterlagen.ts', 'utf8'), /Not a malware or content scan/)
    assert.doesNotMatch(readFileSync('lib/trips/abschnittsunterlagen.ts', 'utf8'), /fetch\(|storage\.from|createSignedUrl/)
  } finally {
    if (vorher) Object.defineProperty(globalThis, 'window', vorher)
    else delete (globalThis as { window?: unknown }).window
  }
})
