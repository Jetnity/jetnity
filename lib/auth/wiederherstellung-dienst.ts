// lib/auth/wiederherstellung-dienst.ts
//
// Cookie-loser Dienstzugang nur für die fünf Wiederherstellungs-RPCs, das Lesen
// und Entfernen der MFA-Faktoren und das Abmelden der übrigen Sitzungen genau eines Kontos. Die Kontokennung
// kommt immer aus `auth.getUser()` des Aufrufers, nie aus der Anfrage.
//
// Die RPCs stammen aus scripts/db/mfa-wiederherstellung-1/install.sql und stehen
// nicht in den generierten Typen, solange das Paket nicht installiert ist.

import 'server-only'

import { createClient } from '@supabase/supabase-js'

import { VERFAHREN } from '@/lib/auth/wiederherstellungscodes'

export type CodeStand =
  | { vorhanden: false }
  | { vorhanden: true; satzId: string; offen: number; gesamt: number; erstelltUm: string }

export type CodeVersuch =
  | { stand: 'keine' }
  | { stand: 'gesperrt'; sekunden: number }
  | { stand: 'offen'; satzId: string; salz: string; erstelltUm: string }

export type KontoFaktor = { id: string; status: string; created_at: string }

export type WiederherstellungDienst = {
  stand: (konto: string) => Promise<CodeStand>
  /** `null`: Inzwischen gilt ein anderer Satz als `erwartet`. Es wurde nichts ersetzt. */
  ersetzen: (konto: string, erwartet: string | null, salz: string, hashes: string[]) => Promise<{ satzId: string; erstelltUm: string } | null>
  versuch: (konto: string) => Promise<CodeVersuch>
  /**
   * Zeitpunkt, zu dem dieser Code entwertet wurde: jetzt oder in den letzten 24
   * Stunden. `null` heisst ungültig. Mit `neu: false` wird nichts entwertet.
   */
  einloesen: (konto: string, satzId: string, hash: string, neu: boolean) => Promise<string | null>
  loeschen: (konto: string, satzId: string) => Promise<void>
  faktoren: (konto: string) => Promise<KontoFaktor[]>
  faktorEntfernen: (konto: string, faktor: string) => Promise<void>
  /** Beendet alle Sitzungen des Kontos ausser der, zu der `token` gehört. */
  andereAbmelden: (token: string) => Promise<void>
}

/** Danach gilt ein Aufruf als gescheitert. Ob er gewirkt hat, ist dann offen. */
const FRIST_MS = 8_000

/** Die Migration ist auf dieser Datenbank nicht installiert. */
export class NichtInstalliert extends Error {
  constructor() {
    super('wiederherstellung_nicht_installiert')
  }
}

type RpcFehler = { code?: string } | null

function pruefen(vorgang: string, fehler: RpcFehler): void {
  if (!fehler) return
  // PGRST202: PostgREST kennt die Funktion nicht. 42883/3F000/42P01: Postgres nicht.
  if (['PGRST202', '42883', '3F000', '42P01'].includes(fehler.code ?? '')) throw new NichtInstalliert()
  throw new Error(`wiederherstellung_${vorgang}_${fehler.code ?? 'unbekannt'}`)
}

function objekt(vorgang: string, wert: unknown): Record<string, unknown> {
  if (!wert || typeof wert !== 'object') throw new Error(`wiederherstellung_${vorgang}_unlesbar`)
  return wert as Record<string, unknown>
}

function standLesen(vorgang: string, roh: unknown): CodeStand {
  const wert = objekt(vorgang, roh)
  if (wert.vorhanden === false) return { vorhanden: false }
  if (
    typeof wert.satz_id !== 'string' || typeof wert.offen !== 'number' || typeof wert.gesamt !== 'number' ||
    typeof wert.erstellt_um !== 'string'
  ) {
    throw new Error(`wiederherstellung_${vorgang}_unlesbar`)
  }
  return { vorhanden: true, satzId: wert.satz_id, offen: wert.offen, gesamt: wert.gesamt, erstelltUm: wert.erstellt_um }
}

export function wiederherstellungDienst(): WiederherstellungDienst | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const schluessel = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !schluessel) return null
  const client = createClient(url, schluessel, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (ziel, optionen) => fetch(ziel, { ...optionen, signal: AbortSignal.timeout(FRIST_MS) }) },
  })

  return {
    async stand(konto) {
      const { data, error } = await client.rpc('mfa_wiederherstellung_stand', { _user_id: konto })
      pruefen('stand', error)
      return standLesen('stand', data)
    },
    async ersetzen(konto, erwartet, salz, hashes) {
      const { data, error } = await client.rpc('mfa_wiederherstellung_ersetzen', {
        _user_id: konto,
        _erwartet: erwartet,
        _salz: salz,
        _verfahren: VERFAHREN,
        _hashes: hashes,
      })
      pruefen('ersetzen', error)
      const wert = objekt('ersetzen', data)
      if (wert.ersetzt === false) return null
      if (typeof wert.satz_id !== 'string' || typeof wert.erstellt_um !== 'string') {
        throw new Error('wiederherstellung_ersetzen_unlesbar')
      }
      return { satzId: wert.satz_id, erstelltUm: wert.erstellt_um }
    },
    async versuch(konto) {
      const { data, error } = await client.rpc('mfa_wiederherstellung_versuch', { _user_id: konto })
      pruefen('versuch', error)
      const wert = objekt('versuch', data)
      if (wert.stand === 'keine') return { stand: 'keine' }
      if (wert.stand === 'gesperrt' && typeof wert.sekunden === 'number') {
        return { stand: 'gesperrt', sekunden: wert.sekunden }
      }
      if (
        wert.stand === 'offen' && wert.verfahren === VERFAHREN && typeof wert.satz_id === 'string' &&
        typeof wert.salz === 'string' && typeof wert.erstellt_um === 'string'
      ) {
        return { stand: 'offen', satzId: wert.satz_id, salz: wert.salz, erstelltUm: wert.erstellt_um }
      }
      throw new Error('wiederherstellung_versuch_unlesbar')
    },
    async einloesen(konto, satzId, hash, neu) {
      const { data, error } = await client.rpc('mfa_wiederherstellung_einloesen', {
        _user_id: konto,
        _satz_id: satzId,
        _hash: hash,
        _neu: neu,
      })
      pruefen('einloesen', error)
      const { beginn } = objekt('einloesen', data)
      if (beginn === null) return null
      if (typeof beginn !== 'string' || Number.isNaN(Date.parse(beginn))) throw new Error('wiederherstellung_einloesen_unlesbar')
      return beginn
    },
    async loeschen(konto, satzId) {
      const { error } = await client.rpc('mfa_wiederherstellung_loeschen', { _user_id: konto, _satz_id: satzId })
      pruefen('loeschen', error)
    },
    async faktoren(konto) {
      const { data, error } = await client.auth.admin.mfa.listFactors({ userId: konto })
      if (error) throw new Error(`wiederherstellung_faktoren_${error.code ?? error.status ?? 'unbekannt'}`)
      // GoTrue antwortet ohne Faktoren mit `null`. Alles andere als eine Liste ist unbekannt.
      const liste: unknown = data?.factors ?? []
      if (!Array.isArray(liste)) throw new Error('wiederherstellung_faktoren_unlesbar')
      return liste.map((faktor: Partial<KontoFaktor> | null) => {
        if (
          typeof faktor?.id !== 'string' || typeof faktor.status !== 'string' ||
          typeof faktor.created_at !== 'string' || Number.isNaN(Date.parse(faktor.created_at))
        ) {
          throw new Error('wiederherstellung_faktoren_unlesbar')
        }
        return { id: faktor.id, status: faktor.status, created_at: faktor.created_at }
      })
    },
    async faktorEntfernen(konto, faktor) {
      const { error } = await client.auth.admin.mfa.deleteFactor({ userId: konto, id: faktor })
      if (error) throw new Error(`wiederherstellung_faktor_${error.code ?? error.status ?? 'unbekannt'}`)
    },
    async andereAbmelden(token) {
      // Nicht `auth.signOut({ scope: 'others' })`: Das meldet 401, 403 und 404 als
      // Erfolg, obwohl der Auth-Server dann keine Sitzung beendet hat.
      const { error } = await client.auth.admin.signOut(token, 'others')
      if (error) throw new Error(`wiederherstellung_sitzungen_${error.code ?? error.status ?? 'unbekannt'}`)
    },
  }
}
