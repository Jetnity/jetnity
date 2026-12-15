import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { ENTWICKLUNGS_PROJEKT_REF, PRODUKTIONS_PROJEKT_REF } from '@/lib/account/kontoloeschung-vertrag'
import { supabaseProjektOrigin, unsplashProduktionsTore } from '@/lib/travel-images/produktion'
import {
  budgetAnschliessen,
  budgetBindungPasst,
  budgetDatenbankTrennen,
  budgetIstAngeschlossen,
  budgetIstDatenbank,
  SENDUNGS_KENNUNG,
  type BudgetBindung,
  type BudgetUrteil,
  type GemeinsamesBudget,
} from '@/lib/travel-images/budget'

// Anschluss des Ports GemeinsamesBudget an die vorbereitete, noch nicht angewendete
// Funktion in scripts/db/unsplash-budget-1/install.sql.
//
// Der Weg ist der bestehende Dienst-Schlüssel (SUPABASE_SERVICE_ROLE_KEY) und die
// bestehende Projekt-URL. Neu ist nur der serverseitige Schalter
// `UNSPLASH_PRODUCTION_ENABLED`, standardmässig aus. Development bleibt: Anschluss
// nur bei `VERCEL_ENV=development` und genau dem bekannten DEVELOPMENT-Projekt.
// Production schliesst nur bei genau `VERCEL_ENV=production`, dem Schalter, dem
// Projekt `qscbgcdmivbbnzrcyegn` und einem Dienst-JWT für genau dieses Projekt an.
// Preview schliesst nichts an.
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
      if (!antwort || typeof antwort !== 'object' || !('ok' in antwort) || typeof antwort.ok !== 'boolean') {
        throw new Error('sendung')
      }
      return antwort.ok
    },
    async anbieterLimit(sekunden, kennung) {
      const antwort = await rpc('unsplash_budget_sperren', { sekunden: Math.max(1, Math.ceil(sekunden)), kennung })
      if (!antwort || typeof antwort !== 'object' || (antwort as { ok?: unknown }).ok !== true) {
        throw new Error('sperre')
      }
    },
  }
}

function clientAus(url: string, schluessel: string): SupabaseClient {
  return createClient(url, schluessel, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

function istDevelopment(umgebung: Umgebung): boolean {
  return umgebung.VERCEL_ENV?.trim() === 'development'
}

function budgetAusUmgebung(umgebung: Umgebung, zugang: string | undefined): GemeinsamesBudget | null {
  const url = umgebung.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const schluessel = umgebung.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !schluessel) return null
  const development = istDevelopment(umgebung) && supabaseProjektOrigin(url, ENTWICKLUNGS_PROJEKT_REF)
  if (!development && !unsplashProduktionsTore(umgebung, zugang)) return null
  const client = clientAus(url, schluessel)
  return budgetAusRpc(async (name, argumente) => {
    const anfrage = name === 'unsplash_budget_sperren'
      ? client.rpc('unsplash_budget_sperren', { sekunden: argumente?.sekunden ?? 1, sendungs_kennung: argumente?.kennung })
      : name === 'unsplash_budget_sendung_schliessen'
        ? client.rpc('unsplash_budget_sendung_schliessen', { sendungs_kennung: argumente?.kennung })
        : client.rpc('unsplash_budget_freigeben')
    // Alle Wiederholungen sind an die jeweilige Operation im Budgetmodul gebunden.
    const { data, error } = await anfrage.retry(false).abortSignal(AbortSignal.timeout(RPC_ZEITLIMIT_MS))
    if (error) throw new Error('budget')
    return data
  })
}

/** Der Port gilt nur für genau diese Umgebung und genau dieses Projekt. */
function bindungFuer(umgebung: Umgebung, zugang: string | undefined): BudgetBindung | null {
  const url = umgebung.NEXT_PUBLIC_SUPABASE_URL?.trim()
  if (!url || !umgebung.SUPABASE_SERVICE_ROLE_KEY?.trim()) return null
  if (istDevelopment(umgebung) && supabaseProjektOrigin(url, ENTWICKLUNGS_PROJEKT_REF)) {
    return { umgebung: 'development', projekt: ENTWICKLUNGS_PROJEKT_REF, origin: new URL(url).origin }
  }
  if (unsplashProduktionsTore(umgebung, zugang) && supabaseProjektOrigin(url, PRODUKTIONS_PROJEKT_REF)) {
    return { umgebung: 'production', projekt: PRODUKTIONS_PROJEKT_REF, origin: new URL(url).origin }
  }
  return null
}

/**
 * Development bleibt am bekannten DEVELOPMENT-Origin. Production braucht zusätzlich
 * den Schalter, das Projekt `qscbgcdmivbbnzrcyegn` und einen Dienst-JWT dafür.
 * Preview, `next dev` ohne Development-Umgebung, HTTP, ein fremder Host und ein
 * anderer Port schliessen nichts an. Eine schon angeschlossene Datenbankverbindung
 * wird bei einer ungültigen Umgebung getrennt. Ein Development-Port gilt nicht für
 * Production und wird ersetzt, sobald die Production-Tore offen sind. Ein
 * Testdoppelgänger bleibt.
 */
export function budgetBereitstellen(umgebung: Umgebung, zugang?: string): void {
  const erwartet = bindungFuer(umgebung, zugang)
  if (!erwartet) {
    budgetDatenbankTrennen()
    return
  }
  if (budgetBindungPasst(erwartet)) return
  if (budgetIstDatenbank()) budgetDatenbankTrennen()
  if (budgetIstAngeschlossen()) return
  const port = budgetAusUmgebung(umgebung, zugang)
  if (port) budgetAnschliessen(port, 'datenbank', erwartet)
}
