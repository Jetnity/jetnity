import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { providerOpsIstProduction } from '@/lib/provider-ops'
import {
  budgetAnschliessen,
  budgetIstAngeschlossen,
  type BudgetUrteil,
  type GemeinsamesBudget,
} from '@/lib/travel-images/budget'

// Anschluss des Ports GemeinsamesBudget an die vorbereitete, noch nicht angewendete
// Funktion in scripts/db/unsplash-budget-1/install.sql.
//
// Der Weg ist der bestehende Dienst-Schlüssel (SUPABASE_SERVICE_ROLE_KEY) und die
// bestehende Projekt-URL. Es gibt keine neue Umgebungsvariable und keinen neuen
// Zugang. Angeschlossen wird nur, wenn `VERCEL_ENV` genau `development` ist.
// Production, Preview und ein ungesetztes `next dev` schliessen nichts an:
// ohne gemeinsamen Speicher ruft Unsplash nicht auf.
//
// Die Funktionen stehen nicht im generierten Schema. Ein Aufruf, bevor das Paket
// auf einer Datenbank installiert ist, schlägt fehl und zählt als «nein».

const RPC_ZEITLIMIT_MS = 1500

type Umgebung = Readonly<Record<string, string | undefined>>

export type BudgetRpc = (
  name: 'unsplash_budget_reservieren' | 'unsplash_budget_darf_senden' | 'unsplash_budget_sperren',
  argumente?: { sekunden: number },
) => Promise<unknown>

function urteil(wert: unknown): BudgetUrteil {
  if (!wert || typeof wert !== 'object') throw new Error('budget')
  const v = wert as Record<string, unknown>
  if (v.ok === true) return { ok: true }
  const sekunden = v.retryAfterSec
  if (v.ok === false && typeof sekunden === 'number' && Number.isInteger(sekunden) && sekunden >= 1) {
    return { ok: false, retryAfterSec: sekunden }
  }
  throw new Error('budget')
}

/** Baut den Port aus einem Aufrufer. Der Aufrufer wirft bei Ausfall, Zeitüberschreitung und unlesbarer Antwort. */
function budgetAusRpc(rpc: BudgetRpc): GemeinsamesBudget {
  return {
    async reservieren() {
      return urteil(await rpc('unsplash_budget_reservieren'))
    },
    async darfSenden() {
      return urteil(await rpc('unsplash_budget_darf_senden'))
    },
    async anbieterLimit(sekunden) {
      const antwort = await rpc('unsplash_budget_sperren', { sekunden: Math.max(1, Math.ceil(sekunden)) })
      if (!antwort || typeof antwort !== 'object' || (antwort as { ok?: unknown }).ok !== true) {
        throw new Error('sperre')
      }
    },
  }
}

function clientAus(umgebung: Umgebung): SupabaseClient | null {
  const url = umgebung.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const schluessel = umgebung.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !schluessel) return null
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
      ? client.rpc('unsplash_budget_sperren', { sekunden: argumente?.sekunden ?? 1 })
      : name === 'unsplash_budget_darf_senden'
        ? client.rpc('unsplash_budget_darf_senden')
        : client.rpc('unsplash_budget_reservieren')
    const { data, error } = await anfrage.abortSignal(AbortSignal.timeout(RPC_ZEITLIMIT_MS))
    if (error) throw new Error('budget')
    return data
  })
}

/**
 * Schliesst den Datenbank-Port nur für `VERCEL_ENV=development` an, und nur wenn
 * noch keiner hängt und die bestehende Dienstverbindung vorhanden ist.
 * Production bleibt hart aus. Preview und `next dev` ohne diese Umgebung schliessen nichts an.
 * Ein bereits angeschlossener Port (Tests, Doppelgänger) bleibt.
 */
export function budgetBereitstellen(umgebung: Umgebung): void {
  if (providerOpsIstProduction(umgebung.VERCEL_ENV)) return
  if (!istDevelopment(umgebung)) return
  if (budgetIstAngeschlossen()) return
  const port = budgetAusUmgebung(umgebung)
  if (port) budgetAnschliessen(port)
}
