// lib/auth/wiederherstellung-dienst.ts
//
// Cookie-loser Dienstzugang nur für die fünf Wiederherstellungs-RPCs und das
// Lesen und Entfernen der MFA-Faktoren genau eines Kontos. Die Kontokennung
// kommt immer aus `auth.getUser()` des Aufrufers, nie aus der Anfrage.
//
// Die RPCs stammen aus scripts/db/mfa-wiederherstellung-1/install.sql und stehen
// nicht in den generierten Typen, solange das Paket nicht installiert ist.

import 'server-only'

import { createClient } from '@supabase/supabase-js'

import { VERFAHREN } from '@/lib/auth/wiederherstellungscodes'

export type CodeStand =
  | { vorhanden: false }
  | { vorhanden: true; offen: number; gesamt: number; erstelltUm: string }

export type CodeVersuch =
  | { stand: 'keine' }
  | { stand: 'gesperrt'; sekunden: number }
  | { stand: 'offen'; satzId: string; salz: string; erstelltUm: string }

export type WiederherstellungDienst = {
  stand: (konto: string) => Promise<CodeStand>
  ersetzen: (konto: string, salz: string, hashes: string[]) => Promise<CodeStand>
  versuch: (konto: string) => Promise<CodeVersuch>
  einloesen: (konto: string, satzId: string, hash: string) => Promise<boolean>
  loeschen: (konto: string) => Promise<void>
  faktoren: (konto: string) => Promise<{ id: string; status: string }[]>
  faktorEntfernen: (konto: string, faktor: string) => Promise<void>
}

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
  if (typeof wert.offen !== 'number' || typeof wert.gesamt !== 'number' || typeof wert.erstellt_um !== 'string') {
    throw new Error(`wiederherstellung_${vorgang}_unlesbar`)
  }
  return { vorhanden: true, offen: wert.offen, gesamt: wert.gesamt, erstelltUm: wert.erstellt_um }
}

export function wiederherstellungDienst(): WiederherstellungDienst | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const schluessel = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !schluessel) return null
  const client = createClient(url, schluessel, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  return {
    async stand(konto) {
      const { data, error } = await client.rpc('mfa_wiederherstellung_stand', { _user_id: konto })
      pruefen('stand', error)
      return standLesen('stand', data)
    },
    async ersetzen(konto, salz, hashes) {
      const { data, error } = await client.rpc('mfa_wiederherstellung_ersetzen', {
        _user_id: konto,
        _salz: salz,
        _verfahren: VERFAHREN,
        _hashes: hashes,
      })
      pruefen('ersetzen', error)
      return standLesen('ersetzen', data)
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
    async einloesen(konto, satzId, hash) {
      const { data, error } = await client.rpc('mfa_wiederherstellung_einloesen', {
        _user_id: konto,
        _satz_id: satzId,
        _hash: hash,
      })
      pruefen('einloesen', error)
      return objekt('einloesen', data).eingeloest === true
    },
    async loeschen(konto) {
      const { error } = await client.rpc('mfa_wiederherstellung_loeschen', { _user_id: konto })
      pruefen('loeschen', error)
    },
    async faktoren(konto) {
      const { data, error } = await client.auth.admin.mfa.listFactors({ userId: konto })
      if (error) throw new Error(`wiederherstellung_faktoren_${error.code ?? error.status ?? 'unbekannt'}`)
      return (data?.factors ?? []).map((faktor) => ({ id: faktor.id, status: faktor.status }))
    },
    async faktorEntfernen(konto, faktor) {
      const { error } = await client.auth.admin.mfa.deleteFactor({ userId: konto, id: faktor })
      if (error) throw new Error(`wiederherstellung_faktor_${error.code ?? error.status ?? 'unbekannt'}`)
    },
  }
}
