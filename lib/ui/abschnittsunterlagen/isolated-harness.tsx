import { createRoot } from 'react-dom/client'
import { useMemo, useState } from 'react'
import AbschnittsunterlagenBereich from '@/components/trips/AbschnittsunterlagenBereich'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import {
  IsolierterDokumentenspeicher,
  dokumentAuswahlLesen,
  vorbereiteterAbschnittsunterlagenVertrag,
  type Abschnittsdokument,
} from '@/lib/trips/abschnittsunterlagen'
import type { Trip } from '@/types/trips'

const params = new URLSearchParams(location.search)
if (params.get('font') === '200') document.documentElement.style.fontSize = '200%'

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
  })]
  basis.days[3]!.items = [n12Punkt({
    id: 'car-1', kind: 'rental_car', title: 'TEST Mietwagen', dayId: 'day-4', stageId: 'stage-b',
  })]
  return basis
}

function seed(speicher: IsolierterDokumentenspeicher, aktuell: Trip, fall: string | null) {
  if (fall === 'leer' || fall == null) return
  const vertrag: typeof vorbereiteterAbschnittsunterlagenVertrag = vorbereiteterAbschnittsunterlagenVertrag
  const speichern = (originalItemId: string, fileName: string, mimeType: string, bytes: Uint8Array, clientRef: string) => {
    speicher.speichern({
      vertrag,
      reise: aktuell,
      originalItemId,
      ownerId: OWNER,
      erwartetOwnerId: OWNER,
      clientRef,
      expectedRevision: speicher.revision(),
      auswahl: dokumentAuswahlLesen({ fileName, mimeType, bytes }),
    })
  }
  if (fall === 'mehrere' || fall === 'lang' || fall === 'fehler' || fall === 'loeschfehler') {
    speichern('roundtrip', fall === 'lang' ? `${'Flugticket-TEST-'.repeat(12)}lang.pdf` : 'flugticket-test.pdf', 'application/pdf', PDF, 'c-flug-1')
    speichern('roundtrip', 'sitzplatz-test.png', 'image/png', PNG, 'c-flug-2')
    speichern('stay', 'hotel-test.jpg', 'image/jpeg', JPEG, 'c-stay-1')
    speichern('ferry', 'faehre-test.pdf', 'application/pdf', PDF, 'c-ferry-1')
    speichern('act-1', 'aktivitaet-test.pdf', 'application/pdf', PDF, 'c-act-1')
    speichern('car-1', 'mietwagen-test.pdf', 'application/pdf', PDF, 'c-car-1')
  }
}

function Isolated() {
  const aktuell = useMemo(() => reise(), [])
  const speicher = useMemo(() => {
    const stand = new IsolierterDokumentenspeicher()
    seed(stand, aktuell, params.get('fall'))
    if (params.get('fall') === 'fehler') stand.adapterFehler = 'speichern'
    if (params.get('fall') === 'loeschfehler') stand.adapterFehler = 'loeschen'
    return stand
  }, [aktuell])
  const [tick, setTick] = useState(0)
  const thema = params.get('theme') === 'dark' ? 'dark' : 'light'
  const punkte = [
    { id: 'roundtrip', titel: 'Flug' },
    { id: 'stay', titel: 'Unterkunft' },
    { id: 'ferry', titel: 'Fähre' },
    { id: 'car-1', titel: 'Mietwagen' },
    { id: 'act-1', titel: 'Aktivität' },
  ] as const

  function dokumente(originalItemId: string): Abschnittsdokument[] {
    void tick
    return speicher.liste(aktuell.id, originalItemId, OWNER, OWNER)
  }

  return (
    <div className="workspace-shell" data-workspace-theme={thema}>
      <main className="workspace-content" style={{ padding: 16 }}>
        <h1>Isolierte Abschnittsunterlagen</h1>
        {punkte.map((punkt) => (
          <section key={punkt.id} data-fall={punkt.id} className="mb-4 min-w-0">
            <h2>{punkt.titel}</h2>
            <AbschnittsunterlagenBereich
              originalItemId={punkt.id}
              dokumente={dokumente(punkt.id)}
              vertrag={vorbereiteterAbschnittsunterlagenVertrag}
              onAktion={async (aktion) => {
                try {
                  if (aktion.art === 'abbrechen') return { ok: true }
                  if (aktion.art === 'speichern') {
                    const vorher = speicher.liste(aktuell.id, punkt.id, OWNER, OWNER).length
                    const gespeichert = speicher.speichern({
                      vertrag: vorbereiteterAbschnittsunterlagenVertrag,
                      reise: aktuell,
                      originalItemId: punkt.id,
                      ownerId: OWNER,
                      erwartetOwnerId: OWNER,
                      clientRef: `ui-${punkt.id}-${speicher.revision() + 1}`,
                      expectedRevision: speicher.revision(),
                      auswahl: aktion.auswahl,
                    })
                    const nachher = speicher.liste(aktuell.id, punkt.id, OWNER, OWNER)
                    if (!nachher.some((dokument) => dokument.documentId === gespeichert.documentId) || nachher.length < vorher) {
                      return { ok: false, fehler: 'Speichern fehlgeschlagen.' }
                    }
                  }
                  if (aktion.art === 'oeffnen') {
                    const geoeffnet = speicher.oeffnen({
                      vertrag: vorbereiteterAbschnittsunterlagenVertrag,
                      documentId: aktion.documentId,
                      tripId: aktuell.id,
                      originalItemId: punkt.id,
                      ownerId: OWNER,
                      erwartetOwnerId: OWNER,
                    })
                    if (geoeffnet.dokument.documentId !== aktion.documentId) {
                      return { ok: false, fehler: 'Öffnen fehlgeschlagen.' }
                    }
                  }
                  if (aktion.art === 'entfernen') {
                    speicher.entfernen({
                      vertrag: vorbereiteterAbschnittsunterlagenVertrag,
                      documentId: aktion.documentId,
                      tripId: aktuell.id,
                      originalItemId: punkt.id,
                      ownerId: OWNER,
                      erwartetOwnerId: OWNER,
                      expectedRevision: speicher.revision(),
                    })
                    if (speicher.liste(aktuell.id, punkt.id, OWNER, OWNER).some((dokument) => dokument.documentId === aktion.documentId)) {
                      return { ok: false, fehler: 'Entfernen fehlgeschlagen.' }
                    }
                  }
                  setTick((wert) => wert + 1)
                  return { ok: true }
                } catch (fehler) {
                  setTick((wert) => wert + 1)
                  return { ok: false, fehler: fehler instanceof Error ? fehler.message : 'Vorgang fehlgeschlagen.' }
                }
              }}
            />
          </section>
        ))}
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Isolated />)
