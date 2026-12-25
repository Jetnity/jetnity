// Isolierte Verbindung des Slice-1-Eingangsvertrags mit dem dauerhaften
// Ereignisvertrag. Keine öffentliche Route. Der Live-Pfad bleibt geschlossen.
// Kontozuordnung nur aus bestätigter serverseitiger Bindung.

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

type StripeEreignis = {
  id: string
  type: string
  created: number
  data: { object: Record<string, unknown> }
}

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
      wiederaufnahme: boolean
    }

function text(wert: unknown): string | null {
  return typeof wert === 'string' && wert.length > 0 && wert.length <= 200 ? wert : null
}

function ereignisLesen(roh: string): StripeEreignis | null {
  try {
    const gelesen = JSON.parse(roh) as Partial<StripeEreignis>
    if (!gelesen || typeof gelesen.id !== 'string' || !gelesen.id.startsWith('evt_') || typeof gelesen.type !== 'string') return null
    if (typeof gelesen.created !== 'number' || !Number.isInteger(gelesen.created) || gelesen.created <= 0) return null
    if (!gelesen.data || typeof gelesen.data !== 'object' || !gelesen.data.object || typeof gelesen.data.object !== 'object') return null
    return gelesen as StripeEreignis
  } catch {
    return null
  }
}

function fehlschlag(
  grund: 'PREPARED_DISABLED' | 'HERKUNFT' | 'EREIGNIS' | 'EVIDENZ' | 'ZUORDNUNG' | 'WIDERSPRUCH' | 'PERSISTENZ',
  wiederaufnahme = false,
): IntegrationsAusgang {
  return {
    ok: false,
    grund,
    aboGueltig: false,
    produktberechtigt: false,
    geschrieben: false,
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

function anbieterStandAusEreignis(created: number): string | null {
  const iso = new Date(created * 1000).toISOString()
  return Number.isFinite(Date.parse(iso)) ? iso : null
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

  const anbieterStand = anbieterStandAusEreignis(ereignis.created)
  if (!anbieterStand) return fehlschlag('EVIDENZ')

  const bekannt = await eingabe.ports.ereignisLesen(ereignis.id)
  if (bekannt) {
    if (bekannt.ereignisTyp !== ereignis.type) return fehlschlag('WIDERSPRUCH')
    if (bekannt.ausgang === 'VERARBEITET') {
      const objekt = ereignis.data.object
      const objektArt = text(objekt.object)
      const abo = objektArt === 'subscription' ? text(objekt.id) : text(objekt.subscription)
      const kunde = text(objekt.customer)
      if (!abo || !kunde || bekannt.abo !== abo || bekannt.kunde !== kunde) return fehlschlag('ZUORDNUNG')
      if (bekannt.anbieterStand !== anbieterStand) return fehlschlag('WIDERSPRUCH')
      const bindung = await eingabe.ports.identitaetLesen({ kunde, abo })
      if (!bindung) return fehlschlag('ZUORDNUNG')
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
      const textFehler = fehler instanceof Error ? fehler.message : ''
      if (/Widersprüchliche Ereignisidentität|Fingerabdruck/.test(textFehler)) return fehlschlag('WIDERSPRUCH')
      if (/Identitätsbindung|anderen Konto|nicht bestätigt/.test(textFehler)) return fehlschlag('ZUORDNUNG')
      return fehlschlag('PERSISTENZ', /Commit-Antwort verloren/.test(textFehler))
    }
  }

  const ignorieren = ereignis.type === 'checkout.session.completed' || !BEKANNTE_ABO_EREIGNISSE.has(ereignis.type)
  if (ignorieren) {
    void berechtigungAusCheckoutRueckkehr(undefined)
    const fingerEingabe: FingerEingabe = {
      ereignisId: ereignis.id,
      ereignisTyp: ereignis.type,
      kunde: null,
      abo: null,
      status: null,
      gueltigAb: null,
      gueltigBis: null,
      anbieterStand: null,
    }
    try {
      const fingerabdruck = await eingabe.ports.fingerabdruckBilden(fingerEingabe)
      const dauerhaft = await eingabe.ports.dauerhaftVerarbeiten({ ...fingerEingabe, fingerabdruck, jetztMs: eingabe.jetztMs })
      return erfolg(dauerhaft)
    } catch (fehler) {
      const textFehler = fehler instanceof Error ? fehler.message : ''
      if (/Widersprüchliche Ereignisidentität|Fingerabdruck/.test(textFehler)) return fehlschlag('WIDERSPRUCH')
      return fehlschlag('PERSISTENZ', /Commit-Antwort verloren/.test(textFehler))
    }
  }

  const objekt = ereignis.data.object
  const objektArt = text(objekt.object)
  const abo = objektArt === 'subscription' ? text(objekt.id) : text(objekt.subscription)
  const kunde = text(objekt.customer)
  if (!abo || !kunde) return fehlschlag('ZUORDNUNG')

  const bindung = await eingabe.ports.identitaetLesen({ kunde, abo })
  if (!bindung) return fehlschlag('ZUORDNUNG')

  let rohStand: unknown
  try {
    rohStand = await eingabe.ports.anbieterStandLesen(abo)
  } catch {
    return fehlschlag('EVIDENZ')
  }
  const snapshot = stripeAboStandLesen(rohStand)
  if (!snapshot || snapshot.id !== abo || snapshot.customer !== kunde) return fehlschlag('EVIDENZ')

  const uebersetzt = stripeAboUebersetzen({
    meldung: snapshot,
    konto: bindung.konto,
    anbieterStand,
    jetztMs: eingabe.jetztMs,
  })
  if (!uebersetzt.ok) return fehlschlag('EVIDENZ')
  if (uebersetzt.stand.anbieter !== STRIPE_ANBIETER || uebersetzt.stand.konto !== bindung.konto) {
    return fehlschlag('ZUORDNUNG')
  }

  const fingerEingabe: FingerEingabe = {
    ereignisId: ereignis.id,
    ereignisTyp: ereignis.type,
    kunde,
    abo,
    status: uebersetzt.stand.status,
    gueltigAb: uebersetzt.stand.gueltigAb,
    gueltigBis: uebersetzt.stand.gueltigBis,
    anbieterStand: uebersetzt.stand.anbieterStand,
  }

  try {
    const fingerabdruck = await eingabe.ports.fingerabdruckBilden(fingerEingabe)
    const dauerhaft = await eingabe.ports.dauerhaftVerarbeiten({ ...fingerEingabe, fingerabdruck, jetztMs: eingabe.jetztMs })
    return erfolg(dauerhaft)
  } catch (fehler) {
    const textFehler = fehler instanceof Error ? fehler.message : ''
    if (/Widersprüchliche Ereignisidentität|Fingerabdruck/.test(textFehler)) return fehlschlag('WIDERSPRUCH')
    if (/Identitätsbindung|anderen Konto|nicht bestätigt/.test(textFehler)) return fehlschlag('ZUORDNUNG')
    return fehlschlag('PERSISTENZ', /Commit-Antwort verloren/.test(textFehler))
  }
}
