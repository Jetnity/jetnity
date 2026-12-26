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

type KontextLage = 'OFFEN' | 'LAUFEND' | 'ROLLBACK_BEREIT' | 'NACHWEIS' | 'GESCHLOSSEN'

type NachweisEintrag = {
  kontext: SchreibvorgangKontext
  verbraucht: boolean
}

const kontextLagen = new WeakMap<SchreibvorgangKontext, KontextLage>()
const rollbackNachweise = new WeakMap<object, NachweisEintrag>()

export function schreibvorgangKontextAnlegen(): SchreibvorgangKontext {
  const kontext = Object.freeze({ kennung: Symbol('stripe-schreibvorgang') })
  kontextLagen.set(kontext, 'OFFEN')
  return kontext
}

function kontextLage(kontext: SchreibvorgangKontext | null | undefined): KontextLage | null {
  if (!kontext || typeof kontext !== 'object') return null
  return kontextLagen.get(kontext) ?? null
}

function kontextSchliessen(kontext: SchreibvorgangKontext): void {
  if (kontextLagen.has(kontext)) kontextLagen.set(kontext, 'GESCHLOSSEN')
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

function schreibvorgangBeginnen(kontext: SchreibvorgangKontext): boolean {
  if (kontextLage(kontext) !== 'OFFEN') return false
  kontextLagen.set(kontext, 'LAUFEND')
  return true
}

function schreibvorgangNachCommitSchliessen(kontext: SchreibvorgangKontext): void {
  kontextSchliessen(kontext)
}

function schreibvorgangRollbackBereitstellen(kontext: SchreibvorgangKontext): boolean {
  if (kontextLage(kontext) !== 'LAUFEND') return false
  kontextLagen.set(kontext, 'ROLLBACK_BEREIT')
  return true
}

function schreibvorgangUnbekanntSchliessen(
  kontext: SchreibvorgangKontext,
  sitzung: SitzungLage,
  phase: PersistenzPhase,
  fehler: unknown,
): PersistenzFehler {
  const unbekanntFehler = unbekannt(phase === 'VOR_COMMIT' ? 'COMMIT_GESENDET' : phase, sqlstateLesen(fehler))
  kontextSchliessen(kontext)
  sitzungNachFehler(sitzung, unbekanntFehler)
  return unbekanntFehler
}

function nachweisAusstellen(fehler: PersistenzFehler, kontext: SchreibvorgangKontext): PersistenzFehler {
  if (kontextLage(kontext) !== 'ROLLBACK_BEREIT') {
    return unbekannt(fehler.phase, fehler.sqlstate)
  }
  const geprueft = persistenzFehlerPruefen(fehler)
  if (geprueft.speicher !== 'UNVERAENDERT' || (geprueft.phase !== 'LESEN' && geprueft.phase !== 'VOR_COMMIT')) {
    kontextSchliessen(kontext)
    return unbekannt(geprueft.phase, geprueft.sqlstate)
  }
  rollbackNachweise.set(geprueft, { kontext, verbraucht: false })
  kontextLagen.set(kontext, 'NACHWEIS')
  return geprueft
}

function persistenzFehlerNachBestaetigtemRollback(wert: unknown, kontext: SchreibvorgangKontext): PersistenzFehler {
  if (wert && typeof wert === 'object' && (wert as PersistenzFehler).name === 'PersistenzFehler') {
    const geprueft = persistenzFehlerPruefen(wert)
    if (geprueft.code === 'UNBEKANNT') {
      kontextSchliessen(kontext)
      return geprueft
    }
    return nachweisAusstellen(persistenzFehlerErzeugen({
      code: geprueft.code,
      phase: 'VOR_COMMIT',
      sqlstate: geprueft.sqlstate,
    }), kontext)
  }
  const sqlstate = sqlstateLesen(wert)
  const bekannt = sqlstate ? SQLSTATE_CODE[sqlstate] : undefined
  if (bekannt) {
    return nachweisAusstellen(persistenzFehlerErzeugen({ code: bekannt, phase: 'VOR_COMMIT', sqlstate }), kontext)
  }
  return nachweisAusstellen(persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT', sqlstate }), kontext)
}

export function persistenzFehlerNachSchreibport(
  wert: unknown,
  kontext?: SchreibvorgangKontext | null,
): PersistenzFehler {
  if (!wert || typeof wert !== 'object' || !Object.isFrozen(wert)) {
    const sqlstate = sqlstateLesen(wert)
    const phase = wert && typeof wert === 'object' && PHASEN.has((wert as PersistenzFehler).phase)
      ? (wert as PersistenzFehler).phase
      : 'COMMIT_GESENDET'
    return unbekannt(phase === 'LESEN' ? 'COMMIT_GESENDET' : phase, sqlstate)
  }
  const eintrag = rollbackNachweise.get(wert)
  const lage = kontextLage(kontext)
  if (
    !eintrag
    || eintrag.verbraucht
    || !kontext
    || eintrag.kontext !== kontext
    || lage !== 'NACHWEIS'
  ) {
    const sqlstate = sqlstateLesen(wert)
    const phase = PHASEN.has((wert as PersistenzFehler).phase)
      ? (wert as PersistenzFehler).phase
      : 'COMMIT_GESENDET'
    return unbekannt(phase === 'LESEN' ? 'COMMIT_GESENDET' : phase, sqlstate)
  }
  const geprueft = persistenzFehlerPruefen(wert)
  if (geprueft.speicher !== 'UNVERAENDERT') return unbekannt(geprueft.phase, geprueft.sqlstate)
  eintrag.verbraucht = true
  kontextSchliessen(kontext)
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

function persistenzFehlerNachAdapterRollback(
  wert: unknown,
  kontext: SchreibvorgangKontext,
): PersistenzFehler {
  if (kontextLage(kontext) !== 'ROLLBACK_BEREIT') {
    kontextSchliessen(kontext)
    return unbekannt('COMMIT_GESENDET', sqlstateLesen(wert))
  }
  return persistenzFehlerNachBestaetigtemRollback(wert, kontext)
}

type AdapterArt = 'speicher' | 'nativ'

export type SchreibadapterLauf = {
  beginnen: (kontext: SchreibvorgangKontext) => boolean
  nachCommitSchliessen: (kontext: SchreibvorgangKontext) => void
  rollbackBereitstellen: (kontext: SchreibvorgangKontext) => boolean
  unbekanntSchliessen: (
    kontext: SchreibvorgangKontext,
    sitzung: SitzungLage,
    phase: PersistenzPhase,
    fehler: unknown,
  ) => PersistenzFehler
  nachRollback: (wert: unknown, kontext: SchreibvorgangKontext) => PersistenzFehler
}

const gebundeneAdapterLaeufe = new Map<AdapterArt, SchreibadapterLauf>()

function adapterAufrufErlaubt(): boolean {
  const stack = new Error().stack ?? ''
  return /[/\\]lib[/\\]abo[/\\]stripe[/\\]integration[/\\](?:speicher\.ts|native\.test\.ts)(?:$|[?:])/m.test(stack)
}

function adapterLaufBauen(): SchreibadapterLauf {
  return Object.freeze({
    beginnen(kontext: SchreibvorgangKontext): boolean {
      if (!adapterAufrufErlaubt()) return false
      return schreibvorgangBeginnen(kontext)
    },
    nachCommitSchliessen(kontext: SchreibvorgangKontext): void {
      if (!adapterAufrufErlaubt()) {
        kontextSchliessen(kontext)
        return
      }
      schreibvorgangNachCommitSchliessen(kontext)
    },
    rollbackBereitstellen(kontext: SchreibvorgangKontext): boolean {
      if (!adapterAufrufErlaubt()) return false
      return schreibvorgangRollbackBereitstellen(kontext)
    },
    unbekanntSchliessen(
      kontext: SchreibvorgangKontext,
      sitzung: SitzungLage,
      phase: PersistenzPhase,
      fehler: unknown,
    ): PersistenzFehler {
      if (!adapterAufrufErlaubt()) {
        kontextSchliessen(kontext)
        return unbekannt(phase === 'VOR_COMMIT' ? 'COMMIT_GESENDET' : phase, sqlstateLesen(fehler))
      }
      return schreibvorgangUnbekanntSchliessen(kontext, sitzung, phase, fehler)
    },
    nachRollback(wert: unknown, kontext: SchreibvorgangKontext): PersistenzFehler {
      if (!adapterAufrufErlaubt()) {
        kontextSchliessen(kontext)
        return unbekannt('COMMIT_GESENDET', sqlstateLesen(wert))
      }
      return persistenzFehlerNachAdapterRollback(wert, kontext)
    },
  })
}

// Nur speicher.ts und native.test.ts dürfen den Lauf binden. Ein fremder Aufrufer erhält keinen Lauf.
export function adapterLaufBinden(art: AdapterArt): SchreibadapterLauf {
  if (art !== 'speicher' && art !== 'nativ') {
    throw new Error('adapter_lauf_nicht_autorisiert')
  }
  if (!adapterAufrufErlaubt()) {
    throw new Error('adapter_lauf_nicht_autorisiert')
  }
  const vorhanden = gebundeneAdapterLaeufe.get(art)
  if (vorhanden) return vorhanden
  const lauf = adapterLaufBauen()
  gebundeneAdapterLaeufe.set(art, lauf)
  return lauf
}
