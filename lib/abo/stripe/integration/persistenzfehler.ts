// Typisierter Persistenzfehlervertrag. Freitext und Regex klassifizieren nichts.
// UNVERAENDERT nach einem Schreibversuch gilt nur mit einmaligem, vorgangsgebundenem
// Rollback-Nachweis des transaktionsführenden Adapters.
// Dieses Modul erzeugt keine Rollback-Nachweise und bestätigt keine Transaktionsphasen.
// Vertrauensbereich: Die lokale Integrationsschnittstelle bewertet Schreibfehler
// nur über den zusammengehörigen Schreibadapter. Ohne diese Adapterverantwortung
// bleibt persistenzFehlerNachSchreibport geschlossen bei UNBEKANNT.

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

export type SchreibvorgangKontext = {
  readonly kennung: symbol
}

const CODES = new Set<PersistenzCode>(['WIDERSPRUCH', 'ZUORDNUNG', 'EVIDENZ', 'UNVERAENDERT', 'UNBEKANNT'])
const PHASEN = new Set<PersistenzPhase>(['LESEN', 'VOR_COMMIT', 'COMMIT_GESENDET', 'NACH_COMMIT'])
const SQLSTATE_CODE: Record<string, PersistenzCode> = {
  JT001: 'WIDERSPRUCH',
  JT002: 'ZUORDNUNG',
  JT003: 'EVIDENZ',
}

export function schreibvorgangKontextAnlegen(): SchreibvorgangKontext {
  return Object.freeze({ kennung: Symbol('stripe-schreibvorgang') })
}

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

// Ohne Nachweisautorität dieses Moduls bleibt jeder Schreibport-Fehler geschlossen.
export function persistenzFehlerNachSchreibport(
  wert: unknown,
  kontext?: SchreibvorgangKontext | null,
): PersistenzFehler {
  void kontext
  const sqlstate = sqlstateLesen(wert)
  const phase = wert && typeof wert === 'object' && PHASEN.has((wert as PersistenzFehler).phase)
    ? (wert as PersistenzFehler).phase
    : 'COMMIT_GESENDET'
  return unbekannt(phase === 'LESEN' ? 'COMMIT_GESENDET' : phase, sqlstate)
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
