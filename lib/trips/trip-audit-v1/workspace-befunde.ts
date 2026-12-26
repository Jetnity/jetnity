import { aufenthalte, aufenthaltsAbschnitte, zielaufenthalt } from '@/lib/trips/aufenthalt'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { datumKurz, mitSatzpunkt } from '@/lib/trips/datum-anzeige'
import { geschuetzteTerminabweichung } from '@/lib/trips/attention'
import { kostenbild, type Kostenbild } from '@/lib/trips/kostenbild'
import { officialFehlendeAngabenText } from '@/lib/readiness/bezeichnungen'
import { travellerSlots } from '@/lib/readiness/party'
import { travellerFehlendeKernfakten } from '@/lib/readiness/traveller-kontext'
import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { datumVerschieben, kalendertagUtc } from '@/lib/trips/tage'
import type { Bewegungskante } from '@/lib/mobility/kanten'
import type { Trip, TripItem } from '@/types/trips'
import type { AuditFinding, AuditSection } from './audit'

export type AuditKontext = {
  zeitGeprueft?: (result: import('../trip-timeline-temporal-review-1').Zeitpruefung) => void
  kosten?: Kostenbild
  einreise?: readonly EinreiseUebersichtZeile[]
  reisendeBearbeitbar?: boolean
}
type Melden = (fund: AuditFinding) => void
type Ergebnis = Pick<AuditSection, 'coverage' | 'detail' | 'reasons'>

type Besuch = ReturnType<typeof aufenthalte>[number]
type Ende = ReturnType<typeof aufenthaltsAbschnitte>[number]['ab']

function ortBelegt(ende: Ende, ort: { name: string | null; placeId: string | null; countryCode?: string | null }) {
  if (!ende || (ende.countryCode && ort.countryCode && ende.countryCode !== ort.countryCode)) return false
  if (ort.placeId && ende.placeId) return ort.placeId === ende.placeId
  if (ort.placeId?.startsWith('airport:') && 'airportCode' in ende) return ort.placeId === `airport:${ende.airportCode}`
  return !!ende.name?.trim() && ende.name.trim().toLocaleLowerCase('de-CH') === ort.name?.trim().toLocaleLowerCase('de-CH')
}

function datumBelegt(ist: string | null | undefined, soll: string | null | undefined) {
  return ist === soll && kalendertagUtc(ist) !== null
}

function besuchsgrenzeBelegt(ende: Ende, besuch: Besuch | null, datum: string | null | undefined) {
  return !!besuch && ortBelegt(ende, besuch.stage) && datumBelegt(ende?.datum, datum)
}

export function aufenthaltsBelege(reise: Trip, items: TripItem[]) {
  const besuche = aufenthalte(reise)
  const wege = items.flatMap(item => aufenthaltsAbschnitte(item).map(teil => ({
    item, teil,
    ab: teil.ab ? zielaufenthalt(besuche, teil.ab) : null,
    an: teil.an ? zielaufenthalt(besuche, teil.an) : null,
  })))
  const mitTagen = besuche.filter(b => b.dayIds.length)
  const tage = new Map(reise.days.map(tag => [tag.id, tag]))
  // A repeated visit has its own first/last day, even when it reuses a stage.
  const grenzen = new Map(besuche.map(b => {
    const einmalig = besuche.filter(v => v.stage.id === b.stage.id).length === 1
    return [b, {
      an: (einmalig && b.stage.arrivalDate) || tage.get(b.dayIds[0]!)?.dayDate,
      ab: (einmalig && b.stage.departureDate) || tage.get(b.dayIds.at(-1)!)?.dayDate,
    }] as const
  }))
  const mitWeg = new Set(wege.map(w => w.item))
  const ohneWeg = items.filter(i => (i.kind === 'flight' || i.kind === 'transfer') && !mitWeg.has(i))
  const uebergaenge = mitTagen.flatMap((nach, index) => {
    const von = mitTagen[index - 1]
    if (!von || von.stage.id === nach.stage.id) return []
    const abTag = tage.get(von.dayIds.at(-1)!)!
    const anTag = tage.get(nach.dayIds[0]!)!
    if (anTag.dayIndex !== abTag.dayIndex + 1) return []
    const ortspaar = wege.filter(w => w.ab === von && w.an === nach)
    const amWechsel = (datum: string | null | undefined) => datum === abTag.dayDate || datum === anTag.dayDate
    const treffer = ortspaar.filter(({ teil }) => besuchsgrenzeBelegt(teil.ab, von, grenzen.get(von)?.ab)
      && besuchsgrenzeBelegt(teil.an, nach, grenzen.get(nach)?.an)
      && amWechsel(teil.ab?.datum) && amWechsel(teil.an?.datum))
    const moeglich = wege.some(w => (!w.ab || !w.an) && (!w.ab || w.ab === von) && (!w.an || w.an === nach))
      || ohneWeg.some(item => !item.startsOn || item.startsOn === abTag.dayDate || item.startsOn === anTag.dayDate)
    const unklar = ortspaar.length > 1 || treffer.length < ortspaar.length || moeglich
    return [{ von, nach, abTag, anTag, unklar, weg: !unklar && treffer.length === 1 ? treffer[0] : undefined }]
  })
  const fahrnaechte = uebergaenge.flatMap(({ weg, abTag, anTag }) => {
    if (!weg) return []
    const item = weg.item
    const start = abTag.dayDate, end = anTag.dayDate
    if (!start || !end || item.startsOn !== start || item.endsOn !== end || datumVerschieben(start, 1) !== end
      || item.kind !== 'transfer' || item.mobilityEvidence !== 'user' || item.mobilityChanges !== 0
      || !item.startsAt || !item.endsAt || item.startsAt < '12:00' || item.endsAt < '04:00' || item.endsAt >= '12:00') return []
    // Civil clocks do not prove a night on board. Accept an explicitly named
    // manual overnight service only on its unique, dated stay-to-stay crossing.
    const dienst = item.mobilityMode === 'ferry' ? 'Nachtfähre' : item.mobilityMode === 'rail' ? 'Nachtzug' : null
    if (!dienst) return []
    const titel = item.title.trim().toLocaleLowerCase('de-CH')
    const bezeichnungen = [dienst, ...['–', ' → ', ' - '].map(trenner =>
      `${dienst} ${item.originName}${trenner}${item.destinationName}`)]
    return bezeichnungen.some(name => name.toLocaleLowerCase('de-CH') === titel) ? [{ start, end }] : []
  })
  return { besuche, wege, fahrnaechte, mitTagen, uebergaenge, grenzen }
}
type Belege = ReturnType<typeof aufenthaltsBelege>

/** Canonical edges outside the dated visit transitions need the same two
 * endpoint proofs. Bind each flight leg separately, including overnight returns. */
export function kantenBeleg(reise: Trip, kante: Bewegungskante, weg: Belege['wege'][number], belege: Belege) {
  const { ab, an, teil } = weg
  const heimat = { name: reise.origin, placeId: reise.originPlaceId }
  const abPasst = ab && besuchsgrenzeBelegt(teil.ab, ab, belege.grenzen.get(ab)?.ab)
  const anPasst = an && besuchsgrenzeBelegt(teil.an, an, belege.grenzen.get(an)?.an)
  const beiHeimat = (ende: Ende, datum: string | null) =>
    ortBelegt(ende, heimat) && datumBelegt(ende?.datum, datum)
    && (teil.flugteil === undefined || heimat.placeId?.startsWith('airport:'))
  if (kante.art === 'outbound') return an && kante.id === `outbound:${an.stage.id}`
    && beiHeimat(teil.ab, reise.startDate) && anPasst && datumBelegt(teil.an?.datum, kante.date)
  if (kante.art === 'return') return ab && kante.id === `return:${ab.stage.id}`
    && abPasst && beiHeimat(teil.an, reise.endDate) && datumBelegt(teil.ab?.datum, kante.date)
  return ab && an && kante.id === `connection:${ab.stage.id}:${an.stage.id}`
    && abPasst && anPasst && datumBelegt(teil.an?.datum, kante.date)
}

/** A stay or the explicitly stored home airport can identify a leg endpoint.
 * A matching title or an airport in another leg supplies no evidence here. */
export function flugteilePruefen(reise: Trip, items: TripItem[], belege: Belege, melden: Melden): Ergebnis {
  const fluege = items.filter(item => item.kind === 'flight')
  if (!fluege.length) {
    const title = 'Kein Flug eingetragen', detail = 'Womit du reist, ist noch offen.'
    melden({ id: 'flights:no_stored_flight', domain: 'flights', source: 'flugAbdeckung', state: 'unknown',
      title, detail, refs: {}, ersetztHinweis: 'coverage:fluege', evidence: { status: 'no_stored_flight' } })
    return { coverage: 'unavailable', detail: `${title}. ${detail}`, reasons: [] }
  }
  let unklar = false
  let umstieg = false
  let datumswechsel = 0
  const uhrzeit = (zeit: string | null) => !!zeit && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(zeit)
  function offenerTeil(item: TripItem, index: number | null, title: string, detail: string) {
    unklar = true
    melden({ id: JSON.stringify(['flugteil', item.id, index]), domain: 'flights', source: 'flugAbdeckung', state: 'not_evaluable',
      title, detail, refs: { itemIds: [item.id] }, evidence: { status: 'incomplete_leg' } })
  }
  for (const item of fluege) {
    if (!item.routeItinerary?.legs.length) offenerTeil(item, null, 'Flugroute fehlt', 'Für diesen Flug ist noch keine Route eingetragen.')
  }
  const istHeimatflughafen = (iata: string | null | undefined) => !!iata && reise.originPlaceId === `airport:${iata}`
  for (const { item, teil, ab, an } of belege.wege) {
    if (teil.flugteil === undefined) continue
    const segmente = item.routeItinerary!.legs[teil.flugteil]!.segments
    umstieg ||= segmente.length > 1
    datumswechsel += segmente.filter(s => s.departureDate && s.arrivalDate && s.departureDate < s.arrivalDate &&
      uhrzeit(s.departureTime) && uhrzeit(s.arrivalTime)).length
    if (teil.hinweis) {
      offenerTeil(item, teil.flugteil, 'Flugteil nicht eindeutig zuordenbar', teil.hinweis)
      continue
    }
    if (teil.ab && teil.an && (ab || istHeimatflughafen(teil.ab.airportCode)) &&
      (an || istHeimatflughafen(teil.an.airportCode)) && segmente.every(s =>
        s.origin.airportCode && s.destination.airportCode && kalendertagUtc(s.departureDate) !== null &&
        kalendertagUtc(s.arrivalDate) !== null && uhrzeit(s.departureTime) && uhrzeit(s.arrivalTime))) continue
    offenerTeil(item, teil.flugteil, `Flugteil ${teil.flugteil + 1} nicht vollständig prüfbar`,
      'Start, Ziel, Datum oder Uhrzeit sind nicht eindeutig.')
  }
  const spaeter = datumswechsel === 1 ? '1 Teilflug kommt' : `${datumswechsel} Teilflüge kommen`
  return { coverage: unklar || umstieg ? 'partial' : 'complete',
    detail: `${fluege.length === 1 ? '1 Flug' : `${fluege.length} Flüge`} im Plan.`
      + (fluege.some(item => (item.routeItinerary?.legs.length ?? 0) > 1) ? ' Hin- und Rückflug zählen je für sich.' : '')
      + (unklar ? ' Mindestens eine Flugroute lässt sich nicht vollständig prüfen.' : '')
      + (datumswechsel ? ` ${spaeter} an einem späteren Datum an. Ob du dabei an Bord übernachtest, ist offen.` : '')
      + (umstieg ? ' Ob die Umsteigezeit reicht, lässt sich mit Ortszeiten nicht sicher sagen.' : ''),
    reasons: unklar ? ['unassigned_flight'] : [] }
}

export function aufenthaltePruefen(reise: Trip, items: TripItem[], belege: Belege, melden: Melden): Ergebnis {
  let teilweise = false
  const tage = new Map(reise.days.map(tag => [tag.id, tag]))
  const etappen = new Set(reise.stages.map(s => s.id))
  function fund(key: string[], state: AuditFinding['state'], title: string, detail: string, refs: AuditFinding['refs'], ersetztHinweis?: string) {
    if (state !== 'proven_conflict' && state !== 'known_gap') teilweise = true
    melden({ id: JSON.stringify(['aufenthalt', ...key]), domain: 'stays', source: 'aufenthalte', state, title, detail, refs, ersetztHinweis,
      evidence: { status: key[0]! } })
  }
  const ort = (id: string | null | undefined) => {
    const etappe = reise.stages.find(s => s.id === id)
    return etappe ? gespeicherteEtappeAnzeigen(etappe) : null
  }
  const tagName = (tag: { dayIndex: number; dayDate: string | null }) => tag.dayDate ? datumKurz(tag.dayDate) : `Tag ${tag.dayIndex}`
  for (const tag of reise.days) {
    if (reise.stages.length && (!tag.stageId || !etappen.has(tag.stageId))) fund(['tag', tag.id], 'missing_data',
      'Tag ohne Aufenthalt', `Tag ${tag.dayIndex}${tag.dayDate ? ` · ${datumKurz(tag.dayDate)}` : ''}: Wo du an diesem Tag bist, steht noch nicht fest.`, { dayIds: [tag.id] })
  }
  for (const item of items) {
    const tag = item.dayId ? tage.get(item.dayId) : undefined
    const refs = { itemIds: [item.id], dayIds: tag ? [tag.id] : [] }
    const termin = tag && geschuetzteTerminabweichung(item, tag.dayDate)
    if (item.stageId && (!etappen.has(item.stageId) || (tag?.stageId && tag.stageId !== item.stageId))) {
      const eintragOrt = ort(item.stageId), tagOrt = ort(tag?.stageId)
      fund(['ort', item.id], 'proven_conflict', 'Ort und Reisetag passen nicht zusammen',
        [!eintragOrt ? 'Der Ort dieses Eintrags gehört nicht mehr zur Reise.'
          : tagOrt ? `Der Eintrag gehört zu ${eintragOrt}, sein Reisetag zu ${tagOrt}.` : `Der Eintrag gehört zu ${eintragOrt}, sein Reisetag nicht.`,
        termin && mitSatzpunkt(termin)].filter(Boolean).join(' '), refs, termin ? `item.date_mismatch:${item.id}` : undefined)
    } else if (termin) {
      fund(['termin', item.id], 'proven_conflict', 'Gespeicherter Termin weicht vom Reisetag ab', termin, refs, `item.date_mismatch:${item.id}`)
    } else if (!tag && !item.stageId && item.kind !== 'note' && item.kind !== 'flight' && item.kind !== 'transfer' && item.kind !== 'stay') {
      fund(['zuordnung', item.id], 'missing_data', 'Eintrag ohne Reisetag',
        'Ordne ihn einem Reisetag zu oder lass ihn für später gemerkt.', refs)
    }
    if (item.kind === 'stay' && item.startsOn && item.endsOn && item.endsOn <= item.startsOn) {
      fund(['unterkunftsdaten', item.id], 'proven_conflict', 'Check-in und Check-out passen nicht zusammen',
        'Der Check-out liegt am Tag des Check-ins oder davor.', refs)
    }
    if ((item.startsOn && reise.startDate && item.startsOn < reise.startDate)
      || (item.endsOn && reise.endDate && item.endsOn > reise.endDate)
      || (item.startsOn && reise.endDate && item.startsOn > reise.endDate)
      || (item.endsOn && reise.startDate && item.endsOn < reise.startDate)) {
      fund(['grenzen', item.id], 'proven_conflict', 'Der Eintrag liegt ausserhalb der Reisedaten',
        'Mindestens ein Datum liegt vor der Abreise oder nach dem Reiseende.', refs)
    }
  }
  for (const { von, nach, abTag, anTag, weg, unklar } of belege.uebergaenge) {
    if (weg) continue
    const abOrt = gespeicherteEtappeAnzeigen(von.stage), anOrt = gespeicherteEtappeAnzeigen(nach.stage)
    // Beide Reisetage, ohne daraus Abfahrt oder Ankunft abzuleiten. So bleiben auch wiederholte Orte unterscheidbar.
    fund(['weg', abTag.id, anTag.id], unklar ? 'not_evaluable' : 'known_gap',
      `${unklar ? 'Verbindung unklar' : 'Verbindung offen'}: ${abOrt} → ${anOrt}`,
      `${unklar ? 'Dazu lässt sich kein Eintrag eindeutig zuordnen' : 'Dafür ist noch keine Verbindung eingetragen'}. Reisetage: ${tagName(abTag)} in ${abOrt}, ${tagName(anTag)} in ${anOrt}.`,
      { dayIds: [abTag.id, anTag.id] })
  }
  return { coverage: !belege.besuche.length ? 'unavailable' : teilweise ? 'partial' : 'complete',
    detail: belege.besuche.length ? 'Verglichen werden Orte, Reisetage und Verbindungen. Ein freier Tag braucht keine Aktivität.' : 'Noch keine Aufenthalte im Plan.', reasons: [] }
}

export function kostenPruefen(reise: Trip, kontext: AuditKontext, melden: Melden): Ergebnis {
  const bild = kontext.kosten ?? kostenbild(reise)
  const fund = (status: string, state: AuditFinding['state'], title: string, detail: string, itemIds: string[] = [], aktion?: AuditFinding['aktion']) =>
    melden({ id: 'kosten:' + status, domain: 'costs', source: 'kostenbild', state, title, detail, refs: { itemIds }, aktion, evidence: { status } })
  if (bild.ohnePreis.length) {
    const anzahl = bild.ohnePreis.length
    const bearbeitbar = bild.ohnePreis.find(p => p.art === 'transfer' || p.art === 'rental_car')
    fund('fehlend', 'missing_data', anzahl === 1 ? 'Für 1 Eintrag fehlt der Preis' : `Für ${anzahl} Einträge fehlt der Preis`,
      `${anzahl === 1 ? 'Er fehlt' : 'Sie fehlen'} in der Summe.` + (bild.ohnePreis.some(p => ['flight', 'stay', 'activity'].includes(p.art))
        ? ' Eigene Preise für Flüge, Unterkünfte und Aktivitäten kannst du noch nicht eintragen.' : ''),
      bild.ohnePreis.map(p => p.id), bearbeitbar
        ? { art: 'bereich', bereich: 'uebersicht', planZiel: { art: 'item', id: bearbeitbar.id } }
        : undefined)
  }
  if (bild.ungueltig || bild.mehrdeutig) fund('ungueltig', 'proven_conflict', 'Gespeicherte Preise passen nicht zusammen',
    'Unvollständige und widersprüchliche Beträge zählen nicht in der Summe.')
  if (bild.budget?.vergleich && bild.budget.vergleich.rest < 0) fund('budget', 'known_gap', 'Die gespeicherten Preise liegen über deinem Budget',
    `Die Summe liegt ${betragLesbar(-bild.budget.vergleich.rest, bild.budget.waehrung)} darüber.`)
  const summen = bild.summen.map(s => betragLesbar(s.gesamt, s.waehrung)).join(' · ')
  return { coverage: !bild.vollstaendig ? 'partial' : bild.posten.length ? 'complete' : 'unavailable',
    detail: (summen ? `Preise im Plan: ${summen}.` : 'Noch kein gültiger Preis im Plan.') +
      (bild.posten.some(p => p.quelle === 'nutzer') ? ' Eigene Unterkunftspreise gelten für den ganzen Aufenthalt.' : '') +
      (bild.budget && !bild.budget.vergleich ? ' Mit deinem Budget lässt sich das noch nicht vergleichen.' : ''), reasons: [] }
}

export function reisendePruefen(reise: Trip, kontext: AuditKontext, melden: Melden): Ergebnis {
  let fehlt = false
  for (const slot of travellerSlots(reise).filter(s => s.applicable)) {
    const aktion = kontext.reisendeBearbeitbar ? { art: 'bereich', bereich: 'uebersicht',
      preparationZiel: { bereich: 'reisende-dokumente', travellerClientRef: slot.clientRef } } as const : undefined
    const ablauf = slot.traveller?.documents.map(d => d.expiresOn).filter((datum): datum is string =>
      !!datum && !!reise.endDate && datum < reise.endDate && kalendertagUtc(datum) !== null).sort()[0]
    if (ablauf) melden({ id: JSON.stringify(['ablauf', slot.clientRef]), domain: 'entry', source: 'reisevorbereitung', state: 'possible_conflict',
      title: `Dokument läuft vor Reiseende ab · ${slot.label}`, detail: `Ein gespeichertes Dokument ist bis ${datumKurz(ablauf)} gültig. Prüfe, welches du verwenden möchtest.`,
      refs: {}, frist: ablauf, aktion, evidence: { status: 'document_expiry', date: ablauf } })
    const fakten = travellerFehlendeKernfakten(slot.traveller)
    if (!fakten.some(f => ['nationality','document_type','document_issuing_country','document_expiry'].includes(f))) continue
    fehlt = true
    melden({ id: JSON.stringify(['dokument', slot.clientRef]), domain: 'entry', source: 'reisevorbereitung', state: 'missing_data',
      title: `Reisedokumente ergänzen · ${slot.label}`, detail: officialFehlendeAngabenText(fakten),
      aktion,
      evidence: { status: 'missing_traveller_facts', reasons: fakten },
      refs: { travellerClientRef: slot.clientRef } })
  }
  const zeilen = kontext.einreise ?? []
  return { coverage: !zeilen.length || zeilen.every(z => z.ampel === 'neutral') ? 'unavailable'
    : fehlt || zeilen.some(z => z.ampel === 'neutral') ? 'partial' : 'complete',
    detail: zeilen.length && !zeilen.every(z => z.ampel === 'neutral') ? zeilen.map(z => `${z.land}: ${z.ampelText}`).join(' · ')
      : 'Für deine Ziele liegt noch keine bestätigte Einreiseangabe vor.',
    reasons: [] }
}
