// Typisierter Persistenzfehlervertrag. Freitext und Regex klassifizieren nichts.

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

const SQLSTATE_CODE: Record<string, PersistenzCode> = {
  JT001: 'WIDERSPRUCH',
  JT002: 'ZUORDNUNG',
  JT003: 'EVIDENZ',
}

export function persistenzFehlerErzeugen(eingabe: {
  code: PersistenzCode
  phase: PersistenzPhase
  sqlstate?: string | null
}): PersistenzFehler {
  const speicher: SpeicherLage = eingabe.code === 'UNBEKANNT' ? 'UNBEKANNT' : 'UNVERAENDERT'
  const fehler: PersistenzFehler = {
    name: 'PersistenzFehler',
    code: eingabe.code,
    speicher,
    wiederaufnahme: eingabe.code === 'UNBEKANNT',
    geschrieben: eingabe.code === 'UNBEKANNT' ? null : false,
    sqlstate: eingabe.sqlstate ?? null,
    phase: eingabe.phase,
  }
  return persistenzFehlerPruefen(fehler)
}

export function persistenzFehlerPruefen(fehler: PersistenzFehler): PersistenzFehler {
  const erlaubt =
    (fehler.code === 'WIDERSPRUCH' && fehler.speicher === 'UNVERAENDERT' && fehler.wiederaufnahme === false && fehler.geschrieben === false)
    || (fehler.code === 'ZUORDNUNG' && fehler.speicher === 'UNVERAENDERT' && fehler.wiederaufnahme === false && fehler.geschrieben === false)
    || (fehler.code === 'EVIDENZ' && fehler.speicher === 'UNVERAENDERT' && fehler.wiederaufnahme === false && fehler.geschrieben === false)
    || (fehler.code === 'UNVERAENDERT' && fehler.speicher === 'UNVERAENDERT' && fehler.wiederaufnahme === false && fehler.geschrieben === false)
    || (fehler.code === 'UNBEKANNT' && fehler.speicher === 'UNBEKANNT' && fehler.wiederaufnahme === true && fehler.geschrieben === null)
  if (!erlaubt) {
    return {
      name: 'PersistenzFehler',
      code: 'UNBEKANNT',
      speicher: 'UNBEKANNT',
      wiederaufnahme: true,
      geschrieben: null,
      sqlstate: fehler.sqlstate,
      phase: fehler.phase === 'LESEN' ? 'COMMIT_GESENDET' : fehler.phase,
    }
  }
  if (fehler.code !== 'UNBEKANNT' && fehler.phase !== 'LESEN' && fehler.phase !== 'VOR_COMMIT') {
    return persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: fehler.phase, sqlstate: fehler.sqlstate })
  }
  return fehler
}

function istPersistenzFehler(wert: unknown): wert is PersistenzFehler {
  if (!wert || typeof wert !== 'object') return false
  const kandidat = wert as PersistenzFehler
  return kandidat.name === 'PersistenzFehler'
    && typeof kandidat.code === 'string'
    && typeof kandidat.speicher === 'string'
    && typeof kandidat.wiederaufnahme === 'boolean'
    && (kandidat.geschrieben === false || kandidat.geschrieben === null)
    && typeof kandidat.phase === 'string'
}

export function persistenzFehlerAusUnbekannt(wert: unknown, phase: PersistenzPhase): PersistenzFehler {
  if (istPersistenzFehler(wert)) return persistenzFehlerPruefen(wert)
  if (wert && typeof wert === 'object' && 'code' in wert && typeof (wert as { code: unknown }).code === 'string') {
    const sqlstate = (wert as { code: string }).code
    const bekannt = SQLSTATE_CODE[sqlstate]
    if (bekannt && (phase === 'LESEN' || phase === 'VOR_COMMIT')) {
      return persistenzFehlerErzeugen({ code: bekannt, phase, sqlstate })
    }
    if (phase === 'LESEN' || phase === 'VOR_COMMIT') {
      return persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase, sqlstate })
    }
  }
  if (phase === 'LESEN') {
    return persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'LESEN' })
  }
  return persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase, sqlstate: null })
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
    return { ok: false, fehler: persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' }) }
  }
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
        const typisiert = persistenzFehlerAusUnbekannt(fehler, 'VOR_COMMIT')
        sitzungNachFehler(eingabe.sitzung, typisiert)
        return { ok: false, fehler: typisiert }
      }
    }
    const unbekannt = persistenzFehlerErzeugen({
      code: 'UNBEKANNT',
      phase: phase === 'VOR_COMMIT' ? 'COMMIT_GESENDET' : phase,
    })
    sitzungNachFehler(eingabe.sitzung, unbekannt)
    return { ok: false, fehler: unbekannt }
  }
}
