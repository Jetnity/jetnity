// Pflicht-Gegenproben für RP-WEG-D0 und D0-R1.

import { mobilitaetsAbdeckung } from '@/lib/mobility/kanten'
import { reiseKarteninhalt } from '@/lib/maps/reisekarte'
import { etappenAgenda } from '@/lib/trips/etappen-tagesagenda'
import { chronologischeLaeufe } from '@/lib/trips/n12-chronology-1/laeufe'
import { planStrecken } from '@/lib/trips/reiseplan'
import type { Trip } from '@/types/trips'

import { AGENDA_VORSCHAU_GRENZE, dauerBleibtOffen, kantenDauerImmerLeer, startOrt, wegDiagnoseLesen, zielOrt } from './diagnose'
import {
  bestaetigteBuchung,
  fehlendeWegezeit,
  fehlenderAbfahrtsort,
  fehlenderAnkunftsort,
  fehlenderOrt,
  gleichnamigeOrte,
  leererReisetag,
  mehrAlsDreiEintraege,
  nachtflug,
  nachtzug,
  nurEndzeit,
  offeneUndMehrdeutigeStrecke,
  strukturierterFlug,
  ungueltigeZeitOderDatum,
  wiederholterAufenthalt,
  zweiStoppsBekannteOrte,
} from './fixture'
import { allePunkte, type GegenprobeErgebnis } from './typen'

function originalAnzahl(reise: Trip, id: string): number {
  return allePunkte(reise).filter((punkt) => punkt.id === id).length
}

function d0(nummer: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, name: string, bestanden: boolean, beobachtung: string): GegenprobeErgebnis {
  return { nummer, gruppe: 'D0', name, bestanden, beobachtung }
}

function r1(nummer: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, name: string, bestanden: boolean, beobachtung: string): GegenprobeErgebnis {
  return { nummer, gruppe: 'R1', name, bestanden, beobachtung }
}

export function gegenprobe1(): GegenprobeErgebnis {
  const diagnose = wegDiagnoseLesen(zweiStoppsBekannteOrte())
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-bekannt-1')
  const tageskandidat = tag?.kandidaten[0]
  const aufenthalt = diagnose.aufenthaltskandidaten.find((kandidat) => kandidat.kanteId === 'connection:stage-basel:stage-bern')
  const bestanden = Boolean(
    tag
    && tag.reihenfolgeVollstaendig
    && tag.kandidaten.length === 1
    && tageskandidat?.id === 'tag:day-bekannt-1:stop-tram-museum->stop-tram-park'
    && tageskandidat.stand === 'eindeutig'
    && tageskandidat.vonStoppId === 'stop-tram-museum'
    && tageskandidat.nachStoppId === 'stop-tram-park'
    && tageskandidat.von.placeId === 'place-kunstmuseum'
    && tageskandidat.nach.placeId === 'place-museumscafe'
    && aufenthalt
    && aufenthalt.vonStoppId === 'stage-basel'
    && aufenthalt.nachStoppId === 'stage-bern'
    && aufenthalt.von.placeId === 'place-basel'
    && aufenthalt.nach.placeId === 'place-bern'
    && aufenthalt.stand === 'eingetragen'
    && aufenthalt.originalEintragId === 'stop-bahn-bern',
  )
  return d0(
    1,
    'Zwei Stopps mit bekannten Orten',
    bestanden,
    `Tageskandidat ${tageskandidat?.stand ?? 'fehlt'} ${tageskandidat?.von.placeId ?? '-'}→${tageskandidat?.nach.placeId ?? '-'}; Kante ${aufenthalt?.kanteId ?? 'fehlt'} ${aufenthalt?.vonStoppId ?? '-'}→${aufenthalt?.nachStoppId ?? '-'} ${aufenthalt?.stand ?? 'fehlt'}.`,
  )
}

export function gegenprobe2(): GegenprobeErgebnis {
  const reise = fehlenderOrt()
  const diagnose = wegDiagnoseLesen(reise)
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-fehlend-1')
  const kandidat = tag?.kandidaten[0]
  const karten = reiseKarteninhalt(reise)
  const ohnePosition = karten.orte.filter((ort) => ort.art === 'Hotel' || ort.art === 'Besuch')
  const bestanden = Boolean(
    tag
    && tag.kandidaten.length === 1
    && kandidat
    && kandidat.stand === 'ort_fehlt'
    && kandidat.von.quelle === 'fehlt'
    && kandidat.nach.quelle === 'fehlt'
    && kandidat.von.latitude === null
    && kandidat.nach.longitude === null
    && kandidat.von.placeId === null
    && kandidat.nach.placeId === null
    && ohnePosition.length === 2
    && ohnePosition.every((ort) => ort.position === null),
  )
  return d0(
    2,
    'Fehlender Ort eines Planpunkts',
    bestanden,
    `Stand ${kandidat?.stand ?? 'fehlt'}; Kartenpunkte=${ohnePosition.length}; ohne Position=${ohnePosition.every((ort) => ort.position === null)}.`,
  )
}

export function gegenprobe3(): GegenprobeErgebnis {
  const diagnose = wegDiagnoseLesen(leererReisetag())
  const leer = diagnose.tagesdiagnosen.find((tag) => tag.tagId === 'day-leer-2')
  const bestanden = Boolean(
    leer
    && leer.leer
    && leer.agendaAnzahl === 0
    && leer.stoppIds.length === 0
    && leer.vorschauIds.length === 0
    && leer.kandidaten.length === 0
    && leer.reihenfolgeVollstaendig,
  )
  return d0(
    3,
    'Leerer Reisetag',
    bestanden,
    `leer=${leer?.leer ?? false}, Anzahl=${leer?.agendaAnzahl ?? -1}, Stopps=${leer?.stoppIds.length ?? -1}, Kandidaten=${leer?.kandidaten.length ?? -1}.`,
  )
}

export function gegenprobe4(): GegenprobeErgebnis {
  const reise = gleichnamigeOrte()
  const diagnose = wegDiagnoseLesen(reise)
  const kanten = mobilitaetsAbdeckung(reise)
  const springfieldKanten = kanten.kanten.filter((kante) => kante.originName === 'Springfield' && kante.destinationName === 'Springfield')
  const luecke = diagnose.aufenthaltskandidaten.find((kandidat) => kandidat.id === 'aufenthalt:gleichnamig:stage-springfield-a:stage-springfield-b')
  const bestanden = reise.stages.length === 2
    && reise.stages[0]?.name === 'Springfield'
    && reise.stages[1]?.name === 'Springfield'
    && reise.stages.every((stage) => stage.placeId === null)
    && springfieldKanten.length === 0
    && kanten.kanten.length === 0
    && Boolean(luecke)
    && luecke?.stand === 'mehrdeutig'
    && luecke.vonStoppId === 'stage-springfield-a'
    && luecke.nachStoppId === 'stage-springfield-b'
    && luecke.kanteId === null
    && luecke.originalEintragId === null
  return d0(
    4,
    'Zwei gleichnamige Orte',
    bestanden,
    `Springfield-Kanten=${springfieldKanten.length}; kanonische Kanten=${kanten.kanten.length}; Lücke ${luecke?.stand ?? 'fehlt'} ${luecke?.vonStoppId ?? '-'}→${luecke?.nachStoppId ?? '-'}.`,
  )
}

function nachtprobe(reise: Trip, itemId: string): { bestanden: boolean; beobachtung: string } {
  const diagnose = wegDiagnoseLesen(reise)
  const chronologie = chronologischeLaeufe(reise)
  const original = originalAnzahl(reise, itemId)
  const ankunft = diagnose.tagesdiagnosen.find((tag) => tag.tagId === 'day-nacht-2')
  const hinweis = chronologie.gueltig
    ? chronologie.hinweise.filter((eintrag) => eintrag.itemId === itemId)
    : []
  const bestanden = original === 1
    && Boolean(ankunft)
    && ankunft!.stoppIds.includes(itemId) === false
    && ankunft!.leer
    && hinweis.filter((eintrag) => eintrag.rolle === 'fortsetzung').length === 1
    && diagnose.originalEintragIds.filter((id) => id === itemId).length === 1
  return {
    bestanden,
    beobachtung: `Originale=${original}; Ankunftstag enthält Original=${ankunft?.stoppIds.includes(itemId) ?? false}; Fortsetzungshinweise=${hinweis.filter((eintrag) => eintrag.rolle === 'fortsetzung').length}.`,
  }
}

export function gegenprobe5(): GegenprobeErgebnis {
  const zug = nachtprobe(nachtzug(), 'stop-nachtzug')
  const flug = nachtprobe(nachtflug(), 'stop-nachtflug')
  return d0(5, 'Nachtzug oder Nachtflug', zug.bestanden && flug.bestanden, `Zug: ${zug.beobachtung} Flug: ${flug.beobachtung}`)
}

export function gegenprobe6(): GegenprobeErgebnis {
  const reise = bestaetigteBuchung()
  const vorher = JSON.stringify(reise)
  const diagnose = wegDiagnoseLesen(reise)
  const nachherPunkt = allePunkte(reise).find((punkt) => punkt.id === 'stop-hotel-gebucht')
  const bestanden = JSON.stringify(reise) === vorher
    && nachherPunkt?.bookingStatus === 'booked'
    && nachherPunkt.bookingSource === 'user'
    && nachherPunkt.priceAmount === 640
    && nachherPunkt.priceCurrency === 'CHF'
    && nachherPunkt.startsAt === '15:00'
    && nachherPunkt.endsAt === '10:00'
    && nachherPunkt.bookingConfirmedAt === '2026-12-27T00:00:00.000Z'
    && diagnose.zustand === 'DIAGNOSE_ONLY'
  return d0(
    6,
    'Bestätigte Buchung',
    bestanden,
    `Graph unverändert=${JSON.stringify(reise) === vorher}; Status=${nachherPunkt?.bookingStatus ?? 'fehlt'}; Preis=${nachherPunkt?.priceAmount ?? 'fehlt'}.`,
  )
}

export function gegenprobe7(): GegenprobeErgebnis {
  const reise = offeneUndMehrdeutigeStrecke()
  const strecken = planStrecken(reise)
  const diagnose = wegDiagnoseLesen(reise)
  const planStand = strecken.map((strecke) => strecke.stand)
  const diagnoseStand = diagnose.aufenthaltskandidaten
    .filter((kandidat) => kandidat.kanteId)
    .map((kandidat) => kandidat.stand)
  const bestanden = strecken.length === 3
    && planStand.join(',') === 'unklar,unklar,offen'
    && diagnoseStand.join(',') === 'unklar,unklar,offen'
    && diagnose.aufenthaltskandidaten.filter((kandidat) => kandidat.kanteId).length === 3
    && diagnose.aufenthaltskandidaten.every((kandidat) => kandidat.dauerMinuten === null)
  return d0(
    7,
    'Offene oder mehrdeutige Strecke',
    bestanden,
    `planStrecken=${planStand.join(',')}; Diagnose=${diagnoseStand.join(',')}.`,
  )
}

export function gegenprobe8(): GegenprobeErgebnis {
  const reise = fehlendeWegezeit()
  const diagnose = wegDiagnoseLesen(reise)
  const transfers = allePunkte(reise).filter((punkt) => punkt.kind === 'transfer' || punkt.kind === 'flight')
  const kandidaten = [
    ...diagnose.tagesdiagnosen.flatMap((tag) => tag.kandidaten),
    ...diagnose.aufenthaltskandidaten,
  ]
  const bestanden = kandidaten.length === 4
    && kandidaten.every((kandidat) => kandidat.dauerMinuten === null)
    && kantenDauerImmerLeer(reise)
    && transfers.length === 3
    && transfers.every((punkt) => dauerBleibtOffen(punkt))
  return d0(
    8,
    'Fehlende Wegezeit',
    bestanden,
    `Kandidaten=${kandidaten.length}, alle dauerMinuten=null=${kandidaten.every((kandidat) => kandidat.dauerMinuten === null)}; Transfers=${transfers.length}.`,
  )
}

export function r1Fall1(): GegenprobeErgebnis {
  const reise = fehlenderAnkunftsort()
  const diagnose = wegDiagnoseLesen(reise)
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-r1-1')
  const kandidat = tag?.kandidaten[0]
  const erster = allePunkte(reise).find((punkt) => punkt.id === 'stop-ohne-ziel')
  const bestanden = Boolean(
    erster
    && startOrt(erster).placeId === 'place-hotel-rhein'
    && zielOrt(erster).quelle === 'fehlt'
    && tag?.kandidaten.length === 1
    && kandidat?.stand === 'ort_fehlt'
    && kandidat.von.quelle === 'fehlt'
    && kandidat.von.placeId === null
    && kandidat.von.name === null
    && kandidat.nach.placeId === 'place-museumscafe',
  )
  return r1(
    1,
    'Fehlender Ankunftsort bei bekanntem Abfahrtsort',
    bestanden,
    `Zielquelle=${kandidat?.von.quelle ?? 'fehlt'}; Start bleibt ${startOrt(erster!).placeId}; Kandidat ${kandidat?.stand ?? 'fehlt'} von=${kandidat?.von.placeId ?? 'null'}.`,
  )
}

export function r1Fall2(): GegenprobeErgebnis {
  const reise = fehlenderAbfahrtsort()
  const diagnose = wegDiagnoseLesen(reise)
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-r1-1')
  const kandidat = tag?.kandidaten[0]
  const zweiter = allePunkte(reise).find((punkt) => punkt.id === 'stop-ohne-start')
  const bestanden = Boolean(
    zweiter
    && startOrt(zweiter).quelle === 'fehlt'
    && zielOrt(zweiter).placeId === 'place-park-rhein'
    && tag?.kandidaten.length === 1
    && kandidat?.stand === 'ort_fehlt'
    && kandidat.von.placeId === 'place-kunstmuseum'
    && kandidat.nach.quelle === 'fehlt'
    && kandidat.nach.placeId === null
    && kandidat.nach.name === null,
  )
  return r1(
    2,
    'Fehlender Abfahrtsort bei bekanntem Ankunftsort',
    bestanden,
    `Startquelle=${kandidat?.nach.quelle ?? 'fehlt'}; Ziel des zweiten bleibt ${zielOrt(zweiter!).placeId}; Kandidat ${kandidat?.stand ?? 'fehlt'} nach=${kandidat?.nach.placeId ?? 'null'}.`,
  )
}

export function r1Fall3(): GegenprobeErgebnis {
  const reise = strukturierterFlug()
  const agenda = etappenAgenda(reise.days).find((tag) => tag.id === 'day-flug-1')
  const diagnose = wegDiagnoseLesen(reise)
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-flug-1')
  const flugLabel = agenda?.vorschau.find((eintrag) => eintrag.punkt.id === 'stop-strukturflug')?.label ?? ''
  const bestanden = Boolean(
    agenda
    && tag
    && tag.reihenfolgeVollstaendig
    && agenda.vorschau.map((eintrag) => eintrag.punkt.id).join(',') === 'stop-frueh,stop-strukturflug'
    && tag.vorschauIds.join(',') === 'stop-frueh,stop-strukturflug'
    && /2.*2027.*00:30/.test(flugLabel)
    && tag.agendaLabels.some((label) => /2.*2027.*00:30/.test(label))
    && !tag.agendaLabels.some((label) => label.includes('12:34')),
  )
  return r1(
    3,
    'Strukturierter Flug mit eigener Abflugzeit',
    bestanden,
    `Agenda=${tag?.vorschauIds.join(',') ?? 'fehlt'}; Fluglabel=${flugLabel || 'fehlt'}.`,
  )
}

export function r1Fall4(): GegenprobeErgebnis {
  const reise = nurEndzeit()
  const agenda = etappenAgenda(reise.days).find((tag) => tag.id === 'day-endzeit-1')
  const diagnose = wegDiagnoseLesen(reise)
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-endzeit-1')
  const bestanden = Boolean(
    agenda
    && tag
    && tag.reihenfolgeVollstaendig
    && agenda.vorschau.map((eintrag) => eintrag.punkt.id).join(',') === 'stop-mit-start,stop-nur-ende'
    && tag.vorschauIds.join(',') === 'stop-mit-start,stop-nur-ende'
    && tag.agendaLabels[0] === '10:00'
    && tag.agendaLabels[1] === 'Bis 17:00',
  )
  return r1(
    4,
    'Eintrag mit ausschliesslicher Endzeit',
    bestanden,
    `Folge=${tag?.vorschauIds.join(',') ?? 'fehlt'}; Labels=${tag?.agendaLabels.join(' | ') ?? 'fehlt'}.`,
  )
}

export function r1Fall5(): GegenprobeErgebnis {
  const reise = ungueltigeZeitOderDatum()
  const agenda = etappenAgenda(reise.days).find((tag) => tag.id === 'day-ungueltig-1')
  const diagnose = wegDiagnoseLesen(reise)
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-ungueltig-1')
  const bestanden = Boolean(
    agenda
    && tag
    && agenda.datumUngueltig
    && tag.datumUngueltig
    && agenda.vorschau[0]?.label === 'Zeit prüfen'
    && tag.agendaLabels[0] === 'Zeit prüfen'
    && tag.vorschauIds[0] === 'stop-ungueltige-zeit',
  )
  return r1(
    5,
    'Ungültige Zeit- oder Datumsangabe',
    bestanden,
    `datumUngueltig=${tag?.datumUngueltig ?? false}; Label=${tag?.agendaLabels[0] ?? 'fehlt'}.`,
  )
}

export function r1Fall6(): GegenprobeErgebnis {
  const reise = mehrAlsDreiEintraege()
  const agenda = etappenAgenda(reise.days).find((tag) => tag.id === 'day-vier-1')
  const diagnose = wegDiagnoseLesen(reise)
  const tag = diagnose.tagesdiagnosen.find((eintrag) => eintrag.tagId === 'day-vier-1')
  const bestanden = Boolean(
    agenda
    && tag
    && agenda.anzahl === 4
    && agenda.vorschau.length === 3
    && tag.agendaAnzahl === 4
    && tag.vorschauIds.length === 3
    && tag.vorschauIds.join(',') === 'stop-vier-1,stop-vier-2,stop-vier-3'
    && tag.reihenfolgeVollstaendig === false
    && tag.architekturgrenze === AGENDA_VORSCHAU_GRENZE
    && tag.kandidaten.length === 0
    && tag.stoppIds.length === 3,
  )
  return r1(
    6,
    'Tagesfolge mit mehr als drei Einträgen',
    bestanden,
    `Anzahl=${tag?.agendaAnzahl ?? -1}; Vorschau=${tag?.vorschauIds.join(',') ?? 'fehlt'}; vollständig=${tag?.reihenfolgeVollstaendig ?? false}; Kandidaten=${tag?.kandidaten.length ?? -1}.`,
  )
}

export function r1Fall7(): GegenprobeErgebnis {
  const reise = wiederholterAufenthalt()
  const diagnose = wegDiagnoseLesen(reise)
  const baselEins = diagnose.aufenthaltskandidaten.find((kandidat) => kandidat.kanteId === 'connection:stage-basel-1:stage-bern')
  const baselZwei = diagnose.aufenthaltskandidaten.find((kandidat) => kandidat.kanteId === 'connection:stage-bern:stage-basel-2')
  const gleichePlaceIds = reise.stages.filter((stage) => stage.placeId === 'place-basel')
  const bestanden = gleichePlaceIds.length === 2
    && gleichePlaceIds[0]?.id === 'stage-basel-1'
    && gleichePlaceIds[1]?.id === 'stage-basel-2'
    && Boolean(baselEins)
    && Boolean(baselZwei)
    && baselEins?.vonStoppId === 'stage-basel-1'
    && baselEins.nachStoppId === 'stage-bern'
    && baselZwei?.vonStoppId === 'stage-bern'
    && baselZwei.nachStoppId === 'stage-basel-2'
    && baselEins.von.placeId === 'place-basel'
    && baselZwei.nach.placeId === 'place-basel'
    && baselEins.vonStoppId !== baselZwei.nachStoppId
    && baselEins.vonStoppId !== 'place-basel'
  return r1(
    7,
    'Wiederholter Aufenthalt mit derselben Place-ID',
    bestanden,
    `Etappen=${gleichePlaceIds.map((stage) => stage.id).join(',')}; Kanten ${baselEins?.vonStoppId ?? '-'}→${baselEins?.nachStoppId ?? '-'} und ${baselZwei?.vonStoppId ?? '-'}→${baselZwei?.nachStoppId ?? '-'}.`,
  )
}

export function r1Fall8(): GegenprobeErgebnis {
  const reise = gleichnamigeOrte()
  const kanten = mobilitaetsAbdeckung(reise)
  const strecken = planStrecken(reise)
  const diagnose = wegDiagnoseLesen(reise)
  const fehlendeKante = kanten.kanten.find((kante) => kante.id === 'connection:stage-springfield-a:stage-springfield-b')
  const luecke = diagnose.aufenthaltskandidaten.find((kandidat) => kandidat.vonStoppId === 'stage-springfield-a' && kandidat.nachStoppId === 'stage-springfield-b')
  const bestanden = kanten.bestimmbar === true
    && kanten.kanten.length === 0
    && strecken.length === 0
    && fehlendeKante === undefined
    && Boolean(luecke)
    && luecke?.stand === 'mehrdeutig'
    && luecke.kanteId === null
    && luecke.von.name === 'Springfield'
    && luecke.nach.name === 'Springfield'
    && luecke.von.placeId === null
    && luecke.nach.placeId === null
  return r1(
    8,
    'Exakter Springfield-Befund einschliesslich fehlender kanonischer Kante',
    bestanden,
    `bestimmbar=${kanten.bestimmbar}; Kanten=${kanten.kanten.length}; planStrecken=${strecken.length}; fehlende connection-Kante=${fehlendeKante === undefined}; Lücke=${luecke?.stand ?? 'fehlt'}.`,
  )
}

export function r1Fall9(): GegenprobeErgebnis {
  const reise = bestaetigteBuchung()
  const vorher = structuredClone(reise)
  const diagnose = wegDiagnoseLesen(reise)
  const bestanden = JSON.stringify(reise) === JSON.stringify(vorher)
    && diagnose.originalEintragIds.includes('stop-hotel-gebucht')
    && allePunkte(reise)[0]?.bookingStatus === 'booked'
    && allePunkte(vorher)[0]?.bookingStatus === 'booked'
  return r1(
    9,
    'Vollständige Unverändertheit des Reisegraphen bei bestätigter Buchung',
    bestanden,
    `Graph unverändert=${JSON.stringify(reise) === JSON.stringify(vorher)}; Buchung=${allePunkte(reise)[0]?.bookingStatus ?? 'fehlt'}.`,
  )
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
    r1Fall1(),
    r1Fall2(),
    r1Fall3(),
    r1Fall4(),
    r1Fall5(),
    r1Fall6(),
    r1Fall7(),
    r1Fall8(),
    r1Fall9(),
  ]
}
