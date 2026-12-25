// lib/abo/stripe/speicher.ts
//
// Lokales Abbild der kanonischen Übernahme `abo_stand_uebernehmen()`.
// Keine Datenbank, keine zweite Abo-Wahrheit, nur der isolierte Nachweis.

import { aboStandSchema, type AboStand } from '../abo-stand'

export type Uebernahme = 'UEBERNOMMEN' | 'UNVERAENDERT' | 'VERALTET' | 'WIDERSPRUCH'

export type EreignisErgebnis = {
  id: string
  ausgang: 'VERARBEITET' | 'IGNORIERT'
  berechtigt: false | true
}

export class PersistenzFehler extends Error {
  constructor(message = 'Persistenz fehlgeschlagen') {
    super(message)
    this.name = 'PersistenzFehler'
  }
}

export type KanonischerSpeicher = {
  uebernehmen: (stand: AboStand, jetztMs: number) => Uebernahme
  lesen: (anbieter: string, anbieterRef: string) => AboStand | null
  alle: () => AboStand[]
}

export type Ereignisbuch = {
  gelesen: (id: string) => EreignisErgebnis | null
  schreiben: (ergebnis: EreignisErgebnis) => void
}

export type Kontozuordnung = {
  kontoFuerAbo: (anbieterRef: string) => string | null
  kontoFuerKunde: (kunde: string) => string | null
  setzen: (eingabe: { konto: string; anbieterRef?: string; kunde?: string }) => void
}

export function kanonischenSpeicherAnlegen(optionen: { fehlschlag?: boolean } = {}): KanonischerSpeicher {
  const zeilen = new Map<string, AboStand>()
  const schluessel = (anbieter: string, ref: string) => `${anbieter}\0${ref}`

  return {
    uebernehmen(stand, jetztMs) {
      if (optionen.fehlschlag) throw new PersistenzFehler()
      const gelesen = aboStandSchema.parse(stand)
      if (Date.parse(gelesen.anbieterStand) > jetztMs + 5 * 60 * 1000) {
        throw new PersistenzFehler('Der Stand des Anbieters liegt in der Zukunft')
      }

      const key = schluessel(gelesen.anbieter, gelesen.anbieterRef)
      const bisher = zeilen.get(key)
      if (!bisher) {
        zeilen.set(key, gelesen)
        return 'UEBERNOMMEN'
      }
      if (bisher.konto !== gelesen.konto) throw new PersistenzFehler('Dieses Abo gehört zu einem anderen Konto')
      if (Date.parse(gelesen.anbieterStand) < Date.parse(bisher.anbieterStand)) return 'VERALTET'
      if (Date.parse(gelesen.anbieterStand) === Date.parse(bisher.anbieterStand)) {
        if (bisher.status === gelesen.status && bisher.gueltigAb === gelesen.gueltigAb && bisher.gueltigBis === gelesen.gueltigBis) {
          return 'UNVERAENDERT'
        }
        zeilen.set(key, { ...bisher, status: 'unklar' })
        return 'WIDERSPRUCH'
      }
      zeilen.set(key, gelesen)
      return 'UEBERNOMMEN'
    },
    lesen(anbieter, anbieterRef) {
      return zeilen.get(schluessel(anbieter, anbieterRef)) ?? null
    },
    alle() {
      return [...zeilen.values()]
    },
  }
}

export function ereignisbuchAnlegen(optionen: { fehlschlag?: boolean } = {}): Ereignisbuch {
  const zeilen = new Map<string, EreignisErgebnis>()
  return {
    gelesen(id) {
      return zeilen.get(id) ?? null
    },
    schreiben(ergebnis) {
      if (optionen.fehlschlag) throw new PersistenzFehler()
      zeilen.set(ergebnis.id, ergebnis)
    },
  }
}

export function kontozuordnungAnlegen(): Kontozuordnung {
  const abos = new Map<string, string>()
  const kunden = new Map<string, string>()
  return {
    kontoFuerAbo(anbieterRef) {
      return abos.get(anbieterRef) ?? null
    },
    kontoFuerKunde(kunde) {
      return kunden.get(kunde) ?? null
    },
    setzen({ konto, anbieterRef, kunde }) {
      if (anbieterRef) {
        const bisher = abos.get(anbieterRef)
        if (bisher && bisher !== konto) throw new PersistenzFehler('Dieses Abo gehört zu einem anderen Konto')
        abos.set(anbieterRef, konto)
      }
      if (kunde) {
        const bisher = kunden.get(kunde)
        if (bisher && bisher !== konto) throw new PersistenzFehler('Dieser Kunde gehört zu einem anderen Konto')
        kunden.set(kunde, konto)
      }
    },
  }
}
