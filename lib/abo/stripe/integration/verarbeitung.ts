// Isolierte Verbindung des Slice-1-Eingangsvertrags mit dem dauerhaften
// Ereignisvertrag. Keine öffentliche Route. Der Live-Pfad bleibt geschlossen.
// Kontozuordnung nur aus bestätigter serverseitiger Bindung.
// Ereigniserstellungszeit und Snapshot-Version bleiben getrennt.

import { stripeHerkunftPruefen } from '../webhook'
import {
  STRIPE_ANBIETER,
  berechtigungAusCheckoutRueckkehr,
  stripeAboStandLesen,
  stripeAboUebersetzen,
} from '../uebersetzung'
import type { FingerEingabe } from './fingerabdruck'
import type { DauerhaftAusgang, EreignisZeile } from './speicher'
import { stripeIntegrationZustand } from './zustand'

const BEKANNTE_ABO_EREIGNISSE = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
])

const MAX_UNIX = 4_102_444_800 // 2100-01-01T00:00:00Z
const ZUKUNFT_MS = 5 * 60 * 1000

type StripeEreignis = {
  id: string
  type: string
  created: number
  data: { object: Record<string, unknown> }
}

type SpeicherLage = 'UNVERAENDERT' | 'UNBEKANNT'

export type IntegrationsPorts = {
  identitaetLesen: (eingabe: { kunde: string; abo: string }) => { konto: string } | null | Promise<{ konto: string } | null>
  ereignisLesen: (id: string) => EreignisZeile | null | Promise<EreignisZeile | null>
  anbieterStandLesen: (aboRef: string) => Promise<unknown>
  fingerabdruckBilden: (eingabe: FingerEingabe) => string | Promise<string>
  dauerhaftVerarbeiten: (eingabe: FingerEingabe & { fingerabdruck: string; jetztMs: number }) => DauerhaftAusgang | Promise<DauerhaftAusgang>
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
      geschrieben: false
      speicher: SpeicherLage
      wiederaufnahme: boolean
    }

function text(wert: unknown): string | null {
  return typeof wert === 'string' && wert.length > 0 && wert.length <= 200 ? wert : null
}

function zeitIsoAusUnix(sekunden: number): string | null {
  if (!Number.isInteger(sekunden) || sekunden <= 0 || sekunden > MAX_UNIX) return null
  const ms = sekunden * 1000
  if (!Number.isSafeInteger(ms)) return null
  const datum = new Date(ms)
  if (!Number.isFinite(datum.getTime()) || datum.getTime() !== ms) return null
  try {
    const iso = datum.toISOString()
    return Number.isFinite(Date.parse(iso)) ? iso : null
  } catch {
    return null
  }
}

function zeitIsoAusWert(wert: unknown): string | null {
  if (typeof wert === 'number') return zeitIsoAusUnix(wert)
  if (typeof wert !== 'string' || wert.length === 0 || wert.length > 40) return null
  const ms = Date.parse(wert)
  if (!Number.isFinite(ms) || ms <= 0) return null
  const datum = new Date(ms)
  if (!Number.isFinite(datum.getTime())) return null
  try {
    const iso = datum.toISOString()
    return Number.isFinite(Date.parse(iso)) ? iso : null
  } catch {
    return null
  }
}

function gleicheZeit(a: string | null, b: string | null): boolean {
  if (a === null || b === null) return a === b
  const links = Date.parse(a)
  const rechts = Date.parse(b)
  return Number.isFinite(links) && Number.isFinite(rechts) && links === rechts
}

function ereignisLesen(roh: string): StripeEreignis | null {
  try {
    const gelesen = JSON.parse(roh) as Partial<StripeEreignis>
    if (!gelesen || typeof gelesen.id !== 'string' || !gelesen.id.startsWith('evt_') || typeof gelesen.type !== 'string') return null
    if (typeof gelesen.created !== 'number' || zeitIsoAusUnix(gelesen.created) === null) return null
    if (!gelesen.data || typeof gelesen.data !== 'object' || !gelesen.data.object || typeof gelesen.data.object !== 'object') return null
    return gelesen as StripeEreignis
  } catch {
    return null
  }
}

function ignorieren(typ: string): boolean {
  return typ === 'checkout.session.completed' || !BEKANNTE_ABO_EREIGNISSE.has(typ)
}

function objektIdentitaet(ereignis: StripeEreignis): { kunde: string | null; abo: string | null } {
  const objekt = ereignis.data.object
  const objektArt = text(objekt.object)
  const abo = objektArt === 'subscription' ? text(objekt.id) : text(objekt.subscription)
  return { kunde: text(objekt.customer), abo }
}

function ignorierteEingabe(ereignis: StripeEreignis): FingerEingabe | null {
  const erstellt = zeitIsoAusUnix(ereignis.created)
  if (!erstellt) return null
  const { kunde, abo } = objektIdentitaet(ereignis)
  const objekt = ereignis.data.object
  const start = typeof objekt.current_period_start === 'number' ? zeitIsoAusUnix(objekt.current_period_start) : null
  const ende = typeof objekt.current_period_end === 'number' ? zeitIsoAusUnix(objekt.current_period_end) : null
  return {
    ereignisId: ereignis.id,
    ereignisTyp: ereignis.type,
    kunde,
    abo,
    status: null,
    gueltigAb: start && ende && Date.parse(ende) > Date.parse(start) ? start : null,
    gueltigBis: start && ende && Date.parse(ende) > Date.parse(start) ? ende : null,
    anbieterStand: erstellt,
  }
}

function snapshotVersionLesen(roh: unknown): string | null {
  if (!roh || typeof roh !== 'object' || Array.isArray(roh)) return null
  return zeitIsoAusWert((roh as Record<string, unknown>).anbieterStand)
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
    geschrieben: false,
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

function persistenzFehler(fehler: unknown): IntegrationsAusgang {
  const textFehler = fehler instanceof Error ? fehler.message : ''
  if (/Widersprüchliche Ereignisidentität|Fingerabdruck/.test(textFehler)) return fehlschlag('WIDERSPRUCH')
  if (/Identitätsbindung|anderen Konto|nicht bestätigt/.test(textFehler)) return fehlschlag('ZUORDNUNG')
  if (/Commit-Antwort verloren/.test(textFehler)) return fehlschlag('PERSISTENZ', true, 'UNBEKANNT')
  if (/fehlgeschlagen|blockiert|Persistenz/.test(textFehler)) return fehlschlag('PERSISTENZ', false, 'UNVERAENDERT')
  return fehlschlag('PERSISTENZ', true, 'UNBEKANNT')
}

async function portLesen<T>(lesen: () => T | Promise<T>): Promise<{ ok: true; wert: T } | { ok: false; ausgang: IntegrationsAusgang }> {
  try {
    return { ok: true, wert: await lesen() }
  } catch {
    return { ok: false, ausgang: fehlschlag('PERSISTENZ', false, 'UNVERAENDERT') }
  }
}

function wiederholungIdentitaetPruefen(bekannt: EreignisZeile, ereignis: StripeEreignis): IntegrationsAusgang | null {
  if (bekannt.ereignisId !== ereignis.id || bekannt.ereignisTyp !== ereignis.type) return fehlschlag('WIDERSPRUCH')
  if (bekannt.ausgang === 'IGNORIERT' || ignorieren(ereignis.type)) {
    if (!ignorieren(ereignis.type) || bekannt.ausgang !== 'IGNORIERT') return fehlschlag('WIDERSPRUCH')
    const neu = ignorierteEingabe(ereignis)
    if (!neu) return fehlschlag('EVIDENZ')
    if (
      bekannt.kunde !== neu.kunde
      || bekannt.abo !== neu.abo
      || bekannt.status !== neu.status
      || !gleicheZeit(bekannt.gueltigAb, neu.gueltigAb)
      || !gleicheZeit(bekannt.gueltigBis, neu.gueltigBis)
      || !gleicheZeit(bekannt.anbieterStand, neu.anbieterStand)
    ) {
      return fehlschlag('WIDERSPRUCH')
    }
    return null
  }
  const { kunde, abo } = objektIdentitaet(ereignis)
  if (!abo || !kunde) return fehlschlag('ZUORDNUNG')
  if (bekannt.kunde !== kunde || bekannt.abo !== abo) return fehlschlag('WIDERSPRUCH')
  return null
}

async function dauerhaftSchreiben(
  ports: IntegrationsPorts,
  eingabe: FingerEingabe,
  jetztMs: number,
): Promise<IntegrationsAusgang> {
  try {
    const fingerabdruck = await ports.fingerabdruckBilden(eingabe)
    const dauerhaft = await ports.dauerhaftVerarbeiten({ ...eingabe, fingerabdruck, jetztMs })
    return erfolg(dauerhaft)
  } catch (fehler) {
    return persistenzFehler(fehler)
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

  const herkunft = stripeHerkunftPruefen({
    rohkoerper: eingabe.rohkoerper,
    signaturKopf: eingabe.signaturKopf,
    geheimnis: eingabe.geheimnis,
    jetztMs: eingabe.jetztMs,
  })
  if (!herkunft.ok) return fehlschlag('HERKUNFT')

  const ereignis = ereignisLesen(eingabe.rohkoerper)
  if (!ereignis) return fehlschlag('EREIGNIS')

  const bekanntLesen = await portLesen(() => eingabe.ports.ereignisLesen(ereignis.id))
  if (!bekanntLesen.ok) return bekanntLesen.ausgang
  const bekannt = bekanntLesen.wert
  if (bekannt) {
    const identitaet = wiederholungIdentitaetPruefen(bekannt, ereignis)
    if (identitaet) return identitaet
    if (bekannt.ausgang === 'VERARBEITET') {
      const { kunde, abo } = objektIdentitaet(ereignis)
      if (!abo || !kunde) return fehlschlag('ZUORDNUNG')
      const bindungLesen = await portLesen(() => eingabe.ports.identitaetLesen({ kunde, abo }))
      if (!bindungLesen.ok) return bindungLesen.ausgang
      if (!bindungLesen.wert) return fehlschlag('ZUORDNUNG')
    }
    try {
      const dauerhaft = await eingabe.ports.dauerhaftVerarbeiten({
        ereignisId: bekannt.ereignisId,
        ereignisTyp: bekannt.ereignisTyp,
        kunde: bekannt.kunde,
        abo: bekannt.abo,
        status: bekannt.status,
        gueltigAb: bekannt.gueltigAb,
        gueltigBis: bekannt.gueltigBis,
        anbieterStand: bekannt.anbieterStand,
        fingerabdruck: bekannt.fingerabdruck,
        jetztMs: eingabe.jetztMs,
      })
      return erfolg(dauerhaft)
    } catch (fehler) {
      return persistenzFehler(fehler)
    }
  }

  if (ignorieren(ereignis.type)) {
    void berechtigungAusCheckoutRueckkehr(undefined)
    const fingerEingabe = ignorierteEingabe(ereignis)
    if (!fingerEingabe) return fehlschlag('EVIDENZ')
    return dauerhaftSchreiben(eingabe.ports, fingerEingabe, eingabe.jetztMs)
  }

  const { kunde, abo } = objektIdentitaet(ereignis)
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
    ereignisId: ereignis.id,
    ereignisTyp: ereignis.type,
    kunde,
    abo,
    status: uebersetzt.stand.status,
    gueltigAb: uebersetzt.stand.gueltigAb,
    gueltigBis: uebersetzt.stand.gueltigBis,
    anbieterStand: uebersetzt.stand.anbieterStand,
  }, eingabe.jetztMs)
}
