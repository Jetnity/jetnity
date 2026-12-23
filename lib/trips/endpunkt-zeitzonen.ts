import type { Trip, TripItem, TripItemKind } from '@/types/trips'

/**
 * Workspace-owned endpoint timezone contract.
 * `types/trips.ts` stays the installed pin. The old single `time_zone` column
 * is never copied into these fields.
 */
export const vorbereiteterEndpunktzeitzonenvertrag = Symbol('Endpunktzeitzonen V1')
export type Endpunktzeitzonenvertrag = typeof vorbereiteterEndpunktzeitzonenvertrag

export const ZEITZONE_GESPERRT =
  'Abfahrts- und Ankunftszeitzonen können noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'

export type PlanpunktMitEndpunktzeitzonen = TripItem & {
  departureTimeZone?: string | null
  arrivalTimeZone?: string | null
}

export type ReiseMitEndpunktzeitzonen = Omit<Trip, 'days' | 'ohneTag'> & {
  days: (Omit<Trip['days'][number], 'items'> & { items: PlanpunktMitEndpunktzeitzonen[] })[]
  ohneTag: PlanpunktMitEndpunktzeitzonen[]
}

export type OrtszeitAufloesung =
  | { art: 'eindeutig'; epochMs: number }
  | { art: 'fehlend' }
  | { art: 'ungueltig' }
  | { art: 'nicht_existent' }
  | { art: 'mehrdeutig' }

export type RechnerischeDauer =
  | { art: 'bestimmt'; minuten: number; text: string }
  | { art: 'offen'; grund: string }

const STEUERZEICHEN = /[\u0000-\u001F\u007F]/
const NUMERISCHER_OFFSET = /^(?:[Zz]|[+-](?:\d{2}(?::?\d{2}(?::\d{2})?)?|\d{1,2}))$/
const MEHRDEUTIGE_KUERZEL = /^(?:ACST|ADT|AKDT|AKST|AST|BST|CAT|CDT|CEST|CET|CST|EDT|EEST|EET|EST|GMT|HKT|HST|IST|JST|KST|MDT|MSK|MST|NDT|NST|PDT|PKT|PST|SAST|WEST|WET|WIB)$/i
const OFFSET_FENSTER_STUNDEN = 36
const ZUSAETZLICHE_OFFSET_MINUTEN = [30, 45, 90, 135] as const

export function endpunktzeitzonenAktiv(vertrag?: Endpunktzeitzonenvertrag): boolean {
  return vertrag === vorbereiteterEndpunktzeitzonenvertrag
}

function zeitzoneErlaubtFuer(kind: TripItemKind): boolean {
  return kind === 'transfer' || kind === 'flight'
}

function ianaZoneErkannt(wert: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: wert })
    return true
  } catch {
    return false
  }
}

/** Canonical IANA identifier, or null. No trim-to-valid, no offset, no abbreviation. */
export function ianaZeitzoneLesen(wert: unknown): string | null {
  if (typeof wert !== 'string') return null
  if (wert.length === 0 || wert.length > 64) return null
  if (wert !== wert.trim()) return null
  if (STEUERZEICHEN.test(wert)) return null
  if (wert.includes('..') || wert.includes('\\') || wert.includes('://')) return null
  if (wert.startsWith('/') || wert.endsWith('/')) return null
  if (NUMERISCHER_OFFSET.test(wert)) return null
  if (MEHRDEUTIGE_KUERZEL.test(wert)) return null
  if (wert !== 'UTC' && !wert.includes('/')) return null
  if (!ianaZoneErkannt(wert)) return null
  return wert
}

export function zeitzonenAuswahl(): readonly { id: string; label: string }[] {
  const ids = new Set<string>(['UTC'])
  const supported = (Intl as typeof Intl & { supportedValuesOf?: (key: 'timeZone') => string[] }).supportedValuesOf
  if (typeof supported === 'function') {
    for (const id of supported('timeZone')) {
      if (ianaZeitzoneLesen(id)) ids.add(id)
    }
  }
  return [...ids].sort((a, b) => a.localeCompare(b, 'de-CH')).map((id) => ({ id, label: zeitzoneBezeichnung(id) }))
}

function zeitzoneBezeichnung(id: string): string {
  if (id === 'UTC') return 'Koordinierte Weltzeit (UTC)'
  try {
    const name = new Intl.DateTimeFormat('de-CH', { timeZone: id, timeZoneName: 'long' })
      .formatToParts(new Date('2026-01-15T12:00:00Z'))
      .find((teil) => teil.type === 'timeZoneName')?.value
    return name ? `${name} (${id})` : id
  } catch {
    return id
  }
}

type Wanduhr = { year: number; month: number; day: number; hour: number; minute: number }

function wanduhrLesen(datum: string | null | undefined, zeit: string | null | undefined): Wanduhr | null {
  if (!datum || !zeit) return null
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum)
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(zeit)
  if (!d || !t) return null
  const year = Number(d[1]); const month = Number(d[2]); const day = Number(d[3])
  const probe = new Date(Date.UTC(year, month - 1, day))
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null
  return { year, month, day, hour: Number(t[1]), minute: Number(t[2]) }
}

function lokaleTeile(utcMs: number, timeZone: string): Wanduhr & { second: number } | null {
  try {
    const teile = new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(utcMs))
    const zahl = (typ: Intl.DateTimeFormatPartTypes) => {
      const wert = Number(teile.find((teil) => teil.type === typ)?.value)
      return Number.isFinite(wert) ? wert : null
    }
    const year = zahl('year'); const month = zahl('month'); const day = zahl('day')
    const hour = zahl('hour'); const minute = zahl('minute'); const second = zahl('second')
    if (year === null || month === null || day === null || hour === null || minute === null || second === null) return null
    return { year, month, day, hour, minute, second }
  } catch {
    return null
  }
}

function offsetMs(utcMs: number, timeZone: string): number | null {
  const teile = lokaleTeile(utcMs, timeZone)
  if (!teile) return null
  const alsUtc = Date.UTC(teile.year, teile.month - 1, teile.day, teile.hour, teile.minute, teile.second)
  return Number.isFinite(alsUtc) ? alsUtc - utcMs : null
}

function instantsFuer(wanduhr: Wanduhr, timeZone: string): number[] {
  const alsUtc = Date.UTC(wanduhr.year, wanduhr.month - 1, wanduhr.day, wanduhr.hour, wanduhr.minute, 0)
  const offsets = new Set<number>()
  for (let stunde = -OFFSET_FENSTER_STUNDEN; stunde <= OFFSET_FENSTER_STUNDEN; stunde += 1) {
    const offset = offsetMs(alsUtc + stunde * 3_600_000, timeZone)
    if (offset !== null) offsets.add(offset)
  }
  for (const minuten of ZUSAETZLICHE_OFFSET_MINUTEN) {
    const plus = offsetMs(alsUtc + minuten * 60_000, timeZone)
    const minus = offsetMs(alsUtc - minuten * 60_000, timeZone)
    if (plus !== null) offsets.add(plus)
    if (minus !== null) offsets.add(minus)
  }
  const instants = new Set<number>()
  for (const offset of offsets) {
    const kandidat = alsUtc - offset
    const teile = lokaleTeile(kandidat, timeZone)
    if (
      teile && teile.year === wanduhr.year && teile.month === wanduhr.month && teile.day === wanduhr.day
      && teile.hour === wanduhr.hour && teile.minute === wanduhr.minute && teile.second === 0
    ) instants.add(kandidat)
  }
  return [...instants].sort((a, b) => a - b)
}

export function ortszeitAufloesen(
  datum: string | null | undefined,
  zeit: string | null | undefined,
  zone: unknown,
): OrtszeitAufloesung {
  if (!datum || !zeit || zone == null || zone === '') return { art: 'fehlend' }
  const kennung = ianaZeitzoneLesen(zone)
  if (!kennung) return { art: 'ungueltig' }
  const wanduhr = wanduhrLesen(datum, zeit)
  if (!wanduhr) return { art: 'ungueltig' }
  const instants = instantsFuer(wanduhr, kennung)
  if (instants.length === 1) return { art: 'eindeutig', epochMs: instants[0]! }
  if (instants.length === 0) return { art: 'nicht_existent' }
  return { art: 'mehrdeutig' }
}

function dauerText(minuten: number): string {
  const stunden = Math.floor(minuten / 60)
  const rest = minuten % 60
  if (stunden === 0) return `${rest} Minuten`
  if (rest === 0) return stunden === 1 ? '1 Stunde' : `${stunden} Stunden`
  return `${stunden === 1 ? '1 Stunde' : `${stunden} Stunden`} ${rest} Minuten`
}

export function rechnerischeDauer(eingabe: {
  startsOn?: string | null
  startsAt?: string | null
  endsOn?: string | null
  endsAt?: string | null
  departureTimeZone?: unknown
  arrivalTimeZone?: unknown
}): RechnerischeDauer {
  if (!eingabe.startsOn || !eingabe.startsAt) return { art: 'offen', grund: 'Abfahrtsdatum oder Abfahrtszeit fehlt.' }
  if (!eingabe.endsOn || !eingabe.endsAt) return { art: 'offen', grund: 'Ankunftsdatum oder Ankunftszeit fehlt.' }
  if (eingabe.departureTimeZone == null || eingabe.departureTimeZone === '') {
    return { art: 'offen', grund: 'Die Zeitzone bei Abfahrt fehlt.' }
  }
  if (eingabe.arrivalTimeZone == null || eingabe.arrivalTimeZone === '') {
    return { art: 'offen', grund: 'Die Zeitzone bei Ankunft fehlt.' }
  }
  const start = ortszeitAufloesen(eingabe.startsOn, eingabe.startsAt, eingabe.departureTimeZone)
  const ende = ortszeitAufloesen(eingabe.endsOn, eingabe.endsAt, eingabe.arrivalTimeZone)
  if (start.art === 'ungueltig' || ende.art === 'ungueltig') {
    return { art: 'offen', grund: 'Mindestens eine Zeitzonenkennung ist ungültig oder mehrdeutig.' }
  }
  if (start.art === 'nicht_existent' || ende.art === 'nicht_existent') {
    return { art: 'offen', grund: 'Diese Ortszeit gibt es wegen der Zeitumstellung nicht.' }
  }
  if (start.art === 'mehrdeutig' || ende.art === 'mehrdeutig') {
    return { art: 'offen', grund: 'Diese Ortszeit kommt wegen der Zeitumstellung zweimal vor und bleibt unbestimmt.' }
  }
  if (start.art !== 'eindeutig' || ende.art !== 'eindeutig') {
    return { art: 'offen', grund: 'Die Angaben sind unvollständig.' }
  }
  const minuten = (ende.epochMs - start.epochMs) / 60_000
  if (!Number.isInteger(minuten) || minuten <= 0) {
    return { art: 'offen', grund: 'Die Ankunft liegt zeitlich nicht nach der Abfahrt.' }
  }
  return {
    art: 'bestimmt',
    minuten,
    text: `Rechnerische Dauer: ${dauerText(minuten)}. Keine Anbieterbestätigung und keine garantierte tatsächliche Reisedauer.`,
  }
}

export function punktZeitzonen(punkt: TripItem): { departureTimeZone: string | null; arrivalTimeZone: string | null } {
  const extra = punkt as PlanpunktMitEndpunktzeitzonen
  return {
    departureTimeZone: extra.departureTimeZone ?? null,
    arrivalTimeZone: extra.arrivalTimeZone ?? null,
  }
}

export function dauerFuerPunkt(punkt: TripItem): RechnerischeDauer {
  if (!zeitzoneErlaubtFuer(punkt.kind)) return { art: 'offen', grund: 'Für diese Eintragsart wird keine Reisedauer berechnet.' }
  const zonen = punktZeitzonen(punkt)
  if (punkt.kind === 'flight' && punkt.routeItinerary?.legs?.length) {
    const legs = punkt.routeItinerary.legs
    const erstes = legs[0]?.segments[0]
    const letztesLeg = legs[legs.length - 1]
    const letztes = letztesLeg?.segments[letztesLeg.segments.length - 1]
    return rechnerischeDauer({
      startsOn: erstes?.departureDate ?? punkt.startsOn,
      startsAt: erstes?.departureTime ?? punkt.startsAt,
      endsOn: letztes?.arrivalDate ?? punkt.endsOn,
      endsAt: letztes?.arrivalTime ?? punkt.endsAt,
      departureTimeZone: zonen.departureTimeZone,
      arrivalTimeZone: zonen.arrivalTimeZone,
    })
  }
  return rechnerischeDauer({
    startsOn: punkt.startsOn, startsAt: punkt.startsAt, endsOn: punkt.endsOn, endsAt: punkt.endsAt,
    departureTimeZone: zonen.departureTimeZone, arrivalTimeZone: zonen.arrivalTimeZone,
  })
}

function allePunkte(reise: Trip): PlanpunktMitEndpunktzeitzonen[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag] as PlanpunktMitEndpunktzeitzonen[]
}

export function zeitzonenBestand(reise: Trip | null): readonly (readonly [string, string | null, string | null])[] {
  if (!reise) return []
  return allePunkte(reise)
    .filter((punkt) => punkt.departureTimeZone != null || punkt.arrivalTimeZone != null)
    .map((punkt) => [punkt.id, punkt.departureTimeZone ?? null, punkt.arrivalTimeZone ?? null] as const)
    .sort(([a], [b]) => a.localeCompare(b))
}

export type Zeitzonenangabe = 'fehlend' | 'leer' | 'wert'

/** Missing fields stay absent. Null and empty string are explicit clear intents. */
export function zeitzonenangabeLesen(wert: unknown): Zeitzonenangabe {
  if (wert === undefined) return 'fehlend'
  if (wert === null || wert === '') return 'leer'
  return 'wert'
}

export function zeitzonenSchreibenPruefen(
  kind: TripItemKind,
  departureTimeZone: unknown,
  arrivalTimeZone: unknown,
  vertrag?: Endpunktzeitzonenvertrag,
): void {
  const abfahrt = zeitzonenangabeLesen(departureTimeZone)
  const ankunft = zeitzonenangabeLesen(arrivalTimeZone)
  if (abfahrt === 'fehlend' && ankunft === 'fehlend') return
  if (!zeitzoneErlaubtFuer(kind) || !endpunktzeitzonenAktiv(vertrag)) throw new Error(ZEITZONE_GESPERRT)
  if (abfahrt === 'wert' && !ianaZeitzoneLesen(departureTimeZone)) {
    throw new Error('Bitte wähle eine gültige Zeitzone bei Abfahrt.')
  }
  if (ankunft === 'wert' && !ianaZeitzoneLesen(arrivalTimeZone)) {
    throw new Error('Bitte wähle eine gültige Zeitzone bei Ankunft.')
  }
}

export function zeitzonenSchreibwert(wert: unknown): string | null {
  return zeitzonenangabeLesen(wert) === 'wert' ? String(wert) : null
}

/** Without the activated contract the write adapter never receives the new columns. */
export function zeitzonenSchreibspalten(
  departureTimeZone: unknown,
  arrivalTimeZone: unknown,
  vertrag: Endpunktzeitzonenvertrag | undefined,
  original?: { departureTimeZone?: string | null; arrivalTimeZone?: string | null },
): { departure_time_zone?: string | null; arrival_time_zone?: string | null } {
  if (!endpunktzeitzonenAktiv(vertrag)) return {}
  const abfahrt = zeitzonenangabeLesen(departureTimeZone)
  const ankunft = zeitzonenangabeLesen(arrivalTimeZone)
  if (abfahrt === 'fehlend' && ankunft === 'fehlend') return {}
  return {
    departure_time_zone: abfahrt === 'fehlend' ? (original?.departureTimeZone ?? null) : zeitzonenSchreibwert(departureTimeZone),
    arrival_time_zone: ankunft === 'fehlend' ? (original?.arrivalTimeZone ?? null) : zeitzonenSchreibwert(arrivalTimeZone),
  }
}

export function zeitzonenBestandsschutzPruefen(
  vorher: Trip | null,
  nachher: Trip,
  vertrag?: Endpunktzeitzonenvertrag,
): void {
  if (endpunktzeitzonenAktiv(vertrag)) return
  const alt = new Map(zeitzonenBestand(vorher).map(([id, ab, an]) => [id, `${ab ?? ''}|${an ?? ''}`]))
  const neu = new Map(zeitzonenBestand(nachher).map(([id, ab, an]) => [id, `${ab ?? ''}|${an ?? ''}`]))
  for (const [id, wert] of neu) {
    if (alt.get(id) !== wert) throw new Error(ZEITZONE_GESPERRT)
  }
  for (const [id] of alt) {
    if (!neu.has(id)) throw new Error(ZEITZONE_GESPERRT)
  }
}

export function zeitzonenUebernahmePruefen(reise: Trip): void {
  if (zeitzonenBestand(reise).length) throw new Error(ZEITZONE_GESPERRT)
}

export function lokaleReihenfolgeErlaubt(
  startsOn: string | null | undefined,
  startsAt: string | null | undefined,
  endsOn: string | null | undefined,
  endsAt: string | null | undefined,
  departureTimeZone: unknown,
  arrivalTimeZone: unknown,
): boolean {
  if (!startsOn || !endsOn) return true
  const beideZonen = Boolean(ianaZeitzoneLesen(departureTimeZone) && ianaZeitzoneLesen(arrivalTimeZone))
  if (beideZonen && startsAt && endsAt) {
    const dauer = rechnerischeDauer({ startsOn, startsAt, endsOn, endsAt, departureTimeZone, arrivalTimeZone })
    return dauer.art === 'bestimmt' || dauer.grund.includes('Zeitumstellung') || dauer.grund.includes('zweimal')
  }
  return endsOn > startsOn || (endsOn === startsOn && (!startsAt || !endsAt || endsAt > startsAt))
}
