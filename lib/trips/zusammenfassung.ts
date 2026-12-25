// lib/trips/zusammenfassung.ts
//
// Text für «Zusammenfassung teilen». Nur Reiseziele, Daten und Einträge aus dem
// Plan. Keine Namen, Dokumente, Preise oder Buchungsreferenzen: Was jemand
// weiterschickt, soll nicht mehr preisgeben als den Reiseverlauf.

import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { datumMitWochentag, etappenZeitraumAnzeigen, reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { ortKurz, reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import type { Trip } from '@/types/trips'

export function reiseZusammenfassung(reise: Trip): { titel: string; text: string } {
  const titel = reiseTitelAnzeigen(reise)
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const kopf = [reisezeitraumAnzeigen(reise.startDate, reise.endDate), reise.origin ? `ab ${ortKurz(reise.origin, reise.originPlaceId)}` : null].filter(Boolean).join(' · ')
  const ziele = etappen.map((etappe) => {
    const zeitraum = etappenZeitraumAnzeigen(etappe.arrivalDate, etappe.departureDate)
    return `• ${gespeicherteEtappeAnzeigen(etappe)}${zeitraum ? `: ${zeitraum}` : ''}`
  })
  const tage = reise.days.flatMap((tag) => tag.items.length === 0 ? [] : [
    `${datumMitWochentag(tag.dayDate) ?? `Tag ${tag.dayIndex}`}: ${tag.items.map((punkt) => punkt.startsAt ? `${punkt.startsAt} ${punkt.title}` : punkt.title).join(', ')}`,
  ])
  const abschnitte = [[titel, kopf].filter(Boolean).join('\n'), ziele.join('\n'), tage.join('\n'), 'Geplant mit Jetnity']
  return { titel, text: abschnitte.filter(Boolean).join('\n\n') }
}
