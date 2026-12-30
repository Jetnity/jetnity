import type { MerkEintrag, MerkPruefung } from '../vertrag'

export type Gemerkt = Extract<MerkPruefung, { ok: true }>

export const familien = {
  konkretes_angebot: 'Angebote',
  suche: 'Suchen',
  verbindungshinweis: 'Hinweise',
}

export const kategorien = {
  flight: 'Flüge', stay: 'Unterkünfte', activity: 'Aktivitäten', rental_car: 'Mietwagen',
  transfer: 'Transfers', verbindungen: 'Verbindungen',
}

export function kategorie(e: MerkEintrag) {
  if (e.familie === 'konkretes_angebot') return e.kategorie
  if (e.familie === 'verbindungshinweis') return 'verbindungen'
  return e.art === 'flugsuche' ? 'flight' : 'stay'
}

const kabinen = { economy: 'Economy', premium_economy: 'Premium Economy', business: 'Business', first: 'First Class' }
const verkehr = {
  train: 'Zug', bus: 'Bus', flight: 'Flug', avia: 'Flug', ferry: 'Fähre', van: 'Minibus', charter: 'Charter',
}

function termin(tag: string | null, zeit?: string | null) {
  return tag ? [tag.split('-').reverse().join('.'), zeit].filter(Boolean).join(', ') : ''
}

function zeitraum(start: string, ende: string) {
  if (!start) return ende ? 'Bis ' + ende : 'Datum offen'
  return ende ? start + ' – ' + ende : start
}

export function angaben(e: MerkEintrag) {
  if (e.familie === 'konkretes_angebot') {
    return {
      titel: e.titel,
      wann: zeitraum(termin(e.startsOn, e.startsAt), termin(e.endsOn, e.endsAt)),
      detail: e.source === 'manual' ? 'Manuell gemerkt' : 'DiscoverCars',
    }
  }
  if (e.familie === 'verbindungshinweis') {
    return {
      titel: e.von + ' → ' + e.nach,
      wann: e.art === 'omio' ? termin(e.datum) : 'Ohne Reisetag',
      detail: verkehr[e.modus] + (e.art === 'omio' ? ' · Omio' : ' · 12Go · Zielregion'),
    }
  }
  if (e.art === 'unterkunftssuche') {
    const filter = [e.sterne ? 'ab ' + e.sterne + ' Sternen' : '', e.bewertung ? 'ab ' + e.bewertung + '/10' : '']
    return {
      titel: e.adresse || e.ort,
      wann: zeitraum(termin(e.anreise), termin(e.abreise)),
      detail: [e.erwachsene + (e.erwachsene === 1 ? ' Erwachsener' : ' Erwachsene'),
        e.kinder + (e.kinder === 1 ? ' Kind' : ' Kinder'), e.zimmer + ' Zimmer',
        'Suche in ' + e.waehrung + (e.preisdarstellung === 'total' ? ' gesamt' : ' pro Nacht'), ...filter,
      ].filter(Boolean).join(' · '),
    }
  }
  const personen = e.suchweg === 'booking'
    ? [e.gaeste + (e.gaeste === 1 ? ' Person' : ' Personen'), e.direkt ? 'Direktflug' : '', 'Suche in ' + e.waehrung, 'Booking.com']
    : [e.erwachsene + (e.erwachsene === 1 ? ' Erwachsener' : ' Erwachsene'), e.kinder + (e.kinder === 1 ? ' Kind' : ' Kinder'),
      e.babys + (e.babys === 1 ? ' Baby' : ' Babys'), 'Travelpayouts']
  return {
    titel: e.von + (e.flugArt === 'retour' ? ' ↔ ' : ' → ') + e.nach + (e.rueckflugAb ? ' · zurück ab ' + e.rueckflugAb : ''),
    wann: zeitraum(termin(e.hin), termin(e.rueck)),
    detail: [kabinen[e.kabine], ...personen].filter(Boolean).join(' · '),
  }
}

export function filtern(liste: readonly Gemerkt[], familie: string, bereich: string, begriff: string) {
  const woerter = begriff.toLocaleLowerCase('de-CH').trim().split(/\s+/)
  return liste.filter(({ eintrag, beschriftung }) => {
    if (familie && eintrag.familie !== familie) return false
    const art = kategorie(eintrag)
    if (bereich && art !== bereich) return false
    const felder = [beschriftung, kategorien[art], ...Object.values(angaben(eintrag))].join(' ').toLocaleLowerCase('de-CH')
    return woerter.every(wort => felder.includes(wort))
  })
}

export function waehrungshinweis(vergleich: readonly Gemerkt[]) {
  const einheiten = new Set(vergleich.flatMap(({ eintrag }) => 'waehrung' in eintrag ? [eintrag.waehrung] : []))
  return einheiten.size > 1
    ? 'Unterschiedliche Suchwährungen. Es gibt keinen Preisvergleich und keine Umrechnung.'
    : 'Währungen sind Suchvorgaben. Es liegen keine geprüften Preise vor.'
}
