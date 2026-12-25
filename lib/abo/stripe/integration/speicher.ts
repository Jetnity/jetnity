// Isoliertes transaktionales Abbild des dauerhaften Ereignisvertrags.
// Keine Datenbank, keine zweite Abo-Wahrheit, keine Produktberechtigung.
// Ereignisbuch und Abo-Stand committen gemeinsam oder gar nicht.

import { aboStandSchema, type AboStand } from '../../abo-stand'
import { aboBerechtigt, STRIPE_ANBIETER } from '../uebersetzung'
import { fingerabdruckLokalBilden, type FingerEingabe } from './fingerabdruck'

export type Uebernahme = 'UEBERNOMMEN' | 'UNVERAENDERT' | 'VERALTET' | 'WIDERSPRUCH'

export type DauerhaftAusgang = {
  ok: true
  ausgang: 'VERARBEITET' | 'IGNORIERT' | 'WIEDERHOLUNG'
  ereignisGeschrieben: boolean
  aboGeaendert: boolean
  aboGueltig: boolean
  uebernahme: Uebernahme | null
}

export type EreignisZeile = FingerEingabe & {
  fingerabdruck: string
  ausgang: 'VERARBEITET' | 'IGNORIERT'
  konto: string | null
  uebernahme: Uebernahme | null
}

class IntegrationsFehler extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'IntegrationsFehler'
  }
}

export type SpeicherOptionen = {
  fehlerVorher?: boolean
  fehlerNachAbo?: boolean
  fehlerImEreignisbuch?: boolean
  antwortVerloren?: boolean
}

type Bindung = { kunde: string; konto: string }

type Welt = {
  kunden: Map<string, string>
  konten: Map<string, string>
  abos: Map<string, Bindung>
  ereignisse: Map<string, EreignisZeile>
  staende: Map<string, AboStand>
  aktiv: Set<string>
}

const BEKANNTE_ABO_EREIGNISSE = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
])

function klonen(welt: Welt): Welt {
  return {
    kunden: new Map(welt.kunden),
    konten: new Map(welt.konten),
    abos: new Map([...welt.abos.entries()].map(([k, v]) => [k, { ...v }])),
    ereignisse: new Map([...welt.ereignisse.entries()].map(([k, v]) => [k, { ...v }])),
    staende: new Map([...welt.staende.entries()].map(([k, v]) => [k, { ...v }])),
    aktiv: new Set(welt.aktiv),
  }
}

function ignorieren(typ: string): boolean {
  return typ === 'checkout.session.completed' || !BEKANNTE_ABO_EREIGNISSE.has(typ)
}

function aboGueltig(stand: AboStand | undefined, jetztMs: number): boolean {
  return stand ? aboBerechtigt(stand, jetztMs) : false
}

function uebernehmen(welt: Welt, stand: AboStand, jetztMs: number): Uebernahme {
  const gelesen = aboStandSchema.parse(stand)
  if (Date.parse(gelesen.anbieterStand) > jetztMs + 5 * 60 * 1000) {
    throw new IntegrationsFehler('Der Stand des Anbieters liegt in der Zukunft')
  }
  const bisher = welt.staende.get(gelesen.anbieterRef)
  if (!bisher) {
    welt.staende.set(gelesen.anbieterRef, gelesen)
    return 'UEBERNOMMEN'
  }
  if (bisher.konto !== gelesen.konto) throw new IntegrationsFehler('Dieses Abo gehört zu einem anderen Konto')
  if (Date.parse(gelesen.anbieterStand) < Date.parse(bisher.anbieterStand)) return 'VERALTET'
  if (Date.parse(gelesen.anbieterStand) === Date.parse(bisher.anbieterStand)) {
    if (bisher.status === gelesen.status && bisher.gueltigAb === gelesen.gueltigAb && bisher.gueltigBis === gelesen.gueltigBis) {
      return 'UNVERAENDERT'
    }
    welt.staende.set(gelesen.anbieterRef, { ...bisher, status: 'unklar' })
    return 'WIDERSPRUCH'
  }
  welt.staende.set(gelesen.anbieterRef, gelesen)
  return 'UEBERNOMMEN'
}

export type TransaktionalerSpeicher = {
  kontoAktivieren: (konto: string) => void
  identitaetBinden: (eingabe: { konto: string; kunde: string; abo: string }) => 'GEBUNDEN' | 'UNVERAENDERT'
  identitaetLesen: (eingabe: { kunde: string; abo: string }) => { konto: string } | null
  fingerabdruckBilden: (eingabe: FingerEingabe) => string
  dauerhaftVerarbeiten: (eingabe: FingerEingabe & { fingerabdruck: string; jetztMs: number }) => Promise<DauerhaftAusgang>
  ereignisLesen: (id: string) => EreignisZeile | null
  aboLesen: (abo: string) => AboStand | null
  alleEreignisse: () => EreignisZeile[]
  alleAbos: () => AboStand[]
}

export function transaktionalenSpeicherAnlegen(optionen: SpeicherOptionen = {}): TransaktionalerSpeicher {
  let welt: Welt = {
    kunden: new Map(),
    konten: new Map(),
    abos: new Map(),
    ereignisse: new Map(),
    staende: new Map(),
    aktiv: new Set(),
  }
  let kette = Promise.resolve()
  let antwortVerloren = optionen.antwortVerloren === true

  const mitSperre = async <T>(arbeit: () => T): Promise<T> => {
    const vorher = kette
    let freigeben: () => void = () => undefined
    kette = new Promise<void>((resolve) => {
      freigeben = resolve
    })
    await vorher
    try {
      return arbeit()
    } finally {
      freigeben()
    }
  }

  const identitaetLesen = ({ kunde, abo }: { kunde: string; abo: string }): { konto: string } | null => {
    const bindung = welt.abos.get(abo)
    const kontoKunde = welt.kunden.get(kunde)
    if (!bindung || !kontoKunde) return null
    if (bindung.konto !== kontoKunde || bindung.kunde !== kunde) return null
    if (!welt.aktiv.has(bindung.konto)) return null
    return { konto: bindung.konto }
  }

  const verarbeitenJetzt = (eingabe: FingerEingabe & { fingerabdruck: string; jetztMs: number }): DauerhaftAusgang => {
    if (optionen.fehlerVorher) throw new IntegrationsFehler('Persistenz vor dem Schreiben fehlgeschlagen')
    const erwartet = fingerabdruckLokalBilden(eingabe)
    if (erwartet !== eingabe.fingerabdruck) {
      throw new IntegrationsFehler('Fingerabdruck und Verarbeitungseingaben widersprechen sich')
    }
    if (!eingabe.ereignisId || !eingabe.ereignisTyp) {
      throw new IntegrationsFehler('Das Ereignis ist unvollständig.')
    }

    const vorher = klonen(welt)
    try {
      const bekannt = welt.ereignisse.get(eingabe.ereignisId)
      if (bekannt) {
        if (
          bekannt.fingerabdruck !== eingabe.fingerabdruck
          || bekannt.ereignisTyp !== eingabe.ereignisTyp
          || bekannt.kunde !== eingabe.kunde
          || bekannt.abo !== eingabe.abo
          || bekannt.status !== eingabe.status
          || bekannt.gueltigAb !== eingabe.gueltigAb
          || bekannt.gueltigBis !== eingabe.gueltigBis
          || bekannt.anbieterStand !== eingabe.anbieterStand
        ) {
          throw new IntegrationsFehler('Widersprüchliche Ereignisidentität')
        }
        if (bekannt.ausgang === 'VERARBEITET') {
          if (!eingabe.kunde || !eingabe.abo) throw new IntegrationsFehler('Die Identitätsbindung ist unvollständig.')
          const bindung = identitaetLesen({ kunde: eingabe.kunde, abo: eingabe.abo })
          const stand = welt.staende.get(eingabe.abo)
          if (!bindung || !stand || stand.konto !== bindung.konto || bekannt.konto !== bindung.konto) {
            throw new IntegrationsFehler('Die Identitätsbindung ist unvollständig.')
          }
          return {
            ok: true,
            ausgang: 'WIEDERHOLUNG',
            ereignisGeschrieben: false,
            aboGeaendert: false,
            aboGueltig: aboGueltig(stand, eingabe.jetztMs),
            uebernahme: bekannt.uebernahme,
          }
        }
        return {
          ok: true,
          ausgang: 'WIEDERHOLUNG',
          ereignisGeschrieben: false,
          aboGeaendert: false,
          aboGueltig: false,
          uebernahme: null,
        }
      }

      if (eingabe.ereignisTyp && ignorieren(eingabe.ereignisTyp)) {
        if (optionen.fehlerImEreignisbuch) throw new IntegrationsFehler('Ereignisbuch fehlgeschlagen')
        welt.ereignisse.set(eingabe.ereignisId, {
          ...eingabe,
          ausgang: 'IGNORIERT',
          konto: null,
          uebernahme: null,
        })
        if (antwortVerloren) {
          antwortVerloren = false
          throw new IntegrationsFehler('Commit-Antwort verloren')
        }
        return {
          ok: true,
          ausgang: 'IGNORIERT',
          ereignisGeschrieben: true,
          aboGeaendert: false,
          aboGueltig: false,
          uebernahme: null,
        }
      }

      if (!eingabe.kunde || !eingabe.abo || !eingabe.status || !eingabe.gueltigAb || !eingabe.gueltigBis || !eingabe.anbieterStand) {
        throw new IntegrationsFehler('Unbekannte oder unvollständige Evidenz.')
      }
      const bindung = identitaetLesen({ kunde: eingabe.kunde, abo: eingabe.abo })
      if (!bindung) throw new IntegrationsFehler('Die Identitätsbindung ist unvollständig.')
      const kanonisch = welt.staende.get(eingabe.abo)
      if (kanonisch && kanonisch.konto !== bindung.konto) {
        throw new IntegrationsFehler('Dieses Abo gehört zu einem anderen Konto')
      }

      const stand: AboStand = {
        anbieter: STRIPE_ANBIETER,
        anbieterRef: eingabe.abo,
        konto: bindung.konto,
        status: eingabe.status as AboStand['status'],
        gueltigAb: eingabe.gueltigAb,
        gueltigBis: eingabe.gueltigBis,
        anbieterStand: eingabe.anbieterStand,
      }
      const uebernahme = uebernehmen(welt, stand, eingabe.jetztMs)
      if (optionen.fehlerNachAbo) throw new IntegrationsFehler('Persistenz nach der Übernahme fehlgeschlagen')
      if (optionen.fehlerImEreignisbuch) throw new IntegrationsFehler('Ereignisbuch fehlgeschlagen')
      welt.ereignisse.set(eingabe.ereignisId, {
        ...eingabe,
        ausgang: 'VERARBEITET',
        konto: bindung.konto,
        uebernahme,
      })
      if (antwortVerloren) {
        antwortVerloren = false
        throw new IntegrationsFehler('Commit-Antwort verloren')
      }
      return {
        ok: true,
        ausgang: 'VERARBEITET',
        ereignisGeschrieben: true,
        aboGeaendert: uebernahme === 'UEBERNOMMEN' || uebernahme === 'WIDERSPRUCH',
        aboGueltig: aboGueltig(welt.staende.get(eingabe.abo), eingabe.jetztMs),
        uebernahme,
      }
    } catch (fehler) {
      if (fehler instanceof IntegrationsFehler && fehler.message === 'Commit-Antwort verloren') {
        throw fehler
      }
      welt = vorher
      throw fehler
    }
  }

  return {
    kontoAktivieren(konto) {
      welt.aktiv.add(konto)
    },
    identitaetBinden({ konto, kunde, abo }) {
      if (!welt.aktiv.has(konto)) throw new IntegrationsFehler('Das Konto ist nicht bestätigt.')
      const bisherKunde = welt.kunden.get(kunde)
      const bisherKonto = welt.konten.get(konto)
      const bisherAbo = welt.abos.get(abo)
      const kanonisch = welt.staende.get(abo)
      if (bisherKunde && bisherKunde !== konto) throw new IntegrationsFehler('Dieser Kunde gehört zu einem anderen Konto')
      if (bisherKonto && bisherKonto !== kunde) throw new IntegrationsFehler('Dieses Konto ist bereits an einen anderen Kunden gebunden')
      if (bisherAbo && (bisherAbo.konto !== konto || bisherAbo.kunde !== kunde)) {
        throw new IntegrationsFehler('Dieses Abonnement gehört zu einer anderen Zuordnung')
      }
      if (kanonisch && kanonisch.konto !== konto) throw new IntegrationsFehler('Dieses Abo gehört zu einem anderen Konto')
      welt.kunden.set(kunde, konto)
      welt.konten.set(konto, kunde)
      welt.abos.set(abo, { kunde, konto })
      return bisherKunde && bisherAbo ? 'UNVERAENDERT' : 'GEBUNDEN'
    },
    identitaetLesen,
    fingerabdruckBilden: fingerabdruckLokalBilden,
    dauerhaftVerarbeiten(eingabe) {
      return mitSperre(() => verarbeitenJetzt(eingabe))
    },
    ereignisLesen(id) {
      return welt.ereignisse.get(id) ?? null
    },
    aboLesen(abo) {
      return welt.staende.get(abo) ?? null
    },
    alleEreignisse() {
      return [...welt.ereignisse.values()]
    },
    alleAbos() {
      return [...welt.staende.values()]
    },
  }
}
