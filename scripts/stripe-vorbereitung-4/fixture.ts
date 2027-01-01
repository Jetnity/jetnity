// Ausschliesslich synthetische Testpreise, Konten, Anbieterantworten und Signaturen.
import 'server-only'
import { randomUUID } from 'node:crypto'
import { type Preisliste } from '@/lib/jetnity-pro/angebot-server'
import { TEST_GEHEIMNIS, stripeAboObjekt, stripeEreignis } from '@/lib/abo/stripe/fixtures'
import { stripeSignaturKopf } from '@/lib/abo/stripe/webhook'
import { applyAdminAal, type AuthenticatorAssuranceLevel } from '@/lib/auth/admin-aal'
import { decideAdminAccess } from '@/lib/auth/admin-access'
import type { Role } from '@/lib/auth/roles'
import { decideAdminAccountStatus } from '@/lib/admin/kontostatus-schutz'
import { adminAnzeige, kontoAnzeige } from '@/lib/jetnity-pro/lesen-server'
import { abrechnung, ereigniseingang, type Anbieter, type Auftrag } from './dienst'
import { lokaleDatenbank } from './postgres'

export const TESTPREISE: Preisliste = {
  monat: { preisKennung: 'price_synthetisch_m', betrag: 123, vergleichsbetrag: null, waehrung: 'CHF',
    steuer: 'inklusive', konditionen: 'Synthetischer Testpreis für einen Monat.' },
  jahr: { preisKennung: 'price_synthetisch_j', betrag: 1234, vergleichsbetrag: 1476, waehrung: 'CHF',
    steuer: 'zuzueglich', konditionen: 'Synthetischer Testpreis für ein Jahr.' },
}

const kennung = () => randomUUID().replaceAll('-', '')
type Snapshot = {
  id: string; customer: string; status: string; cancel_at_period_end: boolean
  current_period_start: number; current_period_end: number; pause_collection: null
  anbieterStand: string; preisKennung: string; intervall: keyof Preisliste
  zahlung: 'bezahlt' | 'offen' | 'unklar'
}

function synthetischerAnbieter() {
  const vorgaenge = new Map<string, Auftrag>()
  const bestaetigt = new Map<string, string>()
  const staende = new Map<string, Snapshot>()
  const portale = new Map<string, Parameters<Anbieter['portal']>[0]>()
  let version = Date.now() - 60_000
  let gelesen = 0
  function aendern(abo: string, teile: Partial<Snapshot>) {
    const bisher = staende.get(abo)
    if (!bisher) throw new Error('Unbekanntes Testabo')
    const stand = { ...bisher, ...teile, anbieterStand: new Date(++version).toISOString() }
    staende.set(abo, stand)
    return stand
  }
  const anbieter: Anbieter = {
    async checkout(auftrag) {
      // Doppelklick desselben Kontos verwendet denselben offenen Vorgang.
      for (const [id, offen] of vorgaenge) {
        if (offen.konto !== auftrag.konto || bestaetigt.has(id)) continue
        if (offen.preis.preisKennung !== auftrag.preis.preisKennung) throw new Error('Offener Vorgang')
        return { vorgang: id, url: 'https://anbieter.invalid/checkout/' + id }
      }
      const vorgang = kennung()
      vorgaenge.set(vorgang, auftrag)
      return { vorgang, url: 'https://anbieter.invalid/checkout/' + vorgang }
    },
    async bestaetigung(vorgang) {
      const auftrag = vorgaenge.get(vorgang)
      const abo = bestaetigt.get(vorgang)
      const stand = abo && staende.get(abo)
      if (!auftrag || !stand) return null
      return {
        status: 'complete', vorgang, konto: auftrag.konto, kunde: stand.customer, abo: stand.id,
        preisKennung: stand.preisKennung, intervall: stand.intervall,
      }
    },
    async portal(auftrag) {
      if (![...staende.values()].some(s => s.customer === auftrag.kunde)) throw new Error()
      const url = 'https://anbieter.invalid/portal/' + kennung()
      portale.set(url, auftrag)
      return url
    },
  }
  function abschliessen(url: string) {
    const id = url.split('/').at(-1)!
    const auftrag = vorgaenge.get(id)
    if (!auftrag || bestaetigt.has(id)) throw new Error('Kein offener Testvorgang')
    const abo = 'sub_' + kennung()
    const beginn = Math.floor(Date.now() / 1000) - 120
    const stand: Snapshot = {
      id: abo, customer: auftrag.kunde ?? 'cus_' + kennung(),
      status: 'active', cancel_at_period_end: false, pause_collection: null,
      current_period_start: beginn, current_period_end: beginn + (auftrag.intervall === 'jahr' ? 365 : 30) * 86400,
      anbieterStand: new Date(++version).toISOString(), zahlung: 'bezahlt',
      preisKennung: auftrag.preis.preisKennung, intervall: auftrag.intervall,
    }
    staende.set(abo, stand)
    bestaetigt.set(id, abo)
    return stand
  }

  function portalBenutzen(url: string, aktion: 'kuendigen' | 'verlaengern' | 'rechnung') {
    const portal = portale.get(url)
    if (!portal || (portal.ziel === 'rechnungen') !== (aktion === 'rechnung')) throw new Error()
    const abos = [...staende.values()].filter(s => s.customer === portal.kunde)
    if (aktion === 'rechnung') return abos.map(s => ({ intervall: s.intervall, zahlung: s.zahlung }))
    const aktiv = abos.filter(s => s.status === 'active')
    if (aktiv.length !== 1) throw new Error()
    return aendern(aktiv[0].id, { cancel_at_period_end: aktion === 'kuendigen' })
  }

  function snapshot(abo: string) {
    const stand = staende.get(abo)
    if (!stand || TESTPREISE[stand.intervall]?.preisKennung !== stand.preisKennung) return null
    return stand
  }

  return {
    anbieter, abschliessen, portalBenutzen, aendern, vorgaenge, portale,
    lesungen: () => gelesen,
    async lesen(abo: string) { gelesen++; return snapshot(abo) },
    details(abo: string, kunde: string) {
      const s = snapshot(abo)
      if (!s || s.customer !== kunde) return null
      return {
        anbieterStand: s.anbieterStand, anbieterRef: s.id, intervall: s.intervall,
        zahlung: s.zahlung, verlaengerung: !s.cancel_at_period_end,
      }
    },
  }
}

export function signieren(roh: string): [string, string] {
  return [roh, stripeSignaturKopf(roh, TEST_GEHEIMNIS, Math.floor(Date.now() / 1000))]
}

export function meldung(stand: Snapshot, typ = 'customer.subscription.updated', id = 'evt_' + kennung()) {
  const objekt = typ.startsWith('invoice.')
    ? { object: 'invoice', id: 'in_synthetisch', subscription: stand.id, customer: stand.customer }
    : stripeAboObjekt({ ...stand })
  return signieren(JSON.stringify({ ...stripeEreignis({ id, type: typ, object: objekt }), created: Math.floor(Date.now() / 1000) }))
}

export function pruefstand() {
  const db = lokaleDatenbank()
  const adapter = synthetischerAnbieter()
  const ports = db.ports(adapter.lesen)
  const webhook = ereigniseingang(ports, TEST_GEHEIMNIS)
  const quelle = db.quelle(adapter.details, webhook.fehler)

  function konto(id: string) {
    const user = { id, is_anonymous: false }
    return {
      ...abrechnung(async () => user, db.zuordnung, adapter.anbieter, TESTPREISE),
      anzeige: () => kontoAnzeige(user, quelle),
    }
  }

  async function admin(rolle: Role, currentLevel: AuthenticatorAssuranceLevel, status = 'active') {
    const user = { id: randomUUID(), email: null }
    const entscheidung = applyAdminAal(decideAdminAccess({
      user, lookup: { status: 'ok', role: rolle }, capability: 'betrieb-lesen', allowlist: new Set(),
    }), { status: 'ok', currentLevel })
    if (!entscheidung.allowed || !decideAdminAccountStatus({ ok: true, status }, entscheidung.grant).allowed) return null
    return adminAnzeige({ user, role: entscheidung.role, grant: entscheidung.grant }, quelle)
  }
  return { db, adapter, ports, webhook, quelle, konto, admin }
}
