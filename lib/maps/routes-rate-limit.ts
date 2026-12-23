// Lokale In-Memory-Schranke für Google-Routen. S1: gemeinsame Form wie die
// Flugsuche. Das ist kein instanzübergreifendes und kein globales Kostenlimit.
// Ein persistenter Schutzvertrag bräuchte eine eigene Architekturentscheidung.

import { providerOpsInMemoryCostGuard, providerOpsRateKennungAus } from '@/lib/provider-ops'

export const ROUTES_WEG_RATE_GRENZEN = {
  fensterMs: 10 * 60 * 1000,
  suchenJeFenster: 8,
  tagMs: 24 * 60 * 60 * 1000,
  suchenJeTag: 24,
} as const

const guard = providerOpsInMemoryCostGuard({
  fensterMs: ROUTES_WEG_RATE_GRENZEN.fensterMs,
  anfragenJeFenster: ROUTES_WEG_RATE_GRENZEN.suchenJeFenster,
  tagMs: ROUTES_WEG_RATE_GRENZEN.tagMs,
  anfragenJeTag: ROUTES_WEG_RATE_GRENZEN.suchenJeTag,
})

export async function routesWegErlaubt(
  kennung: string,
  uhr?: () => number,
): Promise<{ ok: true } | { ok: false; retryAfterSec: number }> {
  return guard.erlaubt(kennung.trim() || 'unbekannt', uhr)
}

export function routesWegRateLeeren() {
  guard.leeren()
}

export function routesWegRateKennungAus(headers: Headers): string {
  return providerOpsRateKennungAus(headers, 'ip')
}
