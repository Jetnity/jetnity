// Acht Pflicht-Gegenproben für RP-WEG-D0.

import { mobilitaetsAbdeckung } from '@/lib/mobility/kanten'
import { reiseKarteninhalt } from '@/lib/maps/reisekarte'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { planStrecken } from '@/lib/trips/reiseplan'
import type { Trip, TripItem } from '@/types/trips'

import { dauerBleibtOffen, kantenDauerImmerLeer, wegDiagnoseLesen } from './diagnose'
import {
  bestaetigteBuchung,
  fehlendeWegezeit,
  fehlenderOrt,
  gleichnamigeOrte,
  leererReisetag,
  nachtflug,
  nachtzug,
  offeneUndMehrdeutigeStrecke,
  zweiStoppsBekannteOrte,
} from './fixture'
import { allePunkte, type GegenprobeErgebnis } from './typen'

function buchungsfelder(punkt: TripItem) {
  return {
    bookingStatus: punkt.bookingStatus,
    bookingSource: punkt.bookingSource,
    bookingConfirmedAt: punkt.bookingConfirmedAt,
    priceAmount: punkt.priceAmount,
    priceCurrency: punkt.priceCurrency,
    startsOn: punkt.startsOn,
    startsAt: punkt.startsAt,
    endsOn: punkt.endsOn,
    endsAt: punkt.endsAt,
    bookingUrl: punkt.bookingUrl,
    externalRef: punkt.externalRef,
  }
}

function originalAnzahl(reise: Trip, id: string): number {
  return allePunkte(reise).filter((punkt) => punkt.id === id).length
}

export function gegenprobe1(): GegenprobeErgebnis {
  const diagnose = wegDiagnoseLesen(zweiStoppsBekannteOrte())
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-bekannt-1')
  const tageskandidat = tag?.kandidaten[0]
  const aufenthalt = diagnose.aufenthaltskandidaten.find((kandidat) => kandidat.von.placeId === 'place-basel' && kandidat.nach.placeId === 'place-bern')
  const bestanden = Boolean(
    tag
    && tag.kandidaten.length === 1
    && tageskandidat?.stand === 'eindeutig'
    && tageskandidat.von.placeId === 'place-kunstmuseum'
    && tageskandidat.nach.placeId === 'place-museumscafe'
    && aufenthalt
    && (aufenthalt.stand === 'eingetragen' || aufenthalt.stand === 'eindeutig' || aufenthalt.stand === 'offen'),
  )
  return {
    nummer: 1,
    name: 'Zwei Stopps mit bekannten Orten',
    bestanden,
    beobachtung: `Tageskandidat ${tageskandidat?.stand ?? 'fehlt'} ${tageskandidat?.von.placeId ?? '-'}→${tageskandidat?.nach.placeId ?? '-'}; Aufenthalt ${aufenthalt?.stand ?? 'fehlt'}.`,
  }
}

export function gegenprobe2(): GegenprobeErgebnis {
  const reise = fehlenderOrt()
  const diagnose = wegDiagnoseLesen(reise)
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-fehlend-1')
  const kandidat = tag?.kandidaten[0]
  const karten = reiseKarteninhalt(reise)
  const ohnePosition = karten.orte.filter((ort) => ort.art === 'Hotel' || ort.art === 'Besuch')
  const bestanden = Boolean(
    kandidat
    && kandidat.stand === 'ort_fehlt'
    && kandidat.von.latitude === null
    && kandidat.nach.latitude === null
    && kandidat.von.placeId === null
    && kandidat.nach.placeId === null
    && ohnePosition.every((ort) => ort.position === null),
  )
  return {
    nummer: 2,
    name: 'Fehlender Ort eines Planpunkts',
    bestanden,
    beobachtung: `Stand ${kandidat?.stand ?? 'fehlt'}; Kartenhotel/Besuch ohne Position=${ohnePosition.every((ort) => ort.position === null)}.`,
  }
}

export function gegenprobe3(): GegenprobeErgebnis {
  const diagnose = wegDiagnoseLesen(leererReisetag())
  const leer = diagnose.tagesdiagnosen.find((tag) => tag.tagId === 'day-leer-2')
  const bestanden = Boolean(leer?.leer && leer.stoppIds.length === 0 && leer.kandidaten.length === 0)
  return {
    nummer: 3,
    name: 'Leerer Reisetag',
    bestanden,
    beobachtung: `leer=${leer?.leer ?? false}, Stopps=${leer?.stoppIds.length ?? -1}, Kandidaten=${leer?.kandidaten.length ?? -1}.`,
  }
}

export function gegenprobe4(): GegenprobeErgebnis {
  const reise = gleichnamigeOrte()
  const diagnose = wegDiagnoseLesen(reise)
  const kanten = mobilitaetsAbdeckung(reise)
  const namensgleich = reise.stages[0]?.name === reise.stages[1]?.name
  const ohneIds = reise.stages.every((stage) => stage.placeId === null)
  const diagnoseMehrdeutig = diagnose.aufenthaltskandidaten.some((kandidat) => kandidat.stand === 'mehrdeutig')
    || diagnose.tagesdiagnosen.some((tag) => tag.kandidaten.some((kandidat) => kandidat.stand === 'mehrdeutig'))
  const keineUnbelegteZuordnung = diagnose.aufenthaltskandidaten
    .filter((kandidat) => kandidat.von.name === 'Springfield' && kandidat.nach.name === 'Springfield')
    .every((kandidat) => kandidat.stand === 'mehrdeutig' && kandidat.originalEintragId === null)
  const kanteUebersprungen = kanten.kanten.every((kante) => kante.originName !== 'Springfield' || kante.destinationName !== 'Springfield')
  const bestanden = namensgleich && ohneIds && diagnoseMehrdeutig && keineUnbelegteZuordnung
  return {
    nummer: 4,
    name: 'Zwei gleichnamige Orte',
    bestanden,
    beobachtung: `Diagnose mehrdeutig=${diagnoseMehrdeutig}; bestehende Kante Springfield→Springfield übersprungen=${kanteUebersprungen}; Kanten=${kanten.kanten.map((kante) => `${kante.originName}→${kante.destinationName}`).join(', ') || 'keine'}.`,
  }
}

function nachtprobe(reise: Trip, itemId: string, nummerName: string): GegenprobeErgebnis {
  const diagnose = wegDiagnoseLesen(reise)
  const chronologie = chronologischeLaeufe(reise)
  const original = originalAnzahl(reise, itemId)
  const ankunft = diagnose.tagesdiagnosen.find((tag) => tag.tagId === 'day-nacht-2')
  const hinweis = chronologie.gueltig
    ? chronologie.hinweise.filter((eintrag) => eintrag.itemId === itemId)
    : []
  const bestanden = original === 1
    && (ankunft?.stoppIds.includes(itemId) ?? true) === false
    && hinweis.some((eintrag) => eintrag.rolle === 'fortsetzung')
    && diagnose.originalEintragIds.filter((id) => id === itemId).length === 1
  return {
    nummer: 5,
    name: nummerName,
    bestanden,
    beobachtung: `Originale=${original}; Ankunftstag enthält Original=${ankunft?.stoppIds.includes(itemId) ?? false}; Fortsetzungshinweise=${hinweis.filter((eintrag) => eintrag.rolle === 'fortsetzung').length}.`,
  }
}

export function gegenprobe5(): GegenprobeErgebnis {
  const zug = nachtprobe(nachtzug(), 'stop-nachtzug', 'Nachtzug oder Nachtflug')
  const flug = nachtprobe(nachtflug(), 'stop-nachtflug', 'Nachtzug oder Nachtflug')
  return {
    nummer: 5,
    name: 'Nachtzug oder Nachtflug',
    bestanden: zug.bestanden && flug.bestanden,
    beobachtung: `Zug: ${zug.beobachtung} Flug: ${flug.beobachtung}`,
  }
}

export function gegenprobe6(): GegenprobeErgebnis {
  const reise = bestaetigteBuchung()
  const vorher = JSON.stringify(buchungsfelder(allePunkte(reise)[0]!))
  const diagnose = wegDiagnoseLesen(reise)
  const nachherPunkt = allePunkte(reise).find((punkt) => punkt.id === 'stop-hotel-gebucht')
  const nachher = nachherPunkt ? JSON.stringify(buchungsfelder(nachherPunkt)) : ''
  const bestanden = vorher === nachher
    && nachherPunkt?.bookingStatus === 'booked'
    && nachherPunkt.priceAmount === 640
    && diagnose.zustand === 'DIAGNOSE_ONLY'
  return {
    nummer: 6,
    name: 'Bestätigte Buchung',
    bestanden,
    beobachtung: `Buchung unverändert=${vorher === nachher}; Status=${nachherPunkt?.bookingStatus ?? 'fehlt'}; Preis=${nachherPunkt?.priceAmount ?? 'fehlt'}.`,
  }
}

export function gegenprobe7(): GegenprobeErgebnis {
  const reise = offeneUndMehrdeutigeStrecke()
  const strecken = planStrecken(reise)
  const diagnose = wegDiagnoseLesen(reise)
  const unklarOderOffen = strecken.some((strecke) => strecke.stand === 'offen' || strecke.stand === 'unklar')
  const diagnoseEhrlich = diagnose.aufenthaltskandidaten.some((kandidat) => kandidat.stand === 'offen' || kandidat.stand === 'unklar' || kandidat.stand === 'mehrdeutig')
  const keineErfundene = diagnose.aufenthaltskandidaten.every((kandidat) => kandidat.dauerMinuten === null)
  return {
    nummer: 7,
    name: 'Offene oder mehrdeutige Strecke',
    bestanden: unklarOderOffen && diagnoseEhrlich && keineErfundene,
    beobachtung: `planStrecken=${strecken.map((strecke) => strecke.stand).join(',')}; Diagnose=${diagnose.aufenthaltskandidaten.map((kandidat) => kandidat.stand).join(',')}.`,
  }
}

export function gegenprobe8(): GegenprobeErgebnis {
  const reise = fehlendeWegezeit()
  const diagnose = wegDiagnoseLesen(reise)
  const punkte = allePunkte(reise)
  const kandidaten = [
    ...diagnose.tagesdiagnosen.flatMap((tag) => tag.kandidaten),
    ...diagnose.aufenthaltskandidaten,
  ]
  const bestanden = kandidaten.length > 0
    && kandidaten.every((kandidat) => kandidat.dauerMinuten === null)
    && kantenDauerImmerLeer(reise)
    && punkte.every((punkt) => dauerBleibtOffen(punkt) || punkt.kind === 'stay' || punkt.kind === 'activity' || punkt.kind === 'note' || punkt.kind === 'rental_car' || dauerBleibtOffen(punkt))
    && punkte.filter((punkt) => punkt.kind === 'transfer' || punkt.kind === 'flight').every((punkt) => dauerBleibtOffen(punkt))
  return {
    nummer: 8,
    name: 'Fehlende Wegezeit',
    bestanden,
    beobachtung: `Kandidaten=${kandidaten.length}, alle dauerMinuten=null=${kandidaten.every((kandidat) => kandidat.dauerMinuten === null)}; Kantendauer leer=${kantenDauerImmerLeer(reise)}.`,
  }
}

export function alleGegenproben(): GegenprobeErgebnis[] {
  return [
    gegenprobe1(),
    gegenprobe2(),
    gegenprobe3(),
    gegenprobe4(),
    gegenprobe5(),
    gegenprobe6(),
    gegenprobe7(),
    gegenprobe8(),
  ]
}
