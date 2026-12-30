import { kalendertagNummer } from '@/lib/trips/datum-anzeige'
import type { Wahl } from './katalog'

const schweiz = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' })

// Gemeinsamer Stichtag für den Schweizer Katalog, auch auf Reisen und bei Sommerzeitwechsel.
export function katalogtag(zeit = new Date()) {
  return schweiz.format(zeit)
}

export function belegterStand(wert: unknown, heute = katalogtag()) {
  return typeof wert === 'string' && kalendertagNummer(wert) !== null && wert <= heute ? wert : ''
}

export function aktuelleWerte(werte: Wahl[], stand: unknown, heute = katalogtag()): Wahl[] {
  const quelle = kalendertagNummer(belegterStand(stand, heute))
  const jetzt = kalendertagNummer(heute)
  if (quelle !== null && jetzt !== null && jetzt - quelle <= 7) return werte
  return werte.map(wert => ({ ...wert, preis: null }))
}
