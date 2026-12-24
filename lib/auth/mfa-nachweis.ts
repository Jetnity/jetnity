// lib/auth/mfa-nachweis.ts
//
// Liest die Nachweise zu lib/auth/mfa-rollout.ts aus der Datenbank. Relative
// Importe, weil auch proxy.ts diese Datei lädt.

import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import {
  MFA_VERTRAG,
  durchsetzungZustand,
  mfaAnker,
  wiederherstellungSchalter,
  wiederherstellungZustand,
  type DurchsetzungZustand,
  type Freigabe,
  type Installation,
  type Umgebung,
  type WiederherstellungZustand,
} from './mfa-rollout'

const FRIST_MS = 3_000
/** So lange wirkt eine Änderung in der Datenbank höchstens verzögert. */
const GELESEN_MS = 30_000
const UNLESBAR_MS = 5_000

type Antwort = { data: unknown; error: { code?: string } | null }

async function abfragen(
  url: string,
  schluessel: string,
  vorgang: (client: SupabaseClient, frist: AbortSignal) => PromiseLike<Antwort>,
): Promise<Antwort> {
  try {
    const client = createClient(url, schluessel, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    return await vorgang(client, AbortSignal.timeout(FRIST_MS))
  } catch {
    return { data: null, error: {} }
  }
}

/**
 * Nur PGRST202 sagt, dass die Funktion fehlt. Jeder andere Fehler, auch eine halb
 * entfernte Installation, ist eine fehlende Antwort und keine Aussage.
 */
function installationAus({ data, error }: Antwort): Installation {
  if (error) return error.code === 'PGRST202' ? 'NICHT_INSTALLIERT' : 'NICHT_PRUEFBAR'
  if (!data || typeof data !== 'object') return 'NICHT_PRUEFBAR'
  const { vertrag, abweichungen } = data as Record<string, unknown>
  if (typeof vertrag !== 'number' || typeof abweichungen !== 'number') return 'NICHT_PRUEFBAR'
  return vertrag === MFA_VERTRAG && abweichungen === 0 ? 'INSTALLIERT' : 'ABWEICHEND'
}

function freigabeAus({ data, error }: Antwort, mitAnker: boolean): Freigabe {
  if (error) return error.code === 'PGRST202' ? 'NICHT_INSTALLIERT' : 'NICHT_PRUEFBAR'
  if (!data || typeof data !== 'object') return 'NICHT_PRUEFBAR'
  const { stand, anker_bekannt: bekannt } = data as Record<string, unknown>
  if (stand === 'freigegeben') return 'FREIGEGEBEN'
  if ((stand !== 'widerrufen' && stand !== 'nie') || (mitAnker && typeof bekannt !== 'boolean')) return 'NICHT_PRUEFBAR'
  // Ein Widerruf zählt nur aus einer Datenbank, die auch die Freigabe kennt. Eine
  // ältere Sicherung kennt vielleicht nur den Widerruf der vorigen.
  if (mitAnker && !bekannt) return 'ANKER_UNBEKANNT'
  return stand === 'widerrufen' ? 'WIDERRUFEN' : 'NIE'
}

/** Gleichzeitige und nahe Anfragen einer Serverinstanz teilen eine Abfrage. */
function gemerkt<T>(unlesbar: T, melden: (umgebung: Umgebung, wert: T) => void) {
  let eintrag: { schluessel: string; bis: number; wert: Promise<T> } | null = null
  return (umgebung: Umgebung, schluessel: string, lesen: () => Promise<T>): Promise<T> => {
    if (eintrag && eintrag.schluessel === schluessel && Date.now() < eintrag.bis) return eintrag.wert
    const neu = { schluessel, bis: Date.now() + FRIST_MS + UNLESBAR_MS, wert: lesen() }
    eintrag = neu
    void neu.wert.then((wert) => {
      neu.bis = Date.now() + (wert === unlesbar ? UNLESBAR_MS : GELESEN_MS)
      melden(umgebung, wert)
    })
    return neu.wert
  }
}

// Was vom Gewollten abweicht, darf nicht unbemerkt bleiben. Nie die Kennung protokollieren.
const installationMerken = gemerkt<Installation>('NICHT_PRUEFBAR', (umgebung, wert) => {
  const zustand = wiederherstellungZustand(umgebung, wert)
  if (zustand !== 'AKTIV') console.error(`[mfa-rollout] Wiederherstellung ${zustand} (Installation ${wert})`)
})
const freigabeMerken = gemerkt<Freigabe>('NICHT_PRUEFBAR', (umgebung, wert) => {
  const zustand = durchsetzungZustand(umgebung, wert)
  const { art } = mfaAnker(umgebung)
  if (zustand === 'PREPARED_DISABLED' || (zustand === 'AKTIV' && art === 'GESETZT')) return
  console.error(`[mfa-rollout] Durchsetzung ${zustand} (Freigabe ${wert}, Anker ${art})`)
})

/** Der wirksame Zustand. Bei ausgeschaltetem Schalter ohne Datenbankzugriff. */
export async function wiederherstellungLesen(umgebung: Umgebung): Promise<WiederherstellungZustand> {
  if (!wiederherstellungSchalter(umgebung)) return wiederherstellungZustand(umgebung, 'NICHT_PRUEFBAR')
  const url = umgebung.NEXT_PUBLIC_SUPABASE_URL!.trim()
  const schluessel = umgebung.SUPABASE_SERVICE_ROLE_KEY!.trim()
  return wiederherstellungZustand(umgebung, await installationMerken(umgebung, `${url} ${schluessel}`, async () =>
    installationAus(await abfragen(url, schluessel, (client, frist) =>
      client.rpc('mfa_wiederherstellung_vertrag').abortSignal(frist)))))
}

/**
 * Fragt immer die Datenbank, auch ohne Anker: Eine verlorene Umgebungsvariable sieht
 * genauso aus wie eine nie gesetzte. Gelesen wird mit dem öffentlichen Schlüssel, ohne
 * den es gar keine Anmeldung gibt. Fehlt nur der Dienstschlüssel, ändert das hier nichts.
 */
export async function durchsetzungLesen(umgebung: Umgebung): Promise<DurchsetzungZustand> {
  const url = umgebung.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const schluessel = umgebung.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !schluessel) return durchsetzungZustand(umgebung, 'NICHT_PRUEFBAR')
  const { kennung } = mfaAnker(umgebung)
  return durchsetzungZustand(umgebung, await freigabeMerken(umgebung, `${url} ${schluessel} ${kennung}`, async () =>
    freigabeAus(await abfragen(url, schluessel, (client, frist) =>
      client.rpc('mfa_aal2_durchsetzung', { _anker: kennung }).abortSignal(frist)), kennung !== null)))
}

/** Für Verweise in der Oberfläche. Eine Störung zeigt den Weg; die Zielseite erklärt sie. */
export async function wiederherstellungAnbieten(umgebung: Umgebung): Promise<boolean> {
  const zustand = await wiederherstellungLesen(umgebung)
  return zustand === 'AKTIV' || zustand === 'NICHT_PRUEFBAR'
}
