import 'server-only'
import { erstellePruefadapter, type Quelle } from '@/lib/travelpayouts-data-api-p0/adapter'
import { reisetage, type Auswahl, type Preiszeile } from '@/lib/travelpayouts-data-api-p0/vertrag'

export const stand = Date.parse('2027-04-07T07:35:00Z')
export const einfach = { von: 'ZRH', nach: 'LIS', hin: '2027-04-15', art: 'einfach', feld: 'hin' } satisfies Auswahl
export const retour = { ...einfach, art: 'retour', rueck: '2027-04-22', feld: 'hin' } satisfies Auswahl

const katalog = (['ZRH', 'GVA', 'BSL'] as const).flatMap((von): Auswahl[] => [
  { ...einfach, von }, { ...retour, von }, { ...retour, von, feld: 'rueck' },
])

export function pruefadapter(fixture: Quelle, jetzt: () => number) {
  return erstellePruefadapter(katalog, fixture, jetzt)
}

export function zeile(a: Auswahl = einfach): Preiszeile {
  return {
    origin: a.von,
    destination: a.nach,
    show_to_affiliates: true,
    trip_class: 0,
    number_of_changes: 0,
    value: 184,
    actual: true,
    depart_date: a.hin,
    return_date: a.art === 'retour' ? a.rueck : '',
    found_at: '2027-04-07T09:16:00+02:00',
  }
}

export function probe(data: unknown) {
  return { status: 200, markt: 'CH', waehrung: 'CHF', json: JSON.stringify({ success: true, data }) }
}

export function beispiel(a: Auswahl) {
  const betraege = [162, 128, 149, 184, null, 215, 176]
  const daten = reisetage(a, stand).flatMap((tag, i) => {
    const preis = betraege[i]
    return preis ? [{
      ...zeile(a),
      [a.feld === 'hin' ? 'depart_date' : 'return_date']: tag,
      value: a.art === 'retour' ? preis + 90 : preis,
    }] : []
  })
  return pruefadapter(async () => probe(daten), () => stand).lesen(a)
}
