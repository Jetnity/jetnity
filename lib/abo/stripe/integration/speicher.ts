// Isoliertes transaktionales Abbild des dauerhaften Ereignisvertrags.
// Keine Datenbank, keine zweite Abo-Wahrheit, keine Produktberechtigung.
// Ereignisbuch und Abo-Stand committen gemeinsam oder gar nicht.

import { aboStandSchema, type AboStand } from '../../abo-stand'
import { aboBerechtigt, STRIPE_ANBIETER } from '../uebersetzung'
import { fingerabdruckLokalBilden, type FingerEingabe } from './fingerabdruck'
import { identitaetGleich, identitaetHashBilden, type EreignisIdentitaet } from './identitaet'
import {
  adapterLaufBinden,
  persistenzFehlerErzeugen,
  schreibvorgangKontextAnlegen,
  sitzungAnlegen,
  sitzungNachFehler,
  sitzungWiederverwendenErlaubt,
  type PersistenzFehler,
  type SchreibvorgangKontext,
  type SitzungLage,
} from './persistenzfehler'

const stripeSchreibadapterLauf = adapterLaufBinden('speicher')
export type VerarbeitungsEingabe = FingerEingabe & {
  fingerabdruck: string
  jetztMs: number
  ereignisIdentitaet: string
  identitaet: EreignisIdentitaet
}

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
  ereignisIdentitaet: string
  identitaet: EreignisIdentitaet
  ausgang: 'VERARBEITET' | 'IGNORIERT'
  konto: string | null
  uebernahme: Uebernahme | null
}

export type SpeicherOptionen = {
  fehlerVorher?: boolean
  fehlerNachAbo?: boolean
  fehlerImEreignisbuch?: boolean
  antwortVerloren?: boolean
  nachBeginn?: () => Promise<void>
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
    ereignisse: new Map([...welt.ereignisse.entries()].map(([k, v]) => [k, { ...v, identitaet: { ...v.identitaet } }])),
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

function werfen(fehler: PersistenzFehler): never {
  throw fehler
}

function uebernehmen(welt: Welt, stand: AboStand, jetztMs: number): Uebernahme {
  const gelesen = aboStandSchema.parse(stand)
  if (Date.parse(gelesen.anbieterStand) > jetztMs + 5 * 60 * 1000) {
    werfen(persistenzFehlerErzeugen({ code: 'EVIDENZ', phase: 'VOR_COMMIT', sqlstate: 'JT003' }))
  }
  const bisher = welt.staende.get(gelesen.anbieterRef)
  if (!bisher) {
    welt.staende.set(gelesen.anbieterRef, gelesen)
    return 'UEBERNOMMEN'
  }
  if (bisher.konto !== gelesen.konto) {
    werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
  }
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
  dauerhaftVerarbeiten: (eingabe: VerarbeitungsEingabe, kontext?: SchreibvorgangKontext) => Promise<DauerhaftAusgang>
  ereignisLesen: (id: string) => EreignisZeile | null
  aboLesen: (abo: string) => AboStand | null
  alleEreignisse: () => EreignisZeile[]
  alleAbos: () => AboStand[]
  sitzungWiederverwendenErlaubt: () => boolean
  sitzungNeu: () => void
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
  let sitzung: SitzungLage = sitzungAnlegen()

  const mitSperre = async <T>(arbeit: () => T | Promise<T>): Promise<T> => {
    const vorher = kette
    let freigeben: () => void = () => undefined
    kette = new Promise<void>((resolve) => {
      freigeben = resolve
    })
    await vorher
    try {
      return await arbeit()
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

  const verarbeitenJetzt = (eingabe: VerarbeitungsEingabe): DauerhaftAusgang => {
    if (!sitzungWiederverwendenErlaubt(sitzung)) {
      werfen(persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' }))
    }
    if (optionen.fehlerVorher) {
      werfen(persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT' }))
    }
    if (identitaetHashBilden(eingabe.identitaet) !== eingabe.ereignisIdentitaet) {
      werfen(persistenzFehlerErzeugen({ code: 'EVIDENZ', phase: 'VOR_COMMIT', sqlstate: 'JT003' }))
    }
    const erwartet = fingerabdruckLokalBilden(eingabe)
    if (erwartet !== eingabe.fingerabdruck) {
      werfen(persistenzFehlerErzeugen({ code: 'EVIDENZ', phase: 'VOR_COMMIT', sqlstate: 'JT003' }))
    }
    if (!eingabe.ereignisId || !eingabe.ereignisTyp) {
      werfen(persistenzFehlerErzeugen({ code: 'EVIDENZ', phase: 'VOR_COMMIT', sqlstate: 'JT003' }))
    }

    const vorher = klonen(welt)
    try {
      const bekannt = welt.ereignisse.get(eingabe.ereignisId)
      if (bekannt) {
        if (identitaetHashBilden(bekannt.identitaet) !== bekannt.ereignisIdentitaet) {
          werfen(persistenzFehlerErzeugen({ code: 'EVIDENZ', phase: 'VOR_COMMIT', sqlstate: 'JT003' }))
        }
        if (
          bekannt.ereignisIdentitaet !== eingabe.ereignisIdentitaet
          || !identitaetGleich(bekannt.identitaet, eingabe.identitaet)
        ) {
          werfen(persistenzFehlerErzeugen({ code: 'WIDERSPRUCH', phase: 'VOR_COMMIT', sqlstate: 'JT001' }))
        }
        if (bekannt.ausgang === 'VERARBEITET') {
          if (!eingabe.kunde || !eingabe.abo) {
            werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
          }
          const bindung = identitaetLesen({ kunde: eingabe.kunde, abo: eingabe.abo })
          const stand = welt.staende.get(eingabe.abo)
          if (!bindung || !stand || stand.konto !== bindung.konto || bekannt.konto !== bindung.konto) {
            werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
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
        if (eingabe.status !== null || eingabe.gueltigAb !== null || eingabe.gueltigBis !== null || eingabe.anbieterStand !== null) {
          werfen(persistenzFehlerErzeugen({ code: 'EVIDENZ', phase: 'VOR_COMMIT', sqlstate: 'JT003' }))
        }
        if (optionen.fehlerImEreignisbuch) {
          werfen(persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT' }))
        }
        welt.ereignisse.set(eingabe.ereignisId, {
          ...eingabe,
          ausgang: 'IGNORIERT',
          konto: null,
          uebernahme: null,
        })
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
        werfen(persistenzFehlerErzeugen({ code: 'EVIDENZ', phase: 'VOR_COMMIT', sqlstate: 'JT003' }))
      }
      const bindung = identitaetLesen({ kunde: eingabe.kunde, abo: eingabe.abo })
      if (!bindung) werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
      const kanonisch = welt.staende.get(eingabe.abo)
      if (kanonisch && kanonisch.konto !== bindung.konto) {
        werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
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
      if (optionen.fehlerNachAbo) {
        werfen(persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT' }))
      }
      if (optionen.fehlerImEreignisbuch) {
        werfen(persistenzFehlerErzeugen({ code: 'UNVERAENDERT', phase: 'VOR_COMMIT' }))
      }
      welt.ereignisse.set(eingabe.ereignisId, {
        ...eingabe,
        ausgang: 'VERARBEITET',
        konto: bindung.konto,
        uebernahme,
      })
      return {
        ok: true,
        ausgang: 'VERARBEITET',
        ereignisGeschrieben: true,
        aboGeaendert: uebernahme === 'UEBERNOMMEN' || uebernahme === 'WIDERSPRUCH',
        aboGueltig: aboGueltig(welt.staende.get(eingabe.abo), eingabe.jetztMs),
        uebernahme,
      }
    } catch (fehler) {
      if (fehler && typeof fehler === 'object' && 'code' in fehler && (fehler as PersistenzFehler).code === 'UNBEKANNT') {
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
      if (!welt.aktiv.has(konto)) werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
      const bisherKunde = welt.kunden.get(kunde)
      const bisherKonto = welt.konten.get(konto)
      const bisherAbo = welt.abos.get(abo)
      const kanonisch = welt.staende.get(abo)
      if (bisherKunde && bisherKunde !== konto) werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
      if (bisherKonto && bisherKonto !== kunde) werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
      if (bisherAbo && (bisherAbo.konto !== konto || bisherAbo.kunde !== kunde)) {
        werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
      }
      if (kanonisch && kanonisch.konto !== konto) werfen(persistenzFehlerErzeugen({ code: 'ZUORDNUNG', phase: 'VOR_COMMIT', sqlstate: 'JT002' }))
      welt.kunden.set(kunde, konto)
      welt.konten.set(konto, kunde)
      welt.abos.set(abo, { kunde, konto })
      return bisherKunde && bisherAbo ? 'UNVERAENDERT' : 'GEBUNDEN'
    },
    identitaetLesen,
    fingerabdruckBilden: fingerabdruckLokalBilden,
    dauerhaftVerarbeiten(eingabe, kontext) {
      return mitSperre(async () => {
        if (!sitzungWiederverwendenErlaubt(sitzung)) {
          werfen(persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' }))
        }
        const vorgang = kontext ?? schreibvorgangKontextAnlegen()
        if (!sitzungWiederverwendenErlaubt(sitzung) || !stripeSchreibadapterLauf.beginnen(vorgang)) {
          werfen(persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' }))
        }
        const vorher = klonen(welt)
        let phase: PersistenzFehler['phase'] = 'VOR_COMMIT'
        try {
          if (optionen.nachBeginn) await optionen.nachBeginn()
          const wert = verarbeitenJetzt(eingabe)
          phase = 'COMMIT_GESENDET'
          if (antwortVerloren) {
            antwortVerloren = false
            throw persistenzFehlerErzeugen({ code: 'UNBEKANNT', phase: 'COMMIT_GESENDET' })
          }
          phase = 'NACH_COMMIT'
          stripeSchreibadapterLauf.nachCommitSchliessen(vorgang)
          return wert
        } catch (fehler) {
          if (phase === 'VOR_COMMIT') {
            welt = vorher
            if (!stripeSchreibadapterLauf.rollbackBereitstellen(vorgang)) {
              werfen(stripeSchreibadapterLauf.unbekanntSchliessen(vorgang, sitzung, 'COMMIT_GESENDET', fehler))
            }
            const typisiert = stripeSchreibadapterLauf.nachRollback(fehler, vorgang)
            sitzungNachFehler(sitzung, typisiert)
            throw typisiert
          }
          werfen(stripeSchreibadapterLauf.unbekanntSchliessen(vorgang, sitzung, phase, fehler))
        }
      })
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
    sitzungWiederverwendenErlaubt() {
      return sitzungWiederverwendenErlaubt(sitzung)
    },
    sitzungNeu() {
      sitzung = sitzungAnlegen()
    },
  }
}
