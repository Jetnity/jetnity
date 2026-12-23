// HTTP-Hülle der Google-Routenberechnung. Dieselbe JSON-Härtung wie die
// Provider-Suchen: Typ, Grösse, begrenztes Lesen.

import {
  providerOpsBegrenztLesen,
  providerOpsContentLengthUeberschritten,
  providerOpsHttpHeader,
  providerOpsInhaltstypOk,
  providerOpsKoerperLesen,
} from '@/lib/provider-ops'

const ROUTES_WEG_MAX_ANFRAGE_BYTES = 1024

const ZU_GROSS = 'Die Routenanfrage ist zu gross.'
const KEIN_JSON = 'Die Routenanfrage war kein gültiges JSON.'

export function routesWegInhaltstypOk(contentType: string | null): boolean {
  return providerOpsInhaltstypOk(contentType)
}

export function routesWegContentLengthUeberschritten(
  contentLength: string | null,
  maxBytes = ROUTES_WEG_MAX_ANFRAGE_BYTES,
): boolean {
  return providerOpsContentLengthUeberschritten(contentLength, maxBytes)
}

export async function routesWegBegrenztLesen(
  body: ReadableStream<Uint8Array> | null,
  maxBytes = ROUTES_WEG_MAX_ANFRAGE_BYTES,
): Promise<{ ok: true; text: string } | { ok: false; status: 413; message: string }> {
  return providerOpsBegrenztLesen(body, maxBytes, ZU_GROSS)
}

export function routesWegKoerperLesen(
  text: string,
): { ok: true; wert: unknown } | { ok: false; status: 400; message: string } {
  return providerOpsKoerperLesen(text, KEIN_JSON)
}

export function routesWegHttpHeader(
  httpStatus: number,
  retryAfterSec?: number,
): Record<string, string> {
  return providerOpsHttpHeader({
    httpStatus,
    retryAfterSec,
    cacheControl: 'private, no-store',
  })
}
