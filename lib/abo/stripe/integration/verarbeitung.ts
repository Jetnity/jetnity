// Isolierte Verbindung des Slice-1-Eingangsvertrags mit dem dauerhaften
// Ereignisvertrag. Keine öffentliche Route. Der Live-Pfad bleibt geschlossen.
// Kontozuordnung nur aus bestätigter serverseitiger Bindung.
// Ereignisidentität und Verarbeitungsfingerabdruck bleiben getrennt.

import { stripeHerkunftPruefen } from '../webhook'
import {
  STRIPE_ANBIETER,
  berechtigungAusCheckoutRueckkehr,
  stripeAboStandLesen,
  stripeAboUebersetzen,
} from '../uebersetzung'
import type { FingerEingabe } from './fingerabdruck'
import {
  ereignisIdentitaetLesen,
  identitaetGleich,
  type EreignisIdentitaet,
} from './identitaet'
import {
  persistenzFehlerAusUnbekannt,
  persistenzFehlerNachSchreibport,
  schreibvorgangKontextAnlegen,
  type PersistenzFehler,
  type SchreibvorgangKontext,
} from './persistenzfehler'
import type { DauerhaftAusgang, EreignisZeile, VerarbeitungsEingabe } from './speicher'
import { stripeIntegrationZustand } from './zustand'

const BEKANNTE_ABO_EREIGNISSE = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
])

const ZUKUNFT_MS = 5 * 60 * 1000

type SpeicherLage = 'UNVERAENDERT' | 'UNBEKANNT'

export type { VerarbeitungsEingabe }

// Vertrauensbereich der lokalen Integrationsschnittstelle:
// Schreiboperation und abschliessende Persistenzbewertung gehören demselben
// transaktionsführenden Adapter. Die Nachweisautorität bleibt privat im Adapter.
// Getrennte Schreib- und Prüffunktionen verschiedener Adapter sind kein Vertrag.
// Fehlt der zusammengehörige Adapter, bleibt jeder Schreibausgang UNBEKANNT
// mit geschrieben: null und wiederaufnahme: true.
export type Schreibadapter = {
  dauerhaftVerarbeiten: (eingabe: VerarbeitungsEingabe, kontext: SchreibvorgangKontext) => DauerhaftAusgang | Promise<DauerhaftAusgang>
  schreibfehlerPruefen: (wert: unknown, kontext: SchreibvorgangKontext) => PersistenzFehler
}

export type IntegrationsPorts = {
  identitaetLesen: (eingabe: { kunde: string; abo: string }) => { konto: string } | null | Promise<{ konto: string } | null>
  ereignisLesen: (id: string) => EreignisZeile | null | Promise<EreignisZeile | null>
  anbieterStandLesen: (aboRef: string) => Promise<unknown>
  fingerabdruckBilden: (eingabe: FingerEingabe) => string | Promise<string>
  schreibadapter: Schreibadapter
  sitzungWiederverwendenErlaubt?: () => boolean
  sitzungNeu?: () => void
}

export type IntegrationsAusgang =
  | {
      ok: true
      ausgang: 'VERARBEITET' | 'IGNORIERT' | 'WIEDERHOLUNG'
      aboGueltig: boolean
      produktberechtigt: false
      ereignisGeschrieben: boolean
      aboGeaendert: boolean
      uebernahme: DauerhaftAusgang['uebernahme']
    }
  | {
      ok: false
      grund: 'PREPARED_DISABLED' | 'HERKUNFT' | 'EREIGNIS' | 'EVIDENZ' | 'ZUORDNUNG' | 'WIDERSPRUCH' | 'PERSISTENZ'
      aboGueltig: false
      produktberechtigt: false
      geschrieben: false | null
      speicher: SpeicherLage
      wiederaufnahme: boolean
    }

function ignorieren(typ: string): boolean {
  return typ === 'checkout.session.completed' || !BEKANNTE_ABO_EREIGNISSE.has(typ)
}

function snapshotVersionLesen(roh: unknown): string | null {
  if (!roh || typeof roh !== 'object' || Array.isArray(roh)) return null
  const wert = (roh as Record<string, unknown>).anbieterStand
  if (typeof wert === 'number') {
    if (!Number.isInteger(wert) || wert <= 0) return null
    const ms = wert * 1000
    if (!Number.isSafeInteger(ms)) return null
    const datum = new Date(ms)
    return Number.isFinite(datum.getTime()) ? datum.toISOString() : null
  }
  if (typeof wert !== 'string' || wert.length === 0 || wert.length > 40) return null
  const ms = Date.parse(wert)
  if (!Number.isFinite(ms) || ms <= 0) return null
  const datum = new Date(ms)
  return Number.isFinite(datum.getTime()) ? datum.toISOString() : null
}

function fehlschlag(
  grund: 'PREPARED_DISABLED' | 'HERKUNFT' | 'EREIGNIS' | 'EVIDENZ' | 'ZUORDNUNG' | 'WIDERSPRUCH' | 'PERSISTENZ',
  wiederaufnahme = false,
  speicher: SpeicherLage = 'UNVERAENDERT',
): IntegrationsAusgang {
  return {
    ok: false,
    grund,
    aboGueltig: false,
    produktberechtigt: false,
    geschrieben: speicher === 'UNBEKANNT' ? null : false,
    speicher,
    wiederaufnahme,
  }
}

function erfolg(dauerhaft: DauerhaftAusgang): IntegrationsAusgang {
  return {
    ok: true,
    ausgang: dauerhaft.ausgang,
    aboGueltig: dauerhaft.aboGueltig,
    produktberechtigt: false,
    ereignisGeschrieben: dauerhaft.ereignisGeschrieben,
    aboGeaendert: dauerhaft.aboGeaendert,
    uebernahme: dauerhaft.uebernahme,
  }
}

function ausPersistenz(fehler: PersistenzFehler): IntegrationsAusgang {
  if (fehler.code === 'WIDERSPRUCH') return fehlschlag('WIDERSPRUCH')
  if (fehler.code === 'ZUORDNUNG') return fehlschlag('ZUORDNUNG')
  if (fehler.code === 'EVIDENZ') return fehlschlag('EVIDENZ')
  if (fehler.speicher === 'UNBEKANNT') return fehlschlag('PERSISTENZ', true, 'UNBEKANNT')
  return fehlschlag('PERSISTENZ', false, 'UNVERAENDERT')
}

function persistenzAusFehler(fehler: unknown, phase: PersistenzFehler['phase']): IntegrationsAusgang {
  return ausPersistenz(persistenzFehlerAusUnbekannt(fehler, phase))
}

function schreibadapterVollstaendig(ports: IntegrationsPorts): boolean {
  const adapter = ports.schreibadapter
  return Boolean(
    adapter
    && typeof adapter.dauerhaftVerarbeiten === 'function'
    && typeof adapter.schreibfehlerPruefen === 'function',
  )
}

function persistenzNachSchreiben(
  ports: IntegrationsPorts,
  fehler: unknown,
  kontext: SchreibvorgangKontext,
): IntegrationsAusgang {
  if (schreibadapterVollstaendig(ports)) {
    return ausPersistenz(ports.schreibadapter.schreibfehlerPruefen(fehler, kontext))
  }
  return ausPersistenz(persistenzFehlerNachSchreibport(fehler, kontext))
}

async function portLesen<T>(lesen: () => T | Promise<T>): Promise<{ ok: true; wert: T } | { ok: false; ausgang: IntegrationsAusgang }> {
  try {
    return { ok: true, wert: await lesen() }
  } catch (fehler) {
    return { ok: false, ausgang: persistenzAusFehler(fehler, 'LESEN') }
  }
}

function wiederholungIdentitaetPruefen(bekannt: EreignisZeile, identitaet: EreignisIdentitaet, hash: string): IntegrationsAusgang | null {
  if (bekannt.ereignisIdentitaet !== hash || !identitaetGleich(bekannt.identitaet, identitaet)) {
    return fehlschlag('WIDERSPRUCH')
  }
  return null
}

function verarbeitungsKunde(identitaet: EreignisIdentitaet): string | null {
  return identitaet.kunde.lage === 'GUELTIG' && typeof identitaet.kunde.wert === 'string' ? identitaet.kunde.wert : null
}

function verarbeitungsAbo(identitaet: EreignisIdentitaet): string | null {
  return identitaet.abo.lage === 'GUELTIG' && typeof identitaet.abo.wert === 'string' ? identitaet.abo.wert : null
}

async function dauerhaftSchreiben(
  ports: IntegrationsPorts,
  eingabe: Omit<VerarbeitungsEingabe, 'fingerabdruck'>,
): Promise<IntegrationsAusgang> {
  let fingerabdruck: string
  try {
    fingerabdruck = await ports.fingerabdruckBilden(eingabe)
  } catch (fehler) {
    return persistenzAusFehler(fehler, 'LESEN')
  }
  const kontext = schreibvorgangKontextAnlegen()
  if (!schreibadapterVollstaendig(ports)) {
    return persistenzNachSchreiben(ports, persistenzFehlerNachSchreibport(null, kontext), kontext)
  }
  try {
    const dauerhaft = await ports.schreibadapter.dauerhaftVerarbeiten({ ...eingabe, fingerabdruck }, kontext)
    return erfolg(dauerhaft)
  } catch (fehler) {
    return persistenzNachSchreiben(ports, fehler, kontext)
  }
}

/**
 * Isolierte Verarbeitung synthetischer, signierter Ereignisse.
 * Liest den aktuellen Anbieterstand über den übergebenen Port.
 * Übernimmt keine Client-Kontoangabe und keine Produktberechtigung.
 */
export async function integrationLokalVerarbeiten(eingabe: {
  rohkoerper: string
  signaturKopf: string | undefined
  geheimnis: string
  jetztMs: number
  ports: IntegrationsPorts
  clientKonto?: unknown
}): Promise<IntegrationsAusgang> {
  void stripeIntegrationZustand()
  if (eingabe.clientKonto !== undefined) return fehlschlag('ZUORDNUNG')
  if (!Number.isFinite(eingabe.jetztMs) || eingabe.jetztMs <= 0) return fehlschlag('EVIDENZ')
  if (eingabe.ports.sitzungWiederverwendenErlaubt && !eingabe.ports.sitzungWiederverwendenErlaubt()) {
    return fehlschlag('PERSISTENZ', true, 'UNBEKANNT')
  }

  const herkunft = stripeHerkunftPruefen({
    rohkoerper: eingabe.rohkoerper,
    signaturKopf: eingabe.signaturKopf,
    geheimnis: eingabe.geheimnis,
    jetztMs: eingabe.jetztMs,
  })
  if (!herkunft.ok) return fehlschlag('HERKUNFT')

  const gelesen = ereignisIdentitaetLesen(eingabe.rohkoerper)
  if (!gelesen.ok) return fehlschlag(gelesen.grund)
  const identitaet = gelesen.identitaet

  const bekanntLesen = await portLesen(() => eingabe.ports.ereignisLesen(identitaet.ereignisId))
  if (!bekanntLesen.ok) return bekanntLesen.ausgang
  const bekannt = bekanntLesen.wert
  if (bekannt) {
    const widerspruch = wiederholungIdentitaetPruefen(bekannt, identitaet, gelesen.hash)
    if (widerspruch) return widerspruch
    if (bekannt.ausgang === 'VERARBEITET') {
      const kunde = verarbeitungsKunde(identitaet)
      const abo = verarbeitungsAbo(identitaet)
      if (!abo || !kunde) return fehlschlag('ZUORDNUNG')
      const bindungLesen = await portLesen(() => eingabe.ports.identitaetLesen({ kunde, abo }))
      if (!bindungLesen.ok) return bindungLesen.ausgang
      if (!bindungLesen.wert) return fehlschlag('ZUORDNUNG')
    }
    const fingerEingabe: FingerEingabe = {
      ereignisId: identitaet.ereignisId,
      ereignisTyp: identitaet.ereignisTyp,
      kunde: verarbeitungsKunde(identitaet),
      abo: verarbeitungsAbo(identitaet),
      status: null,
      gueltigAb: null,
      gueltigBis: null,
      anbieterStand: null,
    }
    let fingerabdruck: string
    try {
      fingerabdruck = await eingabe.ports.fingerabdruckBilden(fingerEingabe)
    } catch (fehler) {
      return persistenzAusFehler(fehler, 'LESEN')
    }
    const kontext = schreibvorgangKontextAnlegen()
    if (!schreibadapterVollstaendig(eingabe.ports)) {
      return persistenzNachSchreiben(eingabe.ports, persistenzFehlerNachSchreibport(null, kontext), kontext)
    }
    try {
      const dauerhaft = await eingabe.ports.schreibadapter.dauerhaftVerarbeiten({
        ...fingerEingabe,
        fingerabdruck,
        jetztMs: eingabe.jetztMs,
        ereignisIdentitaet: gelesen.hash,
        identitaet,
      }, kontext)
      return erfolg(dauerhaft)
    } catch (fehler) {
      return persistenzNachSchreiben(eingabe.ports, fehler, kontext)
    }
  }

  if (ignorieren(identitaet.ereignisTyp)) {
    void berechtigungAusCheckoutRueckkehr(undefined)
    return dauerhaftSchreiben(eingabe.ports, {
      ereignisId: identitaet.ereignisId,
      ereignisTyp: identitaet.ereignisTyp,
      kunde: verarbeitungsKunde(identitaet),
      abo: verarbeitungsAbo(identitaet),
      status: null,
      gueltigAb: null,
      gueltigBis: null,
      anbieterStand: null,
      jetztMs: eingabe.jetztMs,
      ereignisIdentitaet: gelesen.hash,
      identitaet,
    })
  }

  const kunde = verarbeitungsKunde(identitaet)
  const abo = verarbeitungsAbo(identitaet)
  if (!abo || !kunde) return fehlschlag('ZUORDNUNG')

  const bindungLesen = await portLesen(() => eingabe.ports.identitaetLesen({ kunde, abo }))
  if (!bindungLesen.ok) return bindungLesen.ausgang
  const bindung = bindungLesen.wert
  if (!bindung) return fehlschlag('ZUORDNUNG')

  let rohStand: unknown
  try {
    rohStand = await eingabe.ports.anbieterStandLesen(abo)
  } catch {
    return fehlschlag('EVIDENZ')
  }
  const snapshot = stripeAboStandLesen(rohStand)
  if (!snapshot || snapshot.id !== abo || snapshot.customer !== kunde) return fehlschlag('EVIDENZ')
  const snapshotVersion = snapshotVersionLesen(rohStand)
  if (!snapshotVersion) return fehlschlag('EVIDENZ')
  if (Date.parse(snapshotVersion) > eingabe.jetztMs + ZUKUNFT_MS) return fehlschlag('EVIDENZ')

  const uebersetzt = stripeAboUebersetzen({
    meldung: snapshot,
    konto: bindung.konto,
    anbieterStand: snapshotVersion,
    jetztMs: eingabe.jetztMs,
  })
  if (!uebersetzt.ok) return fehlschlag('EVIDENZ')
  if (uebersetzt.stand.anbieter !== STRIPE_ANBIETER || uebersetzt.stand.konto !== bindung.konto) {
    return fehlschlag('ZUORDNUNG')
  }

  return dauerhaftSchreiben(eingabe.ports, {
    ereignisId: identitaet.ereignisId,
    ereignisTyp: identitaet.ereignisTyp,
    kunde,
    abo,
    status: uebersetzt.stand.status,
    gueltigAb: uebersetzt.stand.gueltigAb,
    gueltigBis: uebersetzt.stand.gueltigBis,
    anbieterStand: uebersetzt.stand.anbieterStand,
    jetztMs: eingabe.jetztMs,
    ereignisIdentitaet: gelesen.hash,
    identitaet,
  })
}