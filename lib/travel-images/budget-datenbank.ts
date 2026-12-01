import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { ENTWICKLUNGS_PROJEKT_REF } from '@/lib/account/kontoloeschung-vertrag'
import { providerOpsIstProduction } from '@/lib/provider-ops'
import {
  budgetAnschliessen,
  budgetDatenbankTrennen,
  budgetIstAngeschlossen,
  SENDUNGS_KENNUNG,
  type BudgetUrteil,
  type GemeinsamesBudget,
} from '@/lib/travel-images/budget'

// Anschluss des Ports GemeinsamesBudget an die vorbereitete, noch nicht angewendete
// Funktion in scripts/db/unsplash-budget-1/install.sql.
//
// Der Weg ist der bestehende Dienst-Schlüssel (SUPABASE_SERVICE_ROLE_KEY) und die
// bestehende Projekt-URL. Es gibt keine neue Umgebungsvariable und keinen neuen
// Zugang. Angeschlossen wird nur, wenn `VERCEL_ENV` genau `development` ist und
// die URL genau das bereits bekannte DEVELOPMENT-Projekt über HTTPS ist.
// Production, Preview, ein ungesetztes `next dev` und jede andere URL schliessen
// nichts an: ohne gemeinsamen Speicher ruft Unsplash nicht auf.
//
// Die Funktionen stehen nicht im generierten Schema. Ein Aufruf, bevor das Paket
// auf einer Datenbank installiert ist, schlägt fehl und zählt als «nein».

const RPC_ZEITLIMIT_MS = 1500

type Umgebung = Readonly<Record<string, string | undefined>>

export type BudgetRpc = (
  name: 'unsplash_budget_freigeben' | 'unsplash_budget_sendung_schliessen' | 'unsplash_budget_sperren',
  argumente?: { sekunden?: number; kennung?: string },
) => Promise<unknown>

function urteil(wert: unknown): BudgetUrteil {
  if (!wert || typeof wert !== 'object') throw new Error('budget')
  const v = wert as Record<string, unknown>
  if (v.ok === true && typeof v.kennung === 'string' && SENDUNGS_KENNUNG.test(v.kennung)) {
    return { ok: true, kennung: v.kennung }
  }
  const sekunden = v.retryAfterSec
  if (v.ok === false && typeof sekunden === 'number' && Number.isInteger(sekunden) && sekunden >= 1) {
    return { ok: false, retryAfterSec: sekunden }
  }
  throw new Error('budget')
}

/** Baut den Port aus einem Aufrufer. Der Aufrufer wirft bei Ausfall, Zeitüberschreitung und unlesbarer Antwort. */
function budgetAusRpc(rpc: BudgetRpc): GemeinsamesBudget {
  return {
    async freigeben() {
      return urteil(await rpc('unsplash_budget_freigeben'))
    },
    async sendungSchliessen(kennung) {
      const antwort = await rpc('unsplash_budget_sendung_schliessen', { kennung })
      if (!antwort || typeof antwort !== 'object' || (antwort as { ok?: unknown }).ok !== true) {
        throw new Error('sendung')
      }
    },
    async anbieterLimit(sekunden, kennung) {
      const antwort = await rpc('unsplash_budget_sperren', { sekunden: Math.max(1, Math.ceil(sekunden)), kennung })
      if (!antwort || typeof antwort !== 'object' || (antwort as { ok?: unknown }).ok !== true) {
        throw new Error('sperre')
      }
    },
  }
}

function istDevelopmentProjekt(roh: string | undefined): boolean {
  if (!roh) return false
  let adresse: URL
  try {
    adresse = new URL(roh.trim())
  } catch {
    return false
  }
  if (adresse.protocol !== 'https:') return false
  if (adresse.port !== '') return false
  if (adresse.username !== '' || adresse.password !== '') return false
  if (adresse.pathname !== '/' && adresse.pathname !== '') return false
  if (adresse.search !== '' || adresse.hash !== '') return false
  return adresse.origin === `https://${ENTWICKLUNGS_PROJEKT_REF}.supabase.co`
}

function clientAus(umgebung: Umgebung): SupabaseClient | null {
  const url = umgebung.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const schluessel = umgebung.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !schluessel || !istDevelopmentProjekt(url)) return null
  return createClient(url, schluessel, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

function istDevelopment(umgebung: Umgebung): boolean {
  return umgebung.VERCEL_ENV?.trim() === 'development'
}

function budgetAusUmgebung(umgebung: Umgebung): GemeinsamesBudget | null {
  if (providerOpsIstProduction(umgebung.VERCEL_ENV) || !istDevelopment(umgebung)) return null
  const client = clientAus(umgebung)
  if (!client) return null
  return budgetAusRpc(async (name, argumente) => {
    const anfrage = name === 'unsplash_budget_sperren'
      ? client.rpc('unsplash_budget_sperren', { sekunden: argumente?.sekunden ?? 1, sendungs_kennung: argumente?.kennung })
      : name === 'unsplash_budget_sendung_schliessen'
        ? client.rpc('unsplash_budget_sendung_schliessen', { sendungs_kennung: argumente?.kennung })
        : client.rpc('unsplash_budget_freigeben')
    const { data, error } = await anfrage.abortSignal(AbortSignal.timeout(RPC_ZEITLIMIT_MS))
    if (error) throw new Error('budget')
    return data
  })
}

function umgebungErlaubt(umgebung: Umgebung): boolean {
  return !providerOpsIstProduction(umgebung.VERCEL_ENV)
    && istDevelopment(umgebung)
    && istDevelopmentProjekt(umgebung.NEXT_PUBLIC_SUPABASE_URL)
}

/**
 * Schliesst den Datenbank-Port nur für `VERCEL_ENV=development` an, und nur wenn
 * der vollständige Origin genau das bekannte DEVELOPMENT-Projekt über HTTPS ohne
 * abweichenden Port ist. Production bleibt hart aus. Preview, `next dev` ohne
 * diese Umgebung, HTTP, ein fremder Host und ein anderer Port schliessen nichts an.
 * Eine schon angeschlossene Datenbankverbindung wird bei einer ungültigen
 * Umgebung getrennt. Ein Testdoppelgänger bleibt.
 */
export function budgetBereitstellen(umgebung: Umgebung): void {
  if (!umgebungErlaubt(umgebung)) {
    budgetDatenbankTrennen()
    return
  }
  if (budgetIstAngeschlossen()) return
  const port = budgetAusUmgebung(umgebung)
  if (port) budgetAnschliessen(port, 'datenbank')
}
