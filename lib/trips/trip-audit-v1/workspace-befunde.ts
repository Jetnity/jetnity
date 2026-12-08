import { aufenthalte, aufenthaltsAbschnitte, zielaufenthalt } from '@/lib/trips/aufenthalt'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { datumKurz, mitSatzpunkt } from '@/lib/trips/datum-anzeige'
import { geschuetzteTerminabweichung } from '@/lib/trips/attention'
import { kostenbild, type Kostenbild } from '@/lib/trips/kostenbild'
import { travellerSlots } from '@/lib/readiness/party'
import { travellerFehlendeKernfakten } from '@/lib/readiness/traveller-kontext'
import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import { kalendertagUtc } from '@/lib/trips/tage'
import type { Trip, TripItem } from '@/types/trips'
import type { AuditFinding, AuditSection } from './audit'

export type AuditKontext = {
  kosten?: Kostenbild
  einreise?: readonly EinreiseUebersichtZeile[]
  reisendeBearbeitbar?: boolean
}
type Melden = (fund: AuditFinding) => void
type Ergebnis = Pick<AuditSection, 'coverage' | 'detail' | 'reasons'>

export function aufenthaltsBelege(reise: Trip, items: TripItem[]) {
  const besuche = aufenthalte(reise)
  const fahrnaechte: { start: string; end: string }[] = []
  function fahrnacht(start: string | null, end: string | null) {
    if (start && end && start < end && kalendertagUtc(start) !== null && kalendertagUtc(end) !== null) {
      fahrnaechte.push({ start, end })
    }
  }
  const wege = items.flatMap(item => aufenthaltsAbschnitte(item).map(teil => {
    const ab = teil.ab ? zielaufenthalt(besuche, teil.ab) : null
    const an = teil.an ? zielaufenthalt(besuche, teil.an) : null
    // Only movement can cover a night. A layover between segments cannot.
    if (ab || an) {
      const flugteil = teil.flugteil === undefined ? undefined : item.routeItinerary?.legs[teil.flugteil]
      if (flugteil && teil.ab && teil.an) {
        for (const segment of flugteil.segments) {
          if (segment.departureTime && segment.arrivalTime) fahrnacht(segment.departureDate, segment.arrivalDate)
        }
      } else if (item.mobilityMode && item.startsAt && item.endsAt &&
        (teil.ab?.name || teil.ab?.placeId) && (teil.an?.name || teil.an?.placeId)) {
        fahrnacht(teil.ab.datum, teil.an.datum)
      }
    }
    return { item, ab, an, teil }
  }))
  const mitTagen = besuche.filter(b => b.dayIds.length)
  const mitWeg = new Set(wege.map(w => w.item))
  const ohneWeg = items.some(i => (i.kind === 'flight' || i.kind === 'transfer') && !mitWeg.has(i))
  return { besuche, wege, fahrnaechte, mitTagen, ohneWeg }
}
type Belege = ReturnType<typeof aufenthaltsBelege>

export function aufenthaltePruefen(reise: Trip, items: TripItem[], belege: Belege, melden: Melden): Ergebnis {
  let teilweise = false
  const tage = new Map(reise.days.map(tag => [tag.id, tag]))
  const etappen = new Set(reise.stages.map(s => s.id))
  function fund(key: string[], state: AuditFinding['state'], title: string, detail: string, refs: AuditFinding['refs']) {
    if (state !== 'proven_conflict' && state !== 'known_gap') teilweise = true
    melden({ id: JSON.stringify(['aufenthalt', ...key]), domain: 'stays', source: 'aufenthalte', state, title, detail, refs,
      evidence: { status: key[0]! } })
  }
  for (const tag of reise.days) {
    if (reise.stages.length && (!tag.stageId || !etappen.has(tag.stageId))) fund(['tag', tag.id], 'missing_data',
      'Der Aufenthalt für diesen Tag ist offen', 'Im Reiseplan ist diesem Tag kein vorhandener Aufenthalt zugeordnet.', { dayIds: [tag.id] })
  }
  for (const item of items) {
    const tag = item.dayId ? tage.get(item.dayId) : undefined
    const refs = { itemIds: [item.id], dayIds: tag ? [tag.id] : [] }
    const termin = tag && geschuetzteTerminabweichung(item, tag.dayDate)
    if (item.stageId && (!etappen.has(item.stageId) || (tag?.stageId && tag.stageId !== item.stageId))) {
      fund(['ort', item.id], 'proven_conflict', 'Ort und Tageszuordnung passen nicht zusammen',
        ['Der gespeicherte Ort dieses Eintrags stimmt mit seiner aktuellen Zuordnung im Reiseplan nicht überein.', termin].filter(Boolean).join(' '), refs)
    } else if (termin) {
      fund(['termin', item.id], 'proven_conflict', 'Gespeicherter Termin weicht vom Reisetag ab', termin, refs)
    } else if (!tag && !item.stageId && item.kind !== 'note' && item.kind !== 'flight' && item.kind !== 'transfer' && item.kind !== 'stay') {
      fund(['zuordnung', item.id], 'missing_data', 'Die Zuordnung dieses Eintrags ist offen',
        'Du kannst den Eintrag einem Reisetag zuordnen oder ihn für später gemerkt lassen.', refs)
    }
    if (item.kind === 'stay' && item.startsOn && item.endsOn && item.endsOn <= item.startsOn) {
      fund(['unterkunftsdaten', item.id], 'proven_conflict', 'Unterkunftstermine prüfen',
        'Das gespeicherte Check-out liegt am oder vor dem Check-in.', refs)
    }
    if ((item.startsOn && reise.startDate && item.startsOn < reise.startDate)
      || (item.endsOn && reise.endDate && item.endsOn > reise.endDate)
      || (item.startsOn && reise.endDate && item.startsOn > reise.endDate)
      || (item.endsOn && reise.startDate && item.endsOn < reise.startDate)) {
      fund(['grenzen', item.id], 'proven_conflict', 'Der Eintrag liegt ausserhalb der Reisedaten',
        'Mindestens ein gespeichertes Datum liegt vor der Abreise oder nach dem Reiseende.', refs)
    }
  }
  const mitTagen = belege.mitTagen
  for (let index = 1; index < mitTagen.length; index++) {
    const von = mitTagen[index - 1]!
    const nach = mitTagen[index]!
    const abTag = tage.get(von.dayIds.at(-1)!)!
    const anTag = tage.get(nach.dayIds[0]!)!
    if (anTag.dayIndex !== abTag.dayIndex + 1 || von.stage.id === nach.stage.id) continue
    if (belege.wege.some(weg => weg.ab === von && weg.an === nach)) continue
    const unklar = belege.wege.some(weg => (!weg.ab || !weg.an) && (!weg.ab || weg.ab === von) && (!weg.an || weg.an === nach))
      || belege.ohneWeg
    const route = `${von.stage.name} → ${nach.stage.name}`
    fund(['weg', abTag.id, anTag.id], unklar ? 'not_evaluable' : 'known_gap',
      unklar ? `Verbindung noch nicht zuordenbar: ${route}` : `Verbindung offen: ${route}`,
      `Zwischen diesen Aufenthalten ist ${unklar ? 'keine eindeutige Verbindung zugeordnet' : 'noch keine Verbindung eingetragen'}. ${mitSatzpunkt(anTag.dayDate ? datumKurz(anTag.dayDate) : 'Datum offen')}`,
      { dayIds: [abTag.id, anTag.id] })
  }
  for (const { item, teil } of belege.wege) {
    if (teil.hinweis) fund(['flugteil', item.id, String(teil.flugteil)], 'not_evaluable',
      'Flugteil nicht eindeutig zuordenbar', teil.hinweis, { itemIds: [item.id] })
  }
  return { coverage: !belege.besuche.length ? 'unavailable' : teilweise ? 'partial' : 'complete',
    detail: belege.besuche.length ? 'Geprüft sind die gespeicherten Orte und Tageszuordnungen. Ein freier Tag braucht keine Aktivität.' : 'Noch keine Aufenthalte im Plan.', reasons: [] }
}

export function kostenPruefen(reise: Trip, kontext: AuditKontext, melden: Melden): Ergebnis {
  const bild = kontext.kosten ?? kostenbild(reise)
  const fund = (status: string, state: AuditFinding['state'], title: string, detail: string, itemIds: string[] = [], aktion?: AuditFinding['aktion']) =>
    melden({ id: 'kosten:' + status, domain: 'costs', source: 'kostenbild', state, title, detail, refs: { itemIds }, aktion, evidence: { status } })
  if (bild.ohnePreis.length) {
    const anzahl = bild.ohnePreis.length
    const bearbeitbar = bild.ohnePreis.find(p => p.art === 'transfer' || p.art === 'rental_car')
    fund('fehlend', 'missing_data', anzahl === 1 ? 'Für eine Leistung fehlt der Preis' : `Für ${anzahl} Leistungen fehlt der Preis`,
      'Diese Leistungen sind in den Summen nicht enthalten.' + (bild.ohnePreis.some(p => ['flight', 'stay', 'activity'].includes(p.art))
        ? ' Eigene Preise für Flüge, Unterkünfte und Aktivitäten sind noch nicht erfassbar.' : ''),
      bild.ohnePreis.map(p => p.id), bearbeitbar
        ? { art: 'bereich', bereich: 'uebersicht', planZiel: { art: 'item', id: bearbeitbar.id } }
        : undefined)
  }
  if (bild.ungueltig || bild.mehrdeutig) fund('ungueltig', 'proven_conflict', 'Gespeicherte Kosten sind widersprüchlich',
    'Ungültige Beträge und mehrdeutige Einträge sind von der Kostensumme ausgenommen.')
  if (bild.budget?.vergleich && bild.budget.vergleich.rest < 0) fund('budget', 'known_gap', 'Die gespeicherten Preise übersteigen dein Budget',
    `Bereits erfasste Beträge liegen ${betragLesbar(-bild.budget.vergleich.rest, bild.budget.waehrung)} über dem Reisebudget.`)
  const summen = bild.summen.map(s => betragLesbar(s.gesamt, s.waehrung)).join(' · ')
  return { coverage: !bild.vollstaendig ? 'partial' : bild.posten.length ? 'complete' : 'unavailable',
    detail: (summen ? `Gespeicherte Beträge: ${summen}.` : 'Noch keine auswertbaren Beträge.') +
      (bild.budget && !bild.budget.vergleich ? ' Ein Vergleich mit dem Budget ist derzeit nicht möglich.' : '') +
      ' Preisstand unbekannt. Eigene Buchungsmarkierungen bestätigen keine Buchung beim Anbieter.', reasons: [] }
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
      title: `Reisedokumente ergänzen · ${slot.label}`, detail: 'Für diese Person fehlen Dokument- oder Staatsangehörigkeitsangaben.',
      refs: {}, aktion,
      evidence: { status: 'missing_traveller_facts' } })
  }
  const zeilen = kontext.einreise ?? []
  return { coverage: !zeilen.length || zeilen.every(z => z.ampel === 'neutral') ? 'unavailable'
    : fehlt || zeilen.some(z => z.ampel === 'neutral') ? 'partial' : 'complete',
    detail: zeilen.length ? zeilen.map(z => `${z.land}: ${z.ampelText}`).join(' · ') : 'Amtliche Einreisehinweise sind derzeit nicht prüfbar.',
    reasons: [] }
}
