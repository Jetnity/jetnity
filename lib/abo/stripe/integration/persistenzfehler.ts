// Typisierter Persistenzfehlervertrag. Freitext und Regex klassifizieren nichts.
// UNVERAENDERT nach einem Schreibversuch gilt nur mit einmaligem, vorgangsgebundenem
// Rollback-Nachweis des transaktionsführenden Adapters.

export type SpeicherLage = 'UNVERAENDERT' | 'UNBEKANNT'
export type PersistenzPhase = 'LESEN' | 'VOR_COMMIT' | 'COMMIT_GESENDET' | 'NACH_COMMIT'
export type PersistenzCode = 'WIDERSPRUCH' | 'ZUORDNUNG' | 'EVIDENZ' | 'UNVERAENDERT' | 'UNBEKANNT'

export type PersistenzFehler = {
  name: 'PersistenzFehler'
  code: PersistenzCode
  speicher: SpeicherLage
  wiederaufnahme: boolean
  geschrieben: false | null
  sqlstate: string | null
  phase: PersistenzPhase
}

const CODES = new Set<PersistenzCode>(['WIDERSPRUCH', 'ZUORDNUNG', 'EVIDENZ', 'UNVERAENDERT', 'UNBEKANNT'])
const PHASEN = new Set<PersistenzPhase>(['LESEN', 'VOR_COMMIT', 'COMMIT_GESENDET', 'NACH_COMMIT'])
const SQLSTATE_CODE: Record<string, PersistenzCode> = {
  JT001: 'WIDERSPRUCH',
  JT002: 'ZUORDNUNG',
  JT003: 'EVIDENZ',
}

type NachweisEintrag = {
  vorgang: symbol
  verbraucht: boolean
}

const rollbackNachweise = new WeakMap<object, NachweisEintrag>()
let aktuellerVorgang: symbol | null = null

function einfrieren(fehler: PersistenzFehler): PersistenzFehler {
  return Object.freeze({
    name: 'PersistenzFehler',
    code: fehler.code,
    speicher: fehler.speicher,
    wiederaufnahme: fehler.wiederaufnahme,
    geschrieben: fehler.geschrieben,
    sqlstate: fehler.sqlstate,
    phase: fehler.phase,
  })
}

function unbekannt(phase: PersistenzPhase, sqlstate: string | null = null): PersistenzFehler {
  return einfrieren({
    name: 'PersistenzFehler',
    code: 'UNBEKANNT',
    speicher: 'UNBEKANNT',
    wiederaufnahme: true,
    geschrieben: null,
    sqlstate,
    phase: PHASEN.has(phase) ? phase : 'COMMIT_GESENDET',
  })
}

export function persistenzFehlerErzeugen(eingabe: {
  code: PersistenzCode
  phase: PersistenzPhase
  sqlstate?: string | null
}): PersistenzFehler {
  const speicher: SpeicherLage = eingabe.code === 'UNBEKANNT' ? 'UNBEKANNT' : 'UNVERAENDERT'
  return persistenzFehlerPruefen({
    name: 'PersistenzFehler',
    code: eingabe.code,
    speicher,
    wiederaufnahme: eingabe.code === 'UNBEKANNT',
    geschrieben: eingabe.code === 'UNBEKANNT' ? null : false,
    sqlstate: eingabe.sqlstate ?? null,
    phase: eingabe.phase,
  })
}

export function persistenzFehlerPruefen(wert: unknown): PersistenzFehler {
  if (!wert || typeof wert !== 'object') return unbekannt('COMMIT_GESENDET')
  const fehler = wert as PersistenzFehler
  if (fehler.name !== 'PersistenzFehler') return unbekannt('COMMIT_GESENDET')
  if (!CODES.has(fehler.code) || !PHASEN.has(fehler.phase)) {
    return unbekannt(PHASEN.has(fehler.phase) ? fehler.phase : 'COMMIT_GESENDET', typeof fehler.sqlstate === 'string' ? fehler.sqlstate : null)
  }
  if (fehler.sqlstate !== null && typeof fehler.sqlstate !== 'string') {
    return unbekannt(fehler.phase)
  }
  const erlaubt =
    (fehler.code === 'WIDERSPRUCH' && fehler.speicher === 'UNVERAENDERT' && fehler.wiederaufnahme === false && fehler.geschrieben === false)
    || (fehler.code === 'ZUORDNUNG' && fehler.speicher === 'UNVERAENDERT' && fehler.wiederaufnahme === false && fehler.geschrieben === false)
    || (fehler.code === 'EVIDENZ' && fehler.speicher === 'UNVERAENDERT' && fehler.wiederaufnahme === false && fehler.geschrieben === false)
    || (fehler.code === 'UNVERAENDERT' && fehler.speicher === 'UNVERAENDERT' && fehler.wiederaufnahme === false && fehler.geschrieben === false)
    || (fehler.code === 'UNBEKANNT' && fehler.speicher === 'UNBEKANNT' && fehler.wiederaufnahme === true && fehler.geschrieben === null)
  if (!erlaubt) return unbekannt(fehler.phase, fehler.sqlstate)
  if (fehler.code !== 'UNBEKANNT' && fehler.phase !== 'LESEN' && fehler.phase !== 'VOR_COMMIT') {
    return unbekannt(fehler.phase, fehler.sqlstate)
  }
  return einfrieren({
    name: 'PersistenzFehler',
    code: fehler.code,
    speicher: fehler.speicher,
    wiederaufnahme: fehler.wiederaufnahme,
    geschrieben: fehler.geschrieben,
    sqlstate: fehler.sqlstate,
    phase: fehler.phase,
  })
}

function sqlstateLesen(wert: unknown): string | null {
  if (!wert || typeof wert !== 'object' || !('code' in wert) || typeof (wert as { code: unknown }).code !== 'string') return null
  return (wert as { code: string }).code
}

export function persistenzFehlerAusUnbekannt(wert: unknown, phase: PersistenzPhase): PersistenzFehler {
  if (wert && typeof wert === 'object' && (wert as PersistenzFehler).name === 'PersistenzFehler') {
    return persistenzFehlerPruefen(wert)
  }
  const sqlstate = sqlstateLesen(wert)
  if (phase === 'LESEN') {
    const bekannt = sqlstate ? SQLSTATE_CODE[sqlstate] : undefined
    if (bekannt) return persistenzFehlerErzeugen({ code: bekannt, phase: 'LESEN', sqlstate })
    return persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'LESEN', sqlstate })
  }
  return unbekannt(phase, sqlstate)
}

function nachweisAusstellen(fehler: PersistenzFehler, vorgang: symbol): PersistenzFehler {
  const geprueft = persistenzFehlerPruefen(fehler)
  if (geprueft.speicher !== 'UNVERAENDERT' || (geprueft.phase !== 'LESEN' && geprueft.phase !== 'VOR_COMMIT')) {
    return unbekannt(geprueft.phase, geprueft.sqlstate)
  }
  rollbackNachweise.set(geprueft, { vorgang, verbraucht: false })
  aktuellerVorgang = vorgang
  return geprueft
}

function persistenzFehlerNachRollbackIntern(wert: unknown, vorgang: symbol): PersistenzFehler {
  if (wert && typeof wert === 'object' && (wert as PersistenzFehler).name === 'PersistenzFehler') {
    const geprueft = persistenzFehlerPruefen(wert)
    if (geprueft.code === 'UNBEKANNT') return geprueft
    return nachweisAusstellen(persistenzFehlerErzeugen({
      code: geprueft.code,
      phase: 'VOR_COMMIT',
      sqlstate: geprueft.sqlstate,
    }), vorgang)
  }
  const sqlstate = sqlstateLesen(wert)
  const bekannt = sqlstate ? SQLSTATE_CODE[sqlstate] : undefined
  if (bekannt) {
    return nachweisAusstellen(persistenzFehlerErzeugen({ code: bekannt, phase: 'VOR_COMMIT', sqlstate }), vorgang)
  }
  return nachweisAusstellen(persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT', sqlstate }), vorgang)
}

export function persistenzFehlerNachSchreibport(wert: unknown): PersistenzFehler {
  if (!wert || typeof wert !== 'object' || !Object.isFrozen(wert)) {
    const sqlstate = sqlstateLesen(wert)
    const phase = wert && typeof wert === 'object' && PHASEN.has((wert as PersistenzFehler).phase)
      ? (wert as PersistenzFehler).phase
      : 'COMMIT_GESENDET'
    return unbekannt(phase === 'LESEN' ? 'COMMIT_GESENDET' : phase, sqlstate)
  }
  const eintrag = rollbackNachweise.get(wert)
  if (!eintrag || eintrag.verbraucht || aktuellerVorgang === null || eintrag.vorgang !== aktuellerVorgang) {
    const sqlstate = sqlstateLesen(wert)
    const phase = PHASEN.has((wert as PersistenzFehler).phase)
      ? (wert as PersistenzFehler).phase
      : 'COMMIT_GESENDET'
    return unbekannt(phase === 'LESEN' ? 'COMMIT_GESENDET' : phase, sqlstate)
  }
  const geprueft = persistenzFehlerPruefen(wert)
  if (geprueft.speicher !== 'UNVERAENDERT') return unbekannt(geprueft.phase, geprueft.sqlstate)
  eintrag.verbraucht = true
  aktuellerVorgang = null
  return geprueft
}

export type SitzungLage = {
  belastet: boolean
}

export function sitzungAnlegen(): SitzungLage {
  return { belastet: false }
}

export function sitzungNachFehler(sitzung: SitzungLage, fehler: PersistenzFehler): void {
  if (fehler.speicher === 'UNBEKANNT') sitzung.belastet = true
}

export function sitzungWiederverwendenErlaubt(sitzung: SitzungLage): boolean {
  return sitzung.belastet === false
}

export async function transaktionAusfuehren<T>(eingabe: {
  sitzung: SitzungLage
  beginnen: () => Promise<void>
  arbeiten: () => Promise<T>
  commitSenden: () => Promise<void>
  zurueckrollen: () => Promise<boolean>
}): Promise<{ ok: true; wert: T } | { ok: false; fehler: PersistenzFehler }> {
  if (!sitzungWiederverwendenErlaubt(eingabe.sitzung)) {
    return { ok: false, fehler: unbekannt('COMMIT_GESENDET') }
  }
  const vorgang = Symbol('stripe-schreibvorgang')
  aktuellerVorgang = vorgang
  let phase: PersistenzPhase = 'VOR_COMMIT'
  try {
    await eingabe.beginnen()
    const wert = await eingabe.arbeiten()
    phase = 'COMMIT_GESENDET'
    await eingabe.commitSenden()
    phase = 'NACH_COMMIT'
    return { ok: true, wert }
  } catch (fehler) {
    if (phase === 'VOR_COMMIT') {
      let zurueck = false
      try {
        zurueck = await eingabe.zurueckrollen()
      } catch {
        zurueck = false
      }
      if (zurueck) {
        const typisiert = persistenzFehlerNachRollbackIntern(fehler, vorgang)
        sitzungNachFehler(eingabe.sitzung, typisiert)
        return { ok: false, fehler: typisiert }
      }
    }
    const unbekanntFehler = unbekannt(phase === 'VOR_COMMIT' ? 'COMMIT_GESENDET' : phase, sqlstateLesen(fehler))
    sitzungNachFehler(eingabe.sitzung, unbekanntFehler)
    return { ok: false, fehler: unbekanntFehler }
  }
}
