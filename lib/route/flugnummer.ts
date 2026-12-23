/**
 * Optional user flight number on a stored route segment.
 * Not a provider confirmation, PNR, ticket number or booking reference.
 * `lib/route/domain.ts` stays the Official-Truth pin; this reader is additive.
 */

export const FLUGNUMMER_UNGUELTIG =
  'Bitte gib eine Flugnummer mit Buchstaben oder Ziffern an, höchstens 16 Zeichen.'

export type FlugnummerAngabe = 'fehlend' | 'leer' | 'wert' | 'ungueltig'

const STEUERZEICHEN = /[\u0000-\u001F\u007F]/
const ERLAUBT = /^[A-Z0-9]+(?: [A-Z0-9]+)*$/
const MAX = 16

export function flugnummerAngabeLesen(wert: unknown): FlugnummerAngabe {
  if (wert === undefined) return 'fehlend'
  if (wert === null || wert === '') return 'leer'
  if (typeof wert !== 'string') return 'ungueltig'
  if (STEUERZEICHEN.test(wert)) return 'ungueltig'
  const normal = wert.trim().replace(/\s+/g, ' ').toUpperCase()
  if (normal === '') return 'leer'
  if (normal.length > MAX) return 'ungueltig'
  if (!ERLAUBT.test(normal) || !/[0-9]/.test(normal)) return 'ungueltig'
  return 'wert'
}

/** Canonical user flight number, or null when open. Invalid input stays unread. */
export function flugnummerLesen(wert: unknown): string | null {
  if (flugnummerAngabeLesen(wert) !== 'wert' || typeof wert !== 'string') return null
  return wert.trim().replace(/\s+/g, ' ').toUpperCase()
}
