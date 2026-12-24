// lib/auth/mfa-nachweis.ts
//
// Liest den Nachweis zu lib/auth/mfa-rollout.ts aus der Datenbank. Relative
// Importe, weil auch proxy.ts diese Datei lädt.

import 'server-only'

import { createClient } from '@supabase/supabase-js'

import { MFA_VERTRAG, mfaRollout, mfaSchalter, type MfaNachweis, type MfaRollout, type Umgebung } from './mfa-rollout'

const FRIST_MS = 3_000
/** So lange wirkt eine Änderung in der Datenbank höchstens verzögert. */
const GELESEN_MS = 30_000
const UNLESBAR_MS = 5_000

const NICHT_PRUEFBAR: MfaNachweis = { installation: 'NICHT_PRUEFBAR', freigabe: false }

/**
 * Nur PGRST202 belegt, dass nichts installiert ist. Jeder andere Fehler, auch eine
 * halb entfernte Installation, ist eine fehlende Antwort und keine Aussage.
 */
function nachweisAusAntwort(data: unknown, error: { code?: string } | null): MfaNachweis {
  if (error) return error.code === 'PGRST202' ? { installation: 'NICHT_INSTALLIERT', freigabe: false } : NICHT_PRUEFBAR
  if (!data || typeof data !== 'object') return NICHT_PRUEFBAR
  const { vertrag, abweichungen, freigabe } = data as Record<string, unknown>
  if (typeof vertrag !== 'number' || typeof abweichungen !== 'number' || typeof freigabe !== 'boolean') return NICHT_PRUEFBAR
  return { installation: vertrag === MFA_VERTRAG && abweichungen === 0 ? 'INSTALLIERT' : 'ABWEICHEND', freigabe }
}

async function lesen(url: string, schluessel: string): Promise<MfaNachweis> {
  try {
    const client = createClient(url, schluessel, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    const { data, error } = await client.rpc('mfa_wiederherstellung_vertrag').abortSignal(AbortSignal.timeout(FRIST_MS))
    return nachweisAusAntwort(data, error)
  } catch {
    return NICHT_PRUEFBAR
  }
}

let gemerkt: { url: string; schluessel: string; bis: number; wert: Promise<MfaNachweis> } | null = null

function nachweis(umgebung: Umgebung): Promise<MfaNachweis> {
  const url = umgebung.NEXT_PUBLIC_SUPABASE_URL!.trim()
  const schluessel = umgebung.SUPABASE_SERVICE_ROLE_KEY!.trim()
  if (gemerkt && gemerkt.url === url && gemerkt.schluessel === schluessel && Date.now() < gemerkt.bis) return gemerkt.wert
  const eintrag = { url, schluessel, bis: Date.now() + FRIST_MS + UNLESBAR_MS, wert: lesen(url, schluessel) }
  gemerkt = eintrag
  void eintrag.wert.then((wert) => {
    eintrag.bis = Date.now() + (wert.installation === 'NICHT_PRUEFBAR' ? UNLESBAR_MS : GELESEN_MS)
    const { wiederherstellung, durchsetzung } = mfaRollout(umgebung, wert)
    // Ein gesetzter Schalter ohne Wirkung darf nicht unbemerkt bleiben.
    if (![wiederherstellung, durchsetzung].every((zustand) => zustand === 'AKTIV' || zustand === 'PREPARED_DISABLED')) {
      console.error(
        `[mfa-rollout] Wiederherstellung ${wiederherstellung}, Durchsetzung ${durchsetzung} (Installation ${wert.installation}, Freigabe ${wert.freigabe ? 'ja' : 'nein'})`,
      )
    }
  })
  return eintrag.wert
}

/** Der wirksame Zustand. Bei ausgeschalteten Schaltern ohne Datenbankzugriff. */
export async function mfaRolloutLesen(umgebung: Umgebung): Promise<MfaRollout> {
  return mfaRollout(umgebung, mfaSchalter(umgebung).wiederherstellung ? await nachweis(umgebung) : NICHT_PRUEFBAR)
}

/** Für Verweise in der Oberfläche. Eine Störung zeigt den Weg; die Zielseite erklärt sie. */
export async function wiederherstellungAnbieten(umgebung: Umgebung): Promise<boolean> {
  const { wiederherstellung } = await mfaRolloutLesen(umgebung)
  return wiederherstellung === 'AKTIV' || wiederherstellung === 'NICHT_PRUEFBAR'
}
