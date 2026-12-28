// Kanonische Ereignisidentität, getrennt vom Verarbeitungsfingerabdruck.
// Formatversion stripe-ereignis-identitaet-1. Kein Snapshot, kein Roh-Payload.

import { createHash } from 'node:crypto'

const IDENTITAET_FORMAT = 'stripe-ereignis-identitaet-1'
export const IDENTITAET_SOLL_HASH_ABO =
  'd0d7350f6495f4e466e8ccbd1d36821cac4c0c6f32b43eada94357c06fcb0b8d'
export const IDENTITAET_SOLL_HASH_IGNORIERT =
  '9b339580741e01644eb012c84aadc208d26b5628fd4c76d460e5bff2a4fd9566'

const MAX_UNIX = 4_102_444_800
const LAGEN = new Set(['FEHLEND', 'NULL', 'GUELTIG'])

export type IdentitaetLage = 'FEHLEND' | 'NULL' | 'GUELTIG'

export type IdentitaetFeld = {
  lage: IdentitaetLage
  wert: string | boolean | null
}

export type EreignisIdentitaet = {
  format: 'stripe-ereignis-identitaet-1'
  ereignisId: string
  ereignisTyp: string
  objektArt: IdentitaetFeld
  kunde: IdentitaetFeld
  abo: IdentitaetFeld
  ereignisErstellt: string
  statusRoh: IdentitaetFeld
  periodeAb: IdentitaetFeld
  periodeBis: IdentitaetFeld
  cancelAtPeriodEnd: IdentitaetFeld
  pauseCollection: IdentitaetFeld
  pauseVerhalten: IdentitaetFeld
  pauseWiederaufnahme: IdentitaetFeld
}

export type IdentitaetErgebnis =
  | { ok: true; identitaet: EreignisIdentitaet; hash: string; kanonisch: string }
  | { ok: false; grund: 'EREIGNIS' | 'EVIDENZ' }

function utf8Laenge(wert: string): number {
  return Buffer.byteLength(wert, 'utf8')
}

function textWert(feld: IdentitaetFeld): string {
  if (feld.lage !== 'GUELTIG' || typeof feld.wert !== 'string') return ''
  return `${utf8Laenge(feld.wert)}:${feld.wert}`
}

function boolWert(feld: IdentitaetFeld): string {
  if (feld.lage !== 'GUELTIG' || typeof feld.wert !== 'boolean') return ''
  return feld.wert ? 'true' : 'false'
}

function zeitWert(feld: IdentitaetFeld): string {
  if (feld.lage !== 'GUELTIG' || typeof feld.wert !== 'string') return ''
  return feld.wert
}

function zeile(name: string, lage: string, typ: string, wert: string): string {
  return `${name}|${lage}|${typ}|${wert}`
}

function identitaetKanonisch(identitaet: EreignisIdentitaet): string {
  return [
    `format=${IDENTITAET_FORMAT}`,
    zeile('ereignis_id', 'GUELTIG', 'text', `${utf8Laenge(identitaet.ereignisId)}:${identitaet.ereignisId}`),
    zeile('ereignis_typ', 'GUELTIG', 'text', `${utf8Laenge(identitaet.ereignisTyp)}:${identitaet.ereignisTyp}`),
    zeile('objekt_art', identitaet.objektArt.lage, 'text', textWert(identitaet.objektArt)),
    zeile('kunde', identitaet.kunde.lage, 'text', textWert(identitaet.kunde)),
    zeile('abo', identitaet.abo.lage, 'text', textWert(identitaet.abo)),
    zeile('ereignis_erstellt', 'GUELTIG', 'timestamptz', identitaet.ereignisErstellt),
    zeile('status_roh', identitaet.statusRoh.lage, 'text', textWert(identitaet.statusRoh)),
    zeile('periode_ab', identitaet.periodeAb.lage, 'timestamptz', zeitWert(identitaet.periodeAb)),
    zeile('periode_bis', identitaet.periodeBis.lage, 'timestamptz', zeitWert(identitaet.periodeBis)),
    zeile('cancel_at_period_end', identitaet.cancelAtPeriodEnd.lage, 'boolean', boolWert(identitaet.cancelAtPeriodEnd)),
    zeile('pause_collection', identitaet.pauseCollection.lage, 'objekt', ''),
    zeile('pause_verhalten', identitaet.pauseVerhalten.lage, 'text', textWert(identitaet.pauseVerhalten)),
    zeile('pause_wiederaufnahme', identitaet.pauseWiederaufnahme.lage, 'timestamptz', zeitWert(identitaet.pauseWiederaufnahme)),
  ].join('\n')
}

export function identitaetHashBilden(identitaet: EreignisIdentitaet): string {
  return createHash('sha256').update(identitaetKanonisch(identitaet), 'utf8').digest('hex')
}

function zeitKanonischAusUnix(sekunden: number): string | null {
  if (!Number.isInteger(sekunden) || sekunden <= 0 || sekunden > MAX_UNIX) return null
  const ms = sekunden * 1000
  if (!Number.isSafeInteger(ms)) return null
  const datum = new Date(ms)
  if (!Number.isFinite(datum.getTime()) || datum.getTime() !== ms) return null
  const iso = datum.toISOString()
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(iso)) return null
  return `${iso.slice(0, 23)}000Z`
}

function fehlend(): IdentitaetFeld {
  return { lage: 'FEHLEND', wert: null }
}

function jsonNull(): IdentitaetFeld {
  return { lage: 'NULL', wert: null }
}

function textGueltig(wert: string): IdentitaetFeld {
  return { lage: 'GUELTIG', wert }
}

function zeitGueltig(wert: string): IdentitaetFeld {
  return { lage: 'GUELTIG', wert }
}

function boolGueltig(wert: boolean): IdentitaetFeld {
  return { lage: 'GUELTIG', wert }
}

function textLage(objekt: Record<string, unknown>, schluessel: string): IdentitaetFeld | null {
  if (!Object.prototype.hasOwnProperty.call(objekt, schluessel)) return fehlend()
  const wert = objekt[schluessel]
  if (wert === null) return jsonNull()
  if (typeof wert !== 'string' || wert.length < 1 || wert.length > 200) return null
  return textGueltig(wert)
}

function unixLage(objekt: Record<string, unknown>, schluessel: string): IdentitaetFeld | null {
  if (!Object.prototype.hasOwnProperty.call(objekt, schluessel)) return fehlend()
  const wert = objekt[schluessel]
  if (wert === null) return jsonNull()
  if (typeof wert !== 'number') return null
  const kanon = zeitKanonischAusUnix(wert)
  if (!kanon) return null
  return zeitGueltig(kanon)
}

function boolLage(objekt: Record<string, unknown>, schluessel: string): IdentitaetFeld | null {
  if (!Object.prototype.hasOwnProperty.call(objekt, schluessel)) return fehlend()
  const wert = objekt[schluessel]
  if (wert === null) return jsonNull()
  if (typeof wert !== 'boolean') return null
  return boolGueltig(wert)
}

class JsonFehler extends Error {}

function jsonOhneDoppelteSchluessel(roh: string): unknown {
  let i = 0
  const text = roh

  const ueberspringen = () => {
    while (i < text.length && (text[i] === ' ' || text[i] === '\n' || text[i] === '\r' || text[i] === '\t')) i += 1
  }

  const parseWert = (): unknown => {
    ueberspringen()
    const c = text[i]
    if (c === '{') return parseObjekt()
    if (c === '[') return parseListe()
    if (c === '"') return parseZeichenkette()
    if (c === 't') {
      if (text.slice(i, i + 4) !== 'true') throw new JsonFehler()
      i += 4
      return true
    }
    if (c === 'f') {
      if (text.slice(i, i + 5) !== 'false') throw new JsonFehler()
      i += 5
      return false
    }
    if (c === 'n') {
      if (text.slice(i, i + 4) !== 'null') throw new JsonFehler()
      i += 4
      return null
    }
    if (c === '-' || (c >= '0' && c <= '9')) return parseZahl()
    throw new JsonFehler()
  }

  const parseZeichenkette = (): string => {
    if (text[i] !== '"') throw new JsonFehler()
    i += 1
    let aus = ''
    while (i < text.length) {
      const c = text[i]
      if (c === '"') {
        i += 1
        return aus
      }
      if (c === '\\') {
        i += 1
        const e = text[i]
        if (e === '"' || e === '\\' || e === '/') aus += e
        else if (e === 'b') aus += '\b'
        else if (e === 'f') aus += '\f'
        else if (e === 'n') aus += '\n'
        else if (e === 'r') aus += '\r'
        else if (e === 't') aus += '\t'
        else if (e === 'u') {
          const hex = text.slice(i + 1, i + 5)
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new JsonFehler()
          aus += String.fromCharCode(Number.parseInt(hex, 16))
          i += 4
        } else throw new JsonFehler()
        i += 1
        continue
      }
      if (c.charCodeAt(0) < 0x20) throw new JsonFehler()
      aus += c
      i += 1
    }
    throw new JsonFehler()
  }

  const parseZahl = (): number => {
    const start = i
    if (text[i] === '-') i += 1
    if (text[i] === '0') i += 1
    else if (text[i] >= '1' && text[i] <= '9') {
      while (text[i] >= '0' && text[i] <= '9') i += 1
    } else throw new JsonFehler()
    if (text[i] === '.') {
      i += 1
      if (!(text[i] >= '0' && text[i] <= '9')) throw new JsonFehler()
      while (text[i] >= '0' && text[i] <= '9') i += 1
    }
    if (text[i] === 'e' || text[i] === 'E') {
      i += 1
      if (text[i] === '+' || text[i] === '-') i += 1
      if (!(text[i] >= '0' && text[i] <= '9')) throw new JsonFehler()
      while (text[i] >= '0' && text[i] <= '9') i += 1
    }
    const zahl = Number(text.slice(start, i))
    if (!Number.isFinite(zahl)) throw new JsonFehler()
    return zahl
  }

  const parseListe = (): unknown[] => {
    i += 1
    const liste: unknown[] = []
    ueberspringen()
    if (text[i] === ']') {
      i += 1
      return liste
    }
    while (i < text.length) {
      liste.push(parseWert())
      ueberspringen()
      if (text[i] === ',') {
        i += 1
        continue
      }
      if (text[i] === ']') {
        i += 1
        return liste
      }
      throw new JsonFehler()
    }
    throw new JsonFehler()
  }

  const parseObjekt = (): Record<string, unknown> => {
    i += 1
    const objekt: Record<string, unknown> = {}
    const gesehen = new Set<string>()
    ueberspringen()
    if (text[i] === '}') {
      i += 1
      return objekt
    }
    while (i < text.length) {
      ueberspringen()
      const schluessel = parseZeichenkette()
      if (gesehen.has(schluessel)) throw new JsonFehler()
      gesehen.add(schluessel)
      ueberspringen()
      if (text[i] !== ':') throw new JsonFehler()
      i += 1
      objekt[schluessel] = parseWert()
      ueberspringen()
      if (text[i] === ',') {
        i += 1
        continue
      }
      if (text[i] === '}') {
        i += 1
        return objekt
      }
      throw new JsonFehler()
    }
    throw new JsonFehler()
  }

  const wert = parseWert()
  ueberspringen()
  if (i !== text.length) throw new JsonFehler()
  return wert
}

function alsObjekt(wert: unknown): Record<string, unknown> | null {
  if (!wert || typeof wert !== 'object' || Array.isArray(wert)) return null
  return wert as Record<string, unknown>
}

export function ereignisIdentitaetLesen(rohkoerper: string): IdentitaetErgebnis {
  let gelesen: unknown
  try {
    gelesen = jsonOhneDoppelteSchluessel(rohkoerper)
  } catch {
    return { ok: false, grund: 'EREIGNIS' }
  }
  const ereignis = alsObjekt(gelesen)
  if (!ereignis) return { ok: false, grund: 'EREIGNIS' }
  if (typeof ereignis.id !== 'string' || !ereignis.id.startsWith('evt_') || ereignis.id.length < 5 || ereignis.id.length > 200) {
    return { ok: false, grund: 'EREIGNIS' }
  }
  if (typeof ereignis.type !== 'string' || ereignis.type.length < 1 || ereignis.type.length > 200) {
    return { ok: false, grund: 'EREIGNIS' }
  }
  if (typeof ereignis.created !== 'number') return { ok: false, grund: 'EREIGNIS' }
  const erstellt = zeitKanonischAusUnix(ereignis.created)
  if (!erstellt) return { ok: false, grund: 'EREIGNIS' }
  const data = alsObjekt(ereignis.data)
  const objekt = data ? alsObjekt(data.object) : null
  if (!objekt) return { ok: false, grund: 'EREIGNIS' }

  const objektArt = textLage(objekt, 'object')
  const kunde = textLage(objekt, 'customer')
  if (!objektArt || !kunde) return { ok: false, grund: 'EVIDENZ' }

  let abo: IdentitaetFeld | null
  if (objektArt.lage === 'GUELTIG' && objektArt.wert === 'subscription') {
    abo = textLage(objekt, 'id')
  } else {
    abo = textLage(objekt, 'subscription')
  }
  if (!abo) return { ok: false, grund: 'EVIDENZ' }

  const statusRoh = textLage(objekt, 'status')
  if (!statusRoh) return { ok: false, grund: 'EVIDENZ' }

  const hatAktuell = Object.prototype.hasOwnProperty.call(objekt, 'current_period_start')
    || Object.prototype.hasOwnProperty.call(objekt, 'current_period_end')
  const hatRechnung = Object.prototype.hasOwnProperty.call(objekt, 'period_start')
    || Object.prototype.hasOwnProperty.call(objekt, 'period_end')
  if (hatAktuell && hatRechnung) return { ok: false, grund: 'EVIDENZ' }

  const periodeAb = hatAktuell
    ? unixLage(objekt, 'current_period_start')
    : hatRechnung
      ? unixLage(objekt, 'period_start')
      : fehlend()
  const periodeBis = hatAktuell
    ? unixLage(objekt, 'current_period_end')
    : hatRechnung
      ? unixLage(objekt, 'period_end')
      : fehlend()
  if (!periodeAb || !periodeBis) return { ok: false, grund: 'EVIDENZ' }

  const cancelAtPeriodEnd = boolLage(objekt, 'cancel_at_period_end')
  if (!cancelAtPeriodEnd) return { ok: false, grund: 'EVIDENZ' }

  let pauseCollection = fehlend()
  let pauseVerhalten = fehlend()
  let pauseWiederaufnahme = fehlend()
  if (Object.prototype.hasOwnProperty.call(objekt, 'pause_collection')) {
    const pause = objekt.pause_collection
    if (pause === null) {
      pauseCollection = jsonNull()
      pauseVerhalten = jsonNull()
      pauseWiederaufnahme = jsonNull()
    } else {
      const pauseObjekt = alsObjekt(pause)
      if (!pauseObjekt) return { ok: false, grund: 'EVIDENZ' }
      pauseCollection = { lage: 'GUELTIG', wert: null }
      const verhalten = textLage(pauseObjekt, 'behavior')
      const wieder = unixLage(pauseObjekt, 'resumes_at')
      if (!verhalten || !wieder) return { ok: false, grund: 'EVIDENZ' }
      pauseVerhalten = verhalten
      pauseWiederaufnahme = wieder
    }
  }

  const identitaet: EreignisIdentitaet = {
    format: IDENTITAET_FORMAT,
    ereignisId: ereignis.id,
    ereignisTyp: ereignis.type,
    objektArt,
    kunde,
    abo,
    ereignisErstellt: erstellt,
    statusRoh,
    periodeAb,
    periodeBis,
    cancelAtPeriodEnd,
    pauseCollection,
    pauseVerhalten,
    pauseWiederaufnahme,
  }
  if (![
    identitaet.objektArt.lage,
    identitaet.kunde.lage,
    identitaet.abo.lage,
    identitaet.statusRoh.lage,
    identitaet.periodeAb.lage,
    identitaet.periodeBis.lage,
    identitaet.cancelAtPeriodEnd.lage,
    identitaet.pauseCollection.lage,
    identitaet.pauseVerhalten.lage,
    identitaet.pauseWiederaufnahme.lage,
  ].every((lage) => LAGEN.has(lage))) {
    return { ok: false, grund: 'EVIDENZ' }
  }
  const kanonisch = identitaetKanonisch(identitaet)
  return { ok: true, identitaet, hash: identitaetHashBilden(identitaet), kanonisch }
}

export function identitaetGleich(a: EreignisIdentitaet, b: EreignisIdentitaet): boolean {
  return identitaetKanonisch(a) === identitaetKanonisch(b)
}

export type IdentitaetSqlWerte = {
  objektArt: string | null
  objektArtLage: IdentitaetLage
  kunde: string | null
  kundeLage: IdentitaetLage
  abo: string | null
  aboLage: IdentitaetLage
  ereignisErstellt: string
  statusRoh: string | null
  statusRohLage: IdentitaetLage
  periodeAb: string | null
  periodeAbLage: IdentitaetLage
  periodeBis: string | null
  periodeBisLage: IdentitaetLage
  cancelAtPeriodEnd: boolean | null
  cancelAtPeriodEndLage: IdentitaetLage
  pauseCollectionLage: IdentitaetLage
  pauseVerhalten: string | null
  pauseVerhaltenLage: IdentitaetLage
  pauseWiederaufnahme: string | null
  pauseWiederaufnahmeLage: IdentitaetLage
}

function textOderNull(feld: IdentitaetFeld): string | null {
  return feld.lage === 'GUELTIG' && typeof feld.wert === 'string' ? feld.wert : null
}

function zeitOderNull(feld: IdentitaetFeld): string | null {
  return feld.lage === 'GUELTIG' && typeof feld.wert === 'string' ? feld.wert : null
}

function boolOderNull(feld: IdentitaetFeld): boolean | null {
  return feld.lage === 'GUELTIG' && typeof feld.wert === 'boolean' ? feld.wert : null
}

export function identitaetSqlWerte(identitaet: EreignisIdentitaet): IdentitaetSqlWerte {
  return {
    objektArt: textOderNull(identitaet.objektArt),
    objektArtLage: identitaet.objektArt.lage,
    kunde: textOderNull(identitaet.kunde),
    kundeLage: identitaet.kunde.lage,
    abo: textOderNull(identitaet.abo),
    aboLage: identitaet.abo.lage,
    ereignisErstellt: identitaet.ereignisErstellt,
    statusRoh: textOderNull(identitaet.statusRoh),
    statusRohLage: identitaet.statusRoh.lage,
    periodeAb: zeitOderNull(identitaet.periodeAb),
    periodeAbLage: identitaet.periodeAb.lage,
    periodeBis: zeitOderNull(identitaet.periodeBis),
    periodeBisLage: identitaet.periodeBis.lage,
    cancelAtPeriodEnd: boolOderNull(identitaet.cancelAtPeriodEnd),
    cancelAtPeriodEndLage: identitaet.cancelAtPeriodEnd.lage,
    pauseCollectionLage: identitaet.pauseCollection.lage,
    pauseVerhalten: textOderNull(identitaet.pauseVerhalten),
    pauseVerhaltenLage: identitaet.pauseVerhalten.lage,
    pauseWiederaufnahme: zeitOderNull(identitaet.pauseWiederaufnahme),
    pauseWiederaufnahmeLage: identitaet.pauseWiederaufnahme.lage,
  }
}
