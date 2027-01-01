import {
  flugNurUeberDatum, gebuchtOhneOrtsidentitaet, gleichnamigeOrte, fehlendesTagesdatum, strukturierterFlug,
  mehrAlsDreiEintraege, mehrdeutigeKantenkennung, nachtzug, offeneUndMehrdeutigeStrecke,
  ungueltigeChronologie, wiederholterAufenthalt, widerspruechlicheKantenidentitaet, zweiStoppsBekannteOrte,
} from '@/lib/trips/rp-weg-1/fixture'
import type { Trip, TripItem } from '@/types/trips'

function stadtbesuch(): Trip {
  const reise = zweiStoppsBekannteOrte()
  const tag = reise.days[0]
  const aktivitaet = (id: string, title: string, position: number, startsAt: string, endsAt: string): TripItem => ({
    ...tag.items[0], id, title, kind: 'activity', position, startsAt, endsAt,
    originName: null, destinationName: null, originPlaceId: null, destinationPlaceId: null,
    mobilityMode: null, mobilityEvidence: null,
  })
  tag.items = [
    aktivitaet('rhein', 'Spaziergang am Rhein', 2, '14:00', '15:00'),
    aktivitaet('museum', 'Kunstmuseum', 1, '09:30', '11:00'),
  ]
  reise.title = 'Basel und Bern'
  return reise
}

export const reisen = {
  stadtbesuch, zweiStoppsBekannteOrte, nachtzug, gleichnamigeOrte, mehrAlsDreiEintraege,
  flugNurUeberDatum, wiederholterAufenthalt, offeneUndMehrdeutigeStrecke, ungueltigeChronologie,
  gebuchtOhneOrtsidentitaet, widerspruechlicheKantenidentitaet, fehlendesTagesdatum, strukturierterFlug, mehrdeutigeKantenkennung,
} satisfies Record<string, () => Trip>
