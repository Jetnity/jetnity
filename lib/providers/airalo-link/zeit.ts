import { airaloP1KalenderdatumZulaessig } from '@/lib/trips/airalo-p1/vertrag'

// Reine Kalenderdaten gelten in UTC, Zeitstempel brauchen eine explizite Zone.
export function zeitpunkt(wert: string | null, tagesende = false): number {
  if (!wert || !airaloP1KalenderdatumZulaessig(wert.slice(0, 10))) return NaN
  if (wert.length === 10) return Date.parse(wert) + (tagesende ? 86_399_999 : 0)
  if (!/^.{10}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:0\d|1[0-3]):?[0-5]\d|[+-]14:?00)$/.test(wert)) return NaN
  return Date.parse(wert)
}

export function aktualitaet(quelle: string | null, jetzt: string, abruf = jetzt) {
  const datum = zeitpunkt(quelle)
  const heute = zeitpunkt(jetzt)
  const gelesen = zeitpunkt(abruf)
  return datum <= gelesen && gelesen <= heute && Math.floor(datum / 86400000) === Math.floor(heute / 86400000)
    ? 'bestaetigt' as const : 'Aktualität nicht bestätigt' as const
}

export function aktionszeitraum(beginn: string | null, ende: string | null): string | null {
  // Ein einzelnes Datum ist im Feed ein Ende. Leere Grenzen explizit erhalten.
  return beginn || ende ? (beginn ?? '') + '/' + (ende ?? '') : null
}

export function aktionszeit(zeitraum: string | null, jetzt: string, frisch: boolean) {
  const teile = zeitraum?.split('/') ?? []
  const start = teile.length === 2 ? teile[0]! : null
  const ende = teile.length === 2 ? teile[1]! : teile.length === 1 ? teile[0]! : null
  const von = zeitpunkt(start)
  const bis = zeitpunkt(ende, true)
  const nun = zeitpunkt(jetzt)
  let status: 'unbekannt' | 'ungueltig' | 'geplant' | 'abgelaufen' | 'gueltig' = 'unbekannt'
  if (!zeitraum) status = 'unbekannt'
  else if (teile.length > 2 || !Number.isFinite(nun)) status = 'ungueltig'
  else if (ende && !Number.isFinite(bis)) status = 'ungueltig'
  else if (start && !Number.isFinite(von)) status = 'ungueltig'
  else if (start && ende && !(von <= bis)) status = 'ungueltig'
  else if (ende && nun > bis) status = 'abgelaufen'
  else if (!start) status = 'unbekannt'
  else if (!ende) status = 'unbekannt'
  else if (nun < von) status = 'geplant'
  else status = 'gueltig'
  return {
    aktionsbeginn: Number.isFinite(von) ? start : null,
    aktionsende: Number.isFinite(bis) ? ende : null,
    aktionsendeStatus: status,
    aktionAlsKaufpreis: frisch && status === 'gueltig',
  }
}
