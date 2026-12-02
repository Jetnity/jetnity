// Welche Etappen überhaupt ein Ortsfoto bekommen können. Rein und ohne Netz, damit Server und Client dasselbe sagen.

import { landName } from '@/lib/country/darstellung'
import type { TripSummaryStage } from '@/types/trips'

export type Bildziel = Pick<TripSummaryStage, 'name' | 'countryCode' | 'placeId'>

function namensschluessel(name: string): string {
  return name.trim().toLocaleLowerCase('de').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ')
}

/** Eine Etappe, die nur ihr Land nennt («Thailand» in TH), hat keinen konkreten Ort: ein Stadtfoto würde einen Ort behaupten, den die Reise nie nannte. */
export function nenntNurLand(etappe?: Bildziel): boolean {
  const code = etappe?.countryCode
  if (!etappe || !code) return false
  const name = namensschluessel(etappe.name)
  return name !== '' && ['de', 'en'].some((sprache) => namensschluessel(landName(code, sprache)) === name)
}

/**
 * Suchparameter für `/api/travel-images`, oder `''`, wenn für die Etappe kein Foto gesucht wird: Es braucht die belegte
 * GeoNames-Kennung und das Land, und die Etappe darf nicht nur ein Land nennen. Ein Name allein wird nie gesucht.
 */
export function fotoSuche(ziel?: Bildziel): string {
  if (!ziel || nenntNurLand(ziel) || !ziel.placeId?.startsWith('geonames:') || !ziel.countryCode) return ''
  return new URLSearchParams({ place: ziel.placeId, country: ziel.countryCode }).toString()
}
