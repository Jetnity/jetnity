import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { gastreiseSpeichern } from '@/lib/trips/gastspeicher'
import { kommerziellErhalten } from '@/lib/reiseaenderung/geschuetzt'
import {
  ABSCHNITTSUNTERLAGEN_GESPERRT,
  ABSCHNITTSUNTERLAGEN_UEBERNAHME_GESPERRT,
  IsolierterDokumentenspeicher,
  abschnittsunterlagenUebernahmePruefen,
  anzeigenameSicher,
  dateisignaturLesen,
  DOKUMENT_KATEGORIEN,
  DOKUMENT_ZUSTAENDE,
  dokumentAuswahlLesen,
  dokumentMetadatenSchema,
  dokumenteBeiVerschiebungErhalten,
  gastPersistenzOhneDokumentinhalt,
  kommerzielleFelderUnveraendert,
  keineOeffentlicheDokumentUrl,
  neuerPlanpunktUebernimmtKeineDokumente,
  originalPlanpunkt,
  reiseaenderungSchleustKeineDokumenteEin,
  sicheresDokumentProtokoll,
  VORGESCHLAGENE_MAX_ANZEIGENAME,
  VORGESCHLAGENE_MAX_DATEIGROESSE,
  VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT,
  vorbereiteterAbschnittsunterlagenVertrag,
  whatIfDarfDokumenteNichtVeraendern,
  ZULAESSIGE_MIME_TYPEN,
} from '@/lib/trips/abschnittsunterlagen'
import type { Trip } from '@/types/trips'

const VERTRAG: typeof vorbereiteterAbschnittsunterlagenVertrag = vorbereiteterAbschnittsunterlagenVertrag
const OWNER = 'owner-synth'
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a])
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])

function reise(): Trip {
  const basis = aufenthaltFixture()
  const flug = aufenthaltFlugFixture().days[0]!.items[0]!
  basis.days[0]!.items = [...basis.days[0]!.items, { ...flug, dayId: 'day-1', stageId: 'stage-a' }]
  basis.days[2]!.items = [n12Punkt({
    id: 'act-1', kind: 'activity', title: 'TEST Markt', dayId: 'day-3', stageId: 'stage-b',
    priceAmount: 40, priceCurrency: 'USD',
  })]
  basis.days[3]!.items = [n12Punkt({
    id: 'car-1', kind: 'rental_car', title: 'TEST Mietwagen', dayId: 'day-4', stageId: 'stage-b',
  })]
  return basis
}

function auswahl(fileName: string, mimeType: string, bytes: Uint8Array) {
  return dokumentAuswahlLesen({ fileName, mimeType, bytes })
}

function speichern(
  speicher: IsolierterDokumentenspeicher,
  aktuell: Trip,
  originalItemId: string,
  clientRef: string,
  fileName = 'beleg-test.pdf',
  mimeType = 'application/pdf',
  bytes = PDF,
) {
  return speicher.speichern({
    vertrag: VERTRAG,
    reise: aktuell,
    originalItemId,
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    clientRef,
    expectedRevision: speicher.revision(),
    auswahl: auswahl(fileName, mimeType, bytes),
  })
}

function speicherMitFenster() {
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
  return {
    roh: () => [...ablage.values()].join('\n'),
    zurueck: () => {
      if (vorher) Object.defineProperty(globalThis, 'window', vorher)
      else delete (globalThis as { window?: unknown }).window
    },
  }
}

test('D01 Dokument einem eindeutigen Originalplanpunkt zuordnen', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  assert.equal(dokument.originalItemId, 'stay')
  assert.equal(dokument.tripId, aktuell.id)
  assert.equal(originalPlanpunkt(aktuell, 'stay')?.id, 'stay')
  assert.equal(dokument.displayName.includes('/'), false)
})

test('D02 Flugunterlage', () => {
  const dokument = speichern(new IsolierterDokumentenspeicher(), reise(), 'roundtrip', 'c-flug')
  assert.equal(dokument.originalItemId, 'roundtrip')
  assert.equal(dokument.mimeType, 'application/pdf')
})

test('D03 Unterkunftsunterlage', () => {
  const dokument = speichern(new IsolierterDokumentenspeicher(), reise(), 'stay', 'c-stay', 'hotel-test.jpg', 'image/jpeg', JPEG)
  assert.equal(dokument.originalItemId, 'stay')
  assert.equal(dokument.mimeType, 'image/jpeg')
})

test('D04 Mobilitätsunterlage', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  assert.equal(speichern(speicher, aktuell, 'ferry', 'c-ferry').originalItemId, 'ferry')
  assert.equal(speichern(speicher, aktuell, 'car-1', 'c-car').originalItemId, 'car-1')
})

test('D05 Aktivitätsunterlage', () => {
  const dokument = speichern(new IsolierterDokumentenspeicher(), reise(), 'act-1', 'c-act', 'aktiv-test.png', 'image/png', PNG)
  assert.equal(dokument.originalItemId, 'act-1')
})

test('D06 Mehrere Dokumente am selben Planpunkt', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  speichern(speicher, aktuell, 'roundtrip', 'c-a')
  speichern(speicher, aktuell, 'roundtrip', 'c-b', 'sitz-test.png', 'image/png', PNG)
  const liste = speicher.liste(aktuell.id, 'roundtrip', OWNER, OWNER)
  assert.equal(liste.length, 2)
  assert.notEqual(liste[0]!.documentId, liste[1]!.documentId)
})

test('D07 Unbekannte Original-ID abweisen', () => {
  const speicher = new IsolierterDokumentenspeicher()
  assert.throws(() => speichern(speicher, reise(), 'fehlt', 'c-x'), /Unbekannte Original-ID/)
  assert.equal(speicher.alleFuerReise(reise().id, OWNER, OWNER).length, 0)
})

test('D08 Falsche Reise-ID abweisen', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  assert.throws(() => speicher.oeffnen({
    vertrag: VERTRAG,
    documentId: dokument.documentId,
    tripId: 'trip-fremd',
    originalItemId: 'stay',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  }), /Falsche Reise-ID/)
})

test('D09 Fremde Eigentümeridentität abweisen', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  assert.throws(() => speicher.speichern({
    vertrag: VERTRAG,
    reise: aktuell,
    originalItemId: 'stay',
    ownerId: 'owner-fremd',
    erwartetOwnerId: OWNER,
    clientRef: 'c-fremd',
    expectedRevision: 0,
    auswahl: auswahl('beleg-test.pdf', 'application/pdf', PDF),
  }), /Fremde Eigentümeridentität/)
})

test('D10 Dokumentenidentität bleibt bei Tagesverschiebung erhalten', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  const verschoben = {
    ...aktuell,
    days: aktuell.days.map((tag) => ({
      ...tag,
      items: tag.items.filter((item) => item.id !== 'stay'),
    })),
  }
  verschoben.days[3]!.items = [...verschoben.days[3]!.items, { ...originalPlanpunkt(aktuell, 'stay')!, dayId: 'day-4' }]
  const erhalten = dokumenteBeiVerschiebungErhalten(speicher.liste(aktuell.id, 'stay', OWNER, OWNER), 'stay')
  assert.equal(erhalten[0]!.documentId, dokument.documentId)
  assert.equal(erhalten[0]!.originalItemId, 'stay')
  assert.equal(originalPlanpunkt(verschoben, 'stay')?.dayId, 'day-4')
})

test('D11 Dokumentenidentität bleibt bei Etappenverschiebung erhalten', () => {
  const aktuell = reise()
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, aktuell, 'ferry', 'c-1')
  const verschoben = structuredClone(aktuell)
  const punkt = originalPlanpunkt(verschoben, 'ferry')!
  punkt.stageId = 'stage-b'
  const erhalten = dokumenteBeiVerschiebungErhalten([dokument], 'ferry')
  assert.equal(erhalten[0]!.documentId, dokument.documentId)
  assert.equal(originalPlanpunkt(verschoben, 'ferry')?.id, 'ferry')
})

test('D12 Neuer Planpunkt übernimmt keine fremden Dokumente', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  speichern(speicher, aktuell, 'stay', 'c-1')
  const neu = neuerPlanpunktUebernimmtKeineDokumente(speicher.alleFuerReise(aktuell.id, OWNER, OWNER), 'stay-neu')
  assert.equal(neu.length, 0)
})

test('D13 PDF-Vertrag', () => {
  assert.equal(dateisignaturLesen(PDF), 'application/pdf')
  const gelesen = auswahl('ticket-test.pdf', 'application/pdf', PDF)
  assert.equal(gelesen.mimeType, 'application/pdf')
  assert.equal(gelesen.byteSize, PDF.byteLength)
  assert.deepEqual([...ZULAESSIGE_MIME_TYPEN], ['application/pdf', 'image/jpeg', 'image/png'])
  assert.equal(VORGESCHLAGENE_MAX_DATEIGROESSE, 10 * 1024 * 1024)
  assert.equal(VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT, 20)
  assert.equal(VORGESCHLAGENE_MAX_ANZEIGENAME, 180)
  assert.equal(DOKUMENT_KATEGORIEN.includes('flugticket'), true)
  assert.equal(DOKUMENT_ZUSTAENDE.includes('gespeichert'), true)
  const dokument = speichern(new IsolierterDokumentenspeicher(), reise(), 'roundtrip', 'c-schema')
  assert.equal(dokumentMetadatenSchema.parse(dokument).documentId, dokument.documentId)
})

test('D14 JPEG-/PNG-Vertrag', () => {
  assert.equal(auswahl('foto-test.jpg', 'image/jpeg', JPEG).mimeType, 'image/jpeg')
  assert.equal(auswahl('karte-test.png', 'image/png', PNG).mimeType, 'image/png')
})

test('D15 Unzulässige Dateitypen abweisen', () => {
  const html = new TextEncoder().encode('<html></html>')
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
  const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04])
  assert.throws(() => auswahl('x.html', 'text/html', html), /nicht zulässig/)
  assert.throws(() => auswahl('x.svg', 'image/svg+xml', svg), /nicht zulässig/)
  assert.throws(() => auswahl('x.zip', 'application/zip', zip), /nicht zulässig/)
  assert.throws(() => auswahl('x.exe', 'application/octet-stream', new Uint8Array([0x4d, 0x5a])), /nicht zulässig/)
})

test('D16 Widersprüchliche Dateitypmetadaten abweisen', () => {
  assert.throws(() => auswahl('ticket-test.pdf', 'image/png', PDF), /stimmen nicht überein/)
  assert.throws(() => auswahl('foto-test.jpg', 'application/pdf', JPEG), /stimmen nicht überein/)
})

test('D17 Sichere Behandlung langer und ungewöhnlicher Dateinamen', () => {
  assert.equal(anzeigenameSicher('../../etc/passwd'), 'passwd')
  assert.equal(anzeigenameSicher('C:\\\\temp\\\\ticket.pdf'), 'ticket.pdf')
  const lang = `${'A'.repeat(200)}.pdf`
  assert.equal(anzeigenameSicher(lang).length, 180)
  assert.throws(() => anzeigenameSicher('..'), /ungültig/)
  assert.throws(() => anzeigenameSicher(''), /ungültig/)
})

test('D18 Ungültige Dateigrössen abweisen', () => {
  assert.throws(() => auswahl('leer.pdf', 'application/pdf', new Uint8Array()), /Dateigrösse/)
  const zuGross = new Uint8Array(10 * 1024 * 1024 + 1)
  zuGross.set(PDF)
  assert.throws(() => auswahl('gross.pdf', 'application/pdf', zuGross), /Dateigrösse/)
})

test('D19 Auswahl abbrechen ohne Speicherwirkung', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const gelesen = auswahl('beleg-test.pdf', 'application/pdf', PDF)
  assert.equal(gelesen.displayName, 'beleg-test.pdf')
  assert.equal(speicher.revision(), 0)
  assert.equal(speicher.alleFuerReise(reise().id, OWNER, OWNER).length, 0)
})

test('D20 Fehlgeschlagener Upload ohne falsche Erfolgsmeldung', () => {
  const speicher = new IsolierterDokumentenspeicher()
  speicher.adapterFehler = 'speichern'
  assert.throws(() => speichern(speicher, reise(), 'stay', 'c-1'), /Speichern fehlgeschlagen/)
  assert.equal(speicher.liste(reise().id, 'stay', OWNER, OWNER).length, 0)
  assert.equal(speicher.revision(), 0)
})

test('D21 Retry ohne doppelte Dokumentenidentität', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  const erst = speichern(speicher, aktuell, 'stay', 'retry-1')
  const retry = speicher.speichern({
    vertrag: VERTRAG,
    reise: aktuell,
    originalItemId: 'stay',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    clientRef: 'retry-1',
    expectedRevision: 0,
    auswahl: auswahl('beleg-test.pdf', 'application/pdf', PDF),
  })
  assert.equal(retry.documentId, erst.documentId)
  assert.equal(speicher.liste(aktuell.id, 'stay', OWNER, OWNER).length, 1)
})

test('D22 Fehlgeschlagener Download ohne Datenfreigabe', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  speicher.adapterFehler = 'laden'
  assert.throws(() => speicher.oeffnen({
    vertrag: VERTRAG,
    documentId: dokument.documentId,
    tripId: aktuell.id,
    originalItemId: 'stay',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
  }), /Öffnen fehlgeschlagen/)
})

test('D23 Löschfehler ohne falsche Löschbestätigung', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  speicher.adapterFehler = 'loeschen'
  assert.throws(() => speicher.entfernen({
    vertrag: VERTRAG,
    documentId: dokument.documentId,
    tripId: aktuell.id,
    originalItemId: 'stay',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    expectedRevision: speicher.revision(),
  }), /Entfernen fehlgeschlagen/)
  const rest = speicher.liste(aktuell.id, 'stay', OWNER, OWNER)
  assert.equal(rest.length, 1)
  assert.equal(rest[0]!.zustand, 'loeschen_fehlgeschlagen')
})

test('D24 Dokumentenlebenszyklus bei Planpunktlöschung', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  speichern(speicher, aktuell, 'stay', 'c-1')
  const offen = speicher.planpunktGeloescht(aktuell.id, 'stay', OWNER, OWNER)
  assert.equal(offen.length, 1)
  assert.equal(offen[0]!.zustand, 'planpunkt_geloescht_entscheid_offen')
  assert.equal(speicher.liste(aktuell.id, 'stay', OWNER, OWNER).length, 1)
})

test('D25 Keine verwaisten Referenzen im isolierten Vertrag', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  speicher.entfernen({
    vertrag: VERTRAG,
    documentId: dokument.documentId,
    tripId: aktuell.id,
    originalItemId: 'stay',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    expectedRevision: speicher.revision(),
  })
  assert.deepEqual(speicher.verwaisteReferenzen(), [])
  assert.equal(speicher.liste(aktuell.id, 'stay', OWNER, OWNER).length, 0)
})

test('D26 What-if schützt Originaldokumente', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  whatIfDarfDokumenteNichtVeraendern([dokument], [{ ...dokument }])
  assert.throws(() => whatIfDarfDokumenteNichtVeraendern([dokument], []), /What-if/)
  const geschuetzt = kommerziellErhalten(aktuell, aktuell)
  assert.equal(originalPlanpunkt(geschuetzt, 'stay')?.id, 'stay')
})

test('D27 Reiseänderung schleust keine Dokumente ein', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  reiseaenderungSchleustKeineDokumenteEin([dokument], [dokument])
  assert.throws(() => reiseaenderungSchleustKeineDokumenteEin([dokument], [dokument, { ...dokument, documentId: 'doc-fremd' }]), /einschleusen/)
})

test('D28 Revisionskonflikt', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  speichern(speicher, aktuell, 'stay', 'c-1')
  assert.throws(() => speicher.speichern({
    vertrag: VERTRAG,
    reise: aktuell,
    originalItemId: 'stay',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    clientRef: 'c-2',
    expectedRevision: 0,
    auswahl: auswahl('zwei-test.pdf', 'application/pdf', PDF),
  }), /Revisionskonflikt/)
})

test('D29 Keine Dokumentinhalte in Gastpersistenz', () => {
  const fenster = speicherMitFenster()
  try {
    const aktuell = aufenthaltFixture()
    gastreiseSpeichern(aktuell)
    const roh = fenster.roh()
    assert.equal(gastPersistenzOhneDokumentinhalt(roh), true)
    assert.doesNotMatch(roh, /doc-1|application\/pdf|unterlage/)
    const speicher = new IsolierterDokumentenspeicher()
    speichern(speicher, aktuell, 'stay', 'c-1')
    assert.equal(gastPersistenzOhneDokumentinhalt(fenster.roh()), true)
  } finally { fenster.zurueck() }
})

test('D30 Keine unsichere Gastübernahme', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const dokument = speichern(speicher, reise(), 'stay', 'c-1')
  assert.throws(() => abschnittsunterlagenUebernahmePruefen([dokument]), new RegExp(ABSCHNITTSUNTERLAGEN_UEBERNAHME_GESPERRT))
  assert.throws(() => abschnittsunterlagenUebernahmePruefen([dokument], VERTRAG), new RegExp(ABSCHNITTSUNTERLAGEN_UEBERNAHME_GESPERRT))
})

test('D31 Keine öffentlichen Dokumentenlinks', () => {
  const dokument = speichern(new IsolierterDokumentenspeicher(), reise(), 'stay', 'c-1')
  assert.equal(keineOeffentlicheDokumentUrl(dokument.documentId), true)
  assert.equal(keineOeffentlicheDokumentUrl('https://example.com/file.pdf'), false)
  assert.equal(dokument.documentId.startsWith('http'), false)
})

test('D32 Keine automatische Freigabe an andere Nutzer', () => {
  const speicher = new IsolierterDokumentenspeicher()
  const aktuell = reise()
  const dokument = speichern(speicher, aktuell, 'stay', 'c-1')
  assert.throws(() => speicher.oeffnen({
    vertrag: VERTRAG,
    documentId: dokument.documentId,
    tripId: aktuell.id,
    originalItemId: 'stay',
    ownerId: 'owner-fremd',
    erwartetOwnerId: OWNER,
  }), /Fremde Eigentümeridentität/)
  assert.throws(() => speicher.liste(aktuell.id, 'stay', 'owner-fremd', OWNER), /Fremde Eigentümeridentität/)
  assert.equal(speicher.liste(aktuell.id, 'stay', OWNER, OWNER).length, 1)
})

test('D33 Keine Dokumentinhalte in Logs oder Analytics', () => {
  const speicher = new IsolierterDokumentenspeicher()
  speichern(speicher, reise(), 'stay', 'c-1', 'geheim-test.pdf')
  assert.match(speicher.letzteProtokollzeile, /^unterlage doc-1 reise /)
  assert.doesNotMatch(speicher.letzteProtokollzeile, /geheim|%PDF|JVBERi0/)
  assert.doesNotMatch(sicheresDokumentProtokoll({
    documentId: 'doc-1', tripId: 'trip-white-mint', originalItemId: 'stay', zustand: 'gespeichert',
  }), /pdf|jpeg|png/)
  assert.doesNotMatch(readFileSync('lib/trips/abschnittsunterlagen.ts', 'utf8'), /analytics|gtag|posthog/i)
})

test('D34 Keine Buchungsstatusänderung', () => {
  const aktuell = reise()
  const vorher = originalPlanpunkt(aktuell, 'stay')!
  speichern(new IsolierterDokumentenspeicher(), aktuell, 'stay', 'c-1')
  const nachher = originalPlanpunkt(aktuell, 'stay')!
  assert.equal(kommerzielleFelderUnveraendert(vorher, nachher), true)
  assert.equal(nachher.bookingStatus, 'unconfirmed')
})

test('D35 Keine Preis- oder Commercial-Provenance-Änderung', () => {
  const aktuell = reise()
  const vorher = originalPlanpunkt(aktuell, 'act-1')!
  speichern(new IsolierterDokumentenspeicher(), aktuell, 'act-1', 'c-1')
  const nachher = originalPlanpunkt(aktuell, 'act-1')!
  assert.equal(nachher.priceAmount, 40)
  assert.equal(nachher.priceCurrency, 'USD')
  assert.equal(kommerzielleFelderUnveraendert(vorher, nachher), true)
  assert.doesNotMatch(readFileSync('lib/trips/abschnittsunterlagen.ts', 'utf8'), /commercialSnapshot|retrievedAt|kostenbild/)
})

test('D36 Keine automatische Aktivierung durch Build', () => {
  for (const datei of [
    'components/trips/GastArbeitsbereich.tsx',
    'components/trips/KontoArbeitsbereich.tsx',
    'components/trips/TripWorkspace.tsx',
    'components/trips/PlanpunktEditor.tsx',
    'components/trips/FlugBestand.tsx',
    'lib/trips/aktionen.ts',
    'lib/trips/gastspeicher.ts',
  ]) {
    assert.doesNotMatch(readFileSync(datei, 'utf8'), /vorbereiteterAbschnittsunterlagenVertrag|AbschnittsunterlagenBereich/)
  }
  assert.throws(() => new IsolierterDokumentenspeicher().speichern({
    reise: reise(),
    originalItemId: 'stay',
    ownerId: OWNER,
    erwartetOwnerId: OWNER,
    clientRef: 'c-1',
    expectedRevision: 0,
    auswahl: auswahl('beleg-test.pdf', 'application/pdf', PDF),
  }), new RegExp(ABSCHNITTSUNTERLAGEN_GESPERRT))
})

test('D37 Keine echten Uploads oder Providerrequests', () => {
  const quelle = readFileSync('lib/trips/abschnittsunterlagen.ts', 'utf8')
  assert.doesNotMatch(quelle, /fetch\(|storage\.from|createSignedUrl|supabase/)
  assert.doesNotMatch(readFileSync('components/trips/AbschnittsunterlagenBereich.tsx', 'utf8'), /fetch\(|storage\.from/)
})

test('D38 Keine Speicherinstallation oder zusätzlichen Kosten', () => {
  assert.doesNotMatch(readFileSync('package.json', 'utf8'), /abschnittsunterlagen/)
  assert.equal(readFileSync('types/trips.ts', 'utf8').includes('documentId'), false)
  const migrationen = readFileSync('supabase/config.toml', 'utf8')
  assert.match(migrationen, /\[storage\]/)
  assert.doesNotMatch(readFileSync('lib/trips/abschnittsunterlagen.ts', 'utf8'), /insert into storage|create policy/i)
})

test('D39 Kompatibilität mit allen bisherigen Workspace-Verträgen', () => {
  for (const datei of [
    'lib/trips/unterkunft-nutzerpreis.ts',
    'lib/trips/eigene-autofahrt.ts',
    'lib/trips/endpunkt-zeitzonen.ts',
    'lib/trips/flugnummer-segment.ts',
    'lib/trips/preiszeitpunkt-herkunft.ts',
    'lib/trips/weitere-nutzerpreise.ts',
  ]) {
    assert.match(readFileSync(datei, 'utf8'), /vorbereiteter/)
  }
  assert.equal(readFileSync('types/trips.ts').byteLength, 17666)
})

test('D40 Deaktivierter normaler Produktpfad', () => {
  assert.doesNotMatch(readFileSync('components/trips/TripWorkspacePlan.tsx', 'utf8'), /Abschnittsunterlagen/)
  assert.doesNotMatch(readFileSync('lib/ui/abschnittsunterlagen/produkt-harness.tsx', 'utf8'), /vorbereiteterAbschnittsunterlagenVertrag/)
  assert.match(readFileSync('lib/ui/abschnittsunterlagen/isolated-harness.tsx', 'utf8'), /vorbereiteterAbschnittsunterlagenVertrag/)
})
