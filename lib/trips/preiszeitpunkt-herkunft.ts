import { optionMitCommercialProvenance } from '@/lib/commercial-provenance/bindung'
import {
  COMMERCIAL_NUTZER_QUELLEN,
  COMMERCIAL_PROVIDER_QUELLEN,
  type CommercialProvenance,
  type CommercialProvenanceDomain,
  type CommercialSourceKind,
} from '@/lib/commercial-provenance/domain'
import type { Trip, TripItem, TripItemKind } from '@/types/trips'

/** Same S5-B hard-truth rule as commercialIstProviderHardTruth. */
function anbieterHardTruth(provenance: CommercialProvenance): boolean {
  return provenance.quelle.providerBelegt
    && provenance.quelle.sourceKind === 'persisted_snapshot'
    && provenance.persistenz === 'snapshot'
}

/** Same trip-item domain map as commercialDomainFuerTripItemKind. */
function domainFuerKind(kind: string): CommercialProvenanceDomain | null {
  if (kind === 'flight') return 'flights'
  if (kind === 'stay') return 'hotels'
  if (kind === 'activity') return 'activities'
  if (kind === 'transfer') return 'mobility'
  if (kind === 'rental_car') return 'rental_cars'
  return null
}

/**
 * Workspace-owned optional price time and origin.
 * `types/trips.ts` stays the installed pin.
 * Reuses S5-A source kinds. No parallel origin enum.
 * User writes may only persist user_intake or manual.
 * Provider origin is never stored on the item and never minted from a user payload.
 */
export const vorbereiteterPreiszeitpunktvertrag = Symbol('Preiszeitpunkt und Herkunft V1')
export type Preiszeitpunktvertrag = typeof vorbereiteterPreiszeitpunktvertrag

export const PREISZEITPUNKT_GESPERRT =
  'Preiszeitpunkt und Herkunft können noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'

export const PREISZEITPUNKT_UNGUELTIG =
  'Bitte prüfe Herkunft und Preisstand. Ein Datum bleibt ein Datum; eine Uhrzeit wird nicht ergänzt.'

export type NutzerPreisHerkunft = (typeof COMMERCIAL_NUTZER_QUELLEN)[number]

export type PlanpunktMitPreisnachweis = TripItem & {
  priceOrigin?: NutzerPreisHerkunft | string | null
  priceAsOf?: string | null
}

export type PreiszeitpunktLesung =
  | { art: 'fehlend' }
  | { art: 'datum'; wert: string }
  | { art: 'zeitpunkt'; wert: string }
  | { art: 'ungueltig' }

export type PreisHerkunftLesung =
  | { art: 'nutzerangabe'; quelle: NutzerPreisHerkunft }
  | { art: 'anbieter_belegt'; retrievedAt: string; sourceKind: CommercialSourceKind }
  | { art: 'unbekannt' }

export type PreisnachweisLesung = {
  herkunft: PreisHerkunftLesung
  zeitpunkt: PreiszeitpunktLesung
}

const DATUM = /^(\d{4})-(\d{2})-(\d{2})$/
const ZEITPUNKT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/
const NUTZER_QUELLEN = new Set<string>(COMMERCIAL_NUTZER_QUELLEN)
const ANBIETER_QUELLEN = new Set<string>(COMMERCIAL_PROVIDER_QUELLEN)

export function preiszeitpunktAktiv(vertrag?: Preiszeitpunktvertrag): boolean {
  return vertrag === vorbereiteterPreiszeitpunktvertrag
}

export function preisnachweisErlaubtFuer(kind: TripItemKind): boolean {
  return kind === 'transfer' || kind === 'rental_car'
}

function kalenderdatumGueltig(jahr: number, monat: number, tag: number): boolean {
  if (monat < 1 || monat > 12 || tag < 1 || tag > 31) return false
  const probe = new Date(Date.UTC(jahr, monat - 1, tag))
  return probe.getUTCFullYear() === jahr && probe.getUTCMonth() === monat - 1 && probe.getUTCDate() === tag
}

/** Date stays a date. A clock is accepted only when the stored value already carries one. */
export function preiszeitpunktLesen(wert: unknown): PreiszeitpunktLesung {
  if (wert === undefined || wert === null || wert === '') return { art: 'fehlend' }
  if (typeof wert !== 'string') return { art: 'ungueltig' }
  if (wert !== wert.trim()) return { art: 'ungueltig' }
  const datum = DATUM.exec(wert)
  if (datum) {
    const jahr = Number(datum[1])
    const monat = Number(datum[2])
    const tag = Number(datum[3])
    return kalenderdatumGueltig(jahr, monat, tag) ? { art: 'datum', wert } : { art: 'ungueltig' }
  }
  const zeit = ZEITPUNKT.exec(wert)
  if (!zeit) return { art: 'ungueltig' }
  const jahr = Number(zeit[1])
  const monat = Number(zeit[2])
  const tag = Number(zeit[3])
  const stunde = Number(zeit[4])
  const minute = Number(zeit[5])
  const sekunde = zeit[6] == null ? 0 : Number(zeit[6])
  if (!kalenderdatumGueltig(jahr, monat, tag) || stunde > 23 || minute > 59 || sekunde > 59) {
    return { art: 'ungueltig' }
  }
  const zone = zeit[7]!
  if (zone !== 'Z') {
    const offsetStunde = Number(zone.slice(1, 3))
    const offsetMinute = Number(zone.slice(4, 6))
    if (offsetStunde > 14 || offsetMinute > 59 || (offsetStunde === 14 && offsetMinute !== 0)) {
      return { art: 'ungueltig' }
    }
  }
  const epoch = Date.parse(wert)
  return Number.isFinite(epoch) ? { art: 'zeitpunkt', wert } : { art: 'ungueltig' }
}

export function nutzerPreisHerkunftLesen(wert: unknown): NutzerPreisHerkunft | null {
  return typeof wert === 'string' && NUTZER_QUELLEN.has(wert) ? wert as NutzerPreisHerkunft : null
}

export function angabeLesen(wert: unknown): 'fehlend' | 'leer' | 'wert' {
  if (wert === undefined) return 'fehlend'
  if (wert === null || wert === '') return 'leer'
  return 'wert'
}

function allePunkte(reise: Trip): PlanpunktMitPreisnachweis[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}

export function punktPreisnachweis(punkt: Partial<PlanpunktMitPreisnachweis> | null | undefined): {
  priceOrigin: string | null
  priceAsOf: string | null
} {
  if (!punkt) return { priceOrigin: null, priceAsOf: null }
  const origin = punkt.priceOrigin == null || punkt.priceOrigin === '' ? null : String(punkt.priceOrigin)
  const zeit = punkt.priceAsOf == null || punkt.priceAsOf === '' ? null : String(punkt.priceAsOf)
  return { priceOrigin: origin, priceAsOf: zeit }
}

export function preisnachweisBestand(reise: Trip | null): readonly (readonly [string, string, string, string, string])[] {
  if (!reise) return []
  return allePunkte(reise)
    .map((punkt) => {
      const nachweis = punktPreisnachweis(punkt)
      return [
        punkt.id,
        nachweis.priceOrigin ?? '',
        nachweis.priceAsOf ?? '',
        punkt.priceAmount == null ? '' : String(punkt.priceAmount),
        punkt.priceCurrency ?? '',
      ] as const
    })
    .filter(([, origin, zeit]) => origin !== '' || zeit !== '')
    .sort(([a], [b]) => a.localeCompare(b))
}

function preisIdentitaet(punkt: Partial<PlanpunktMitPreisnachweis> | null | undefined): string {
  if (!punkt) return '|'
  return `${punkt.priceAmount ?? ''}|${punkt.priceCurrency ?? ''}`
}

function anbieterNachweisGebunden(
  punkt: Partial<PlanpunktMitPreisnachweis>,
  provenance: CommercialProvenance,
): boolean {
  if (!anbieterHardTruth(provenance)) return false
  if (!provenance.zeit.retrievedAt || preiszeitpunktLesen(provenance.zeit.retrievedAt).art !== 'zeitpunkt') return false
  if (punkt.kind == null || punkt.priceAmount == null || !punkt.priceCurrency) return false
  if (provenance.preis.amount == null || provenance.preis.amountStatus !== 'quoted') return false
  if (!provenance.waehrung.quotedCurrency) return false
  if (provenance.preis.amount !== punkt.priceAmount || provenance.waehrung.quotedCurrency !== punkt.priceCurrency) return false
  const domain = domainFuerKind(punkt.kind)
  if (!domain) return false
  return optionMitCommercialProvenance(
    { provider: punkt.provider ?? null, externalRef: punkt.externalRef ?? null },
    provenance,
    domain,
  ).ok
}

/**
 * Provider origin comes only from an authorized commercial provenance snapshot
 * that already carries a retrievedAt. A provider name on the item is not evidence.
 * User origin comes only from a stored user_intake/manual value.
 * Missing or invalid values stay unknown. No backfill from created_at, updated_at,
 * trip dates, booking dates or the browser clock.
 */
export function preisnachweisLesen(
  punkt: Partial<PlanpunktMitPreisnachweis>,
  provenance?: CommercialProvenance | null,
): PreisnachweisLesung {
  const nachweis = punktPreisnachweis(punkt)
  const nutzer = nutzerPreisHerkunftLesen(nachweis.priceOrigin)
  const zeit = preiszeitpunktLesen(nachweis.priceAsOf)

  if (provenance && anbieterNachweisGebunden(punkt, provenance) && provenance.zeit.retrievedAt) {
    if (nutzer) {
      return {
        herkunft: { art: 'unbekannt' },
        zeitpunkt: zeit.art === 'ungueltig' ? { art: 'fehlend' } : zeit,
      }
    }
    return {
      herkunft: {
        art: 'anbieter_belegt',
        retrievedAt: provenance.zeit.retrievedAt,
        sourceKind: provenance.quelle.sourceKind,
      },
      zeitpunkt: preiszeitpunktLesen(provenance.zeit.retrievedAt),
    }
  }

  if (nutzer && (nachweis.priceAsOf == null || zeit.art === 'datum' || zeit.art === 'zeitpunkt' || zeit.art === 'fehlend')) {
    return {
      herkunft: { art: 'nutzerangabe', quelle: nutzer },
      zeitpunkt: zeit.art === 'ungueltig' ? { art: 'fehlend' } : zeit,
    }
  }

  return {
    herkunft: { art: 'unbekannt' },
    zeitpunkt: zeit.art === 'ungueltig' ? { art: 'fehlend' } : zeit,
  }
}

export function datumLesbar(wert: string): string {
  const [jahr, monat, tag] = wert.split('-')
  return `${tag}.${monat}.${jahr}`
}

function zeitpunktLesbar(wert: string): string {
  const gelesen = preiszeitpunktLesen(wert)
  if (gelesen.art === 'datum') return datumLesbar(gelesen.wert)
  if (gelesen.art !== 'zeitpunkt') return 'Preiszeitpunkt unbekannt'
  const datum = new Date(gelesen.wert)
  if (!Number.isFinite(datum.getTime())) return 'Preiszeitpunkt unbekannt'
  return new Intl.DateTimeFormat('de-CH', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Zurich',
  }).format(datum) + ' Uhr (Schweiz)'
}

export function herkunftAnzeige(lesung: PreisHerkunftLesung): string {
  if (lesung.art === 'nutzerangabe') return 'Nutzerangabe'
  if (lesung.art === 'anbieter_belegt') return 'Gespeicherter Anbieterpreis'
  return 'Herkunft unbekannt'
}

export function zeitpunktAnzeige(lesung: PreisnachweisLesung): string {
  if (lesung.herkunft.art === 'anbieter_belegt') {
    return `Abgerufen am ${zeitpunktLesbar(lesung.herkunft.retrievedAt)}`
  }
  if (lesung.zeitpunkt.art === 'datum') return `Preisstand: ${datumLesbar(lesung.zeitpunkt.wert)}`
  if (lesung.zeitpunkt.art === 'zeitpunkt') return `Preisstand: ${zeitpunktLesbar(lesung.zeitpunkt.wert)}`
  return 'Preiszeitpunkt unbekannt'
}

export function preisnachweisSchreibenPruefen(
  kind: TripItemKind,
  priceOrigin: unknown,
  priceAsOf: unknown,
  vertrag?: Preiszeitpunktvertrag,
  preis?: { priceAmount?: number | null; priceCurrency?: string | null },
): void {
  const origin = angabeLesen(priceOrigin)
  const zeit = angabeLesen(priceAsOf)
  if (origin === 'fehlend' && zeit === 'fehlend') return
  if (!preisnachweisErlaubtFuer(kind) || !preiszeitpunktAktiv(vertrag)) {
    throw new Error(PREISZEITPUNKT_GESPERRT)
  }
  if (origin === 'wert') {
    if (ANBIETER_QUELLEN.has(String(priceOrigin)) || !nutzerPreisHerkunftLesen(priceOrigin)) {
      throw new Error(PREISZEITPUNKT_UNGUELTIG)
    }
  }
  if (zeit === 'wert' && preiszeitpunktLesen(priceAsOf).art === 'ungueltig') {
    throw new Error(PREISZEITPUNKT_UNGUELTIG)
  }
  if ((origin === 'wert' || zeit === 'wert') && (preis?.priceAmount == null || !preis.priceCurrency)) {
    throw new Error(PREISZEITPUNKT_UNGUELTIG)
  }
}

export function preisnachweisSchreibwert(
  wert: unknown,
  art: 'origin' | 'zeit',
): string | null {
  if (angabeLesen(wert) !== 'wert') return null
  if (art === 'origin') return nutzerPreisHerkunftLesen(wert)
  const gelesen = preiszeitpunktLesen(wert)
  return gelesen.art === 'datum' || gelesen.art === 'zeitpunkt' ? gelesen.wert : null
}

/** Without the activated contract the write adapter never receives the new columns. */
export function preisnachweisSchreibspalten(
  priceOrigin: unknown,
  priceAsOf: unknown,
  vertrag: Preiszeitpunktvertrag | undefined,
  original?: PlanpunktMitPreisnachweis,
  neu?: { priceAmount?: number | null; priceCurrency?: string | null },
): { price_origin?: string | null; price_as_of?: string | null } {
  if (!preiszeitpunktAktiv(vertrag)) return {}
  const origin = angabeLesen(priceOrigin)
  const zeit = angabeLesen(priceAsOf)
  const ziel = neu ?? original
  if (ziel && (ziel.priceAmount == null || !ziel.priceCurrency)) {
    return { price_origin: null, price_as_of: null }
  }
  const preisGeaendert = Boolean(original && neu && preisIdentitaet(original) !== preisIdentitaet(neu))
  if (preisGeaendert && origin === 'fehlend' && zeit === 'fehlend') {
    return { price_origin: null, price_as_of: null }
  }
  if (origin === 'fehlend' && zeit === 'fehlend') return {}
  return {
    price_origin: origin === 'fehlend'
      ? (preisGeaendert ? null : (original?.priceOrigin ?? null))
      : preisnachweisSchreibwert(priceOrigin, 'origin'),
    price_as_of: zeit === 'fehlend'
      ? (preisGeaendert ? null : (original?.priceAsOf ?? null))
      : preisnachweisSchreibwert(priceAsOf, 'zeit'),
  }
}

export function preisnachweisBestandsschutzPruefen(
  vorher: Trip | null,
  nachher: Trip,
  vertrag?: Preiszeitpunktvertrag,
): void {
  if (preiszeitpunktAktiv(vertrag)) return
  const alt = new Map(preisnachweisBestand(vorher).map(([id, origin, zeit, betrag, waehrung]) => [id, `${origin}|${zeit}|${betrag}|${waehrung}`]))
  const neu = new Map(preisnachweisBestand(nachher).map(([id, origin, zeit, betrag, waehrung]) => [id, `${origin}|${zeit}|${betrag}|${waehrung}`]))
  for (const [id, wert] of neu) {
    if (alt.get(id) !== wert) throw new Error(PREISZEITPUNKT_GESPERRT)
  }
  for (const [id] of alt) {
    if (!neu.has(id)) throw new Error(PREISZEITPUNKT_GESPERRT)
  }
}

export function preisnachweisUebernahmePruefen(reise: Trip): void {
  if (preisnachweisBestand(reise).length) throw new Error(PREISZEITPUNKT_GESPERRT)
}

/** With the prepared contract, a changed price identity may not keep old evidence. */
export function preisnachweisPreisbindungPruefen(
  vorher: Trip | null,
  nachher: Trip,
  vertrag?: Preiszeitpunktvertrag,
): void {
  for (const punkt of allePunkte(nachher)) {
    const nachweis = punktPreisnachweis(punkt)
    if ((nachweis.priceOrigin || nachweis.priceAsOf) && (punkt.priceAmount == null || !punkt.priceCurrency)) {
      throw new Error(PREISZEITPUNKT_UNGUELTIG)
    }
  }
  if (!preiszeitpunktAktiv(vertrag) || !vorher) return
  const alt = new Map(allePunkte(vorher).map((punkt) => [punkt.id, punkt]))
  for (const punkt of allePunkte(nachher)) {
    const original = alt.get(punkt.id)
    if (!original) continue
    const vorherNachweis = punktPreisnachweis(original)
    const nachherNachweis = punktPreisnachweis(punkt)
    if (
      (vorherNachweis.priceOrigin || vorherNachweis.priceAsOf)
      && preisBetragGeaendert(original, punkt)
      && vorherNachweis.priceOrigin === nachherNachweis.priceOrigin
      && vorherNachweis.priceAsOf === nachherNachweis.priceAsOf
    ) {
      throw new Error(PREISZEITPUNKT_GESPERRT)
    }
  }
}

export function preisBetragGeaendert(
  original: TripItem,
  nachher: TripItem,
): boolean {
  return original.priceAmount !== nachher.priceAmount || original.priceCurrency !== nachher.priceCurrency
}
