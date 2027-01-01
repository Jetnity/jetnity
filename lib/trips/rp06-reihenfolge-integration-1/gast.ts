import { kanonisch } from '@/lib/reiseaenderung/direct/bestaetigung'
import { aktiveGastreiseVorpruefen, gastreiseAendern, gastreiseLadenNach, VeralteteFassungFehler } from '@/lib/trips/gastspeicher'
import { positionenSpeichern, type Reisezugriff } from './auftrag'
import { vorbereiteteTagesfolge } from './folge'

function aktiveReise(id: string) {
  const pruefung = aktiveGastreiseVorpruefen()
  if (pruefung.art === 'speicher_unlesbar' || pruefung.art === 'ungueltig') throw new Error('Die Gastreise ist nicht lesbar.')
  return gastreiseLadenNach(id)
}

export const gastReihenfolge: Reisezugriff = {
  lesen: async id => aktiveReise(id),
  async schreiben(wunsch) {
    let stand = ''
    return positionenSpeichern(wunsch, {
      async lesen(id) {
        const reise = aktiveReise(id)
        stand = kanonisch(reise)
        return reise
      },
      async schreiben(graph, mutationId, basisRevision) {
        try {
          gastreiseAendern({
            tripId: graph.id, mutationId, basisRevision, operationen: [],
            manuelleNacharbeit: { tagesfolge: {
              vertrag: vorbereiteteTagesfolge, mutationId, tagId: wunsch.tagId,
              ids: wunsch.ids, stand, ziel: kanonisch(graph),
            } },
          })
          return { konflikt: false }
        } catch (error) {
          if (error instanceof VeralteteFassungFehler) return { konflikt: true }
          throw error
        }
      },
    })
  },
}
