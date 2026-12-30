import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import type { Trip } from '@/types/trips'
import { positionenSpeichern, type Reisezugriff } from '@/lib/trips/rp06-reihenfolge-integration-1/auftrag'

export function beispiel() {
  const reise = aufenthaltFixture()
  const tag = { dayId: 'day-3', stageId: 'stage-b', startsOn: '2026-12-11' }
  reise.days[2]!.items = [
    n12Punkt({ ...tag, id: 'boot', position: 1, kind: 'transfer', title: 'Boot nach Split', startsAt: '09:00',
      bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: '2026-06-01T00:00:00.000Z' }),
    n12Punkt({ ...tag, id: 'stadt', position: 4, kind: 'activity', title: 'Altstadt erkunden' }),
    n12Punkt({ ...tag, id: 'markt', position: 7, kind: 'activity', title: 'Zum Fischmarkt' }),
    n12Punkt({ ...tag, id: 'meer', position: 12, kind: 'note', title: 'Am Meer spazieren' }),
  ]
  return reise
}

/** Ausschliesslich für Tests. Simuliert die Revisionsprüfung und einen unabhängigen Readback. */
export function testzugriff(start: Trip, fall = '') {
  let stand = structuredClone(start)
  let schreibvorgaenge = 0
  let ausfall = false
  const speicher: Parameters<typeof positionenSpeichern>[1] = {
    async lesen(id) {
      if (ausfall) { ausfall = false; throw new Error('Lesefehler') }
      return id === stand.id ? structuredClone(stand) : null
    },
    async schreiben(graph, mutation, revision) {
      schreibvorgaenge++
      if (revision !== stand.revision || graph.id !== stand.id || fall === 'konflikt') return { konflikt: true }
      stand = structuredClone({ ...graph, revision: revision + 1, lastMutationId: mutation, updatedAt: new Date().toISOString() })
      if (fall === 'verloren' && schreibvorgaenge === 1) {
        ausfall = true
        throw new Error('Antwort verloren')
      }
      return { konflikt: false }
    },
  }
  const zugriff: Reisezugriff = {
    lesen: speicher.lesen,
    schreiben: wunsch => positionenSpeichern(wunsch, speicher),
  }
  return { zugriff, anzahl: () => schreibvorgaenge }
}
