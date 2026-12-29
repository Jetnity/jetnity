import 'server-only'

// Kontrollierter serverseitiger Feedabruf. Kein Browserabruf, keine Reise- oder Kontodaten.

import {
  AIRALO_P2_FEED_MAX_BYTES,
  AIRALO_P2_FEED_MAX_REDIRECTS,
  AIRALO_P2_FEED_TIMEOUT_MS,
  airaloP2FeedRedirectZulaessig,
  airaloP2FeedStartZulaessig,
} from '@/lib/providers/airalo-link/quelle'
import { airaloP2FeedLesen, type AiraloP2FeedLesung } from '@/lib/providers/airalo-link/parser'
import {
  airaloP2PreviewEntscheiden,
  airaloP2PreviewUmgebungLesen,
  type AiraloP2PreviewUmgebung,
} from '@/lib/providers/airalo-link/preview-gate'

export type AiraloP2AbrufErgebnis = {
  ok: boolean
  diagnose:
    | 'OK'
    | 'GESCHLOSSEN'
    | 'KONFIGURATION'
    | 'QUELLE'
    | 'WEITERLEITUNG'
    | 'ZEIT'
    | 'GROESSE'
    | 'ANTWORT'
    | AiraloP2FeedLesung['diagnose']
  abrufzeit: string | null
  quelle: 'live' | 'fixture' | null
  feed: AiraloP2FeedLesung | null
  abrufe: number
}

type FetchArt = typeof fetch

let letzteAbrufe = 0

export function airaloP2LetzteAbrufe(): number {
  return letzteAbrufe
}

export function airaloP2AbrufeZuruecksetzen(): void {
  letzteAbrufe = 0
}

async function antwortLesen(antwort: Response): Promise<{ ok: true; text: string } | { ok: false; diagnose: 'GROESSE' | 'ANTWORT' }> {
  const laenge = antwort.headers.get('content-length')
  const reader = antwort.body?.getReader()
  if (!reader) return { ok: false, diagnose: 'ANTWORT' }
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let text = ''
  try {
    if (!laenge || Number(laenge) <= AIRALO_P2_FEED_MAX_BYTES) {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return { ok: true, text: text + decoder.decode() }
        bytes += value.byteLength
        if (bytes > AIRALO_P2_FEED_MAX_BYTES) break
        text += decoder.decode(value, { stream: true })
      }
    }
    return { ok: false, diagnose: 'GROESSE' }
  } finally {
    void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

export async function airaloP2FeedAbrufen(optionen: {
  umgebung?: AiraloP2PreviewUmgebung
  fetchImpl?: FetchArt
  jetzt?: () => Date
} = {}): Promise<AiraloP2AbrufErgebnis> {
  const umgebung = optionen.umgebung ?? airaloP2PreviewUmgebungLesen()
  const entscheid = airaloP2PreviewEntscheiden(umgebung)
  if (!entscheid.offen) {
    return { ok: false, diagnose: 'GESCHLOSSEN', abrufzeit: null, quelle: null, feed: null, abrufe: 0 }
  }

  const start = umgebung.AIRALO_P2_FEED_URL
  if (!start) {
    return { ok: false, diagnose: 'KONFIGURATION', abrufzeit: null, quelle: null, feed: null, abrufe: 0 }
  }
  if (!airaloP2FeedStartZulaessig(start)) {
    return { ok: false, diagnose: 'QUELLE', abrufzeit: null, quelle: null, feed: null, abrufe: 0 }
  }

  const fetchImpl = optionen.fetchImpl ?? fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), AIRALO_P2_FEED_TIMEOUT_MS)
  let aktuell = start
  try {
    for (let i = 0; i <= AIRALO_P2_FEED_MAX_REDIRECTS; i += 1) {
      letzteAbrufe += 1
      const antwort = await fetchImpl(aktuell, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { accept: 'application/xml,text/xml;q=0.9,*/*;q=0.1' },
      })
      if (antwort.status >= 300 && antwort.status < 400) {
        void antwort.body?.cancel()
        const ziel = antwort.headers.get('location')
        if (!ziel) return { ok: false, diagnose: 'WEITERLEITUNG', abrufzeit: null, quelle: null, feed: null, abrufe: letzteAbrufe }
        const absolut = new URL(ziel, aktuell).toString()
        if (!airaloP2FeedRedirectZulaessig(absolut)) {
          return { ok: false, diagnose: 'WEITERLEITUNG', abrufzeit: null, quelle: null, feed: null, abrufe: letzteAbrufe }
        }
        aktuell = absolut
        continue
      }
      if (!antwort.ok) {
        return { ok: false, diagnose: 'ANTWORT', abrufzeit: null, quelle: null, feed: null, abrufe: letzteAbrufe }
      }
      const gelesen = await antwortLesen(antwort)
      if (!gelesen.ok) {
        return { ok: false, diagnose: gelesen.diagnose, abrufzeit: null, quelle: null, feed: null, abrufe: letzteAbrufe }
      }
      const abrufzeit = (optionen.jetzt ?? (() => new Date()))().toISOString()
      const feed = airaloP2FeedLesen(gelesen.text, abrufzeit)
      return {
        ok: feed.diagnose === 'OK',
        diagnose: feed.diagnose,
        abrufzeit,
        quelle: optionen.fetchImpl ? 'fixture' : 'live',
        feed,
        abrufe: letzteAbrufe,
      }
    }
    return { ok: false, diagnose: 'WEITERLEITUNG', abrufzeit: null, quelle: null, feed: null, abrufe: letzteAbrufe }
  } catch (fehler) {
    const zeit = fehler instanceof Error && fehler.name === 'AbortError'
    return { ok: false, diagnose: zeit ? 'ZEIT' : 'ANTWORT', abrufzeit: null, quelle: null, feed: null, abrufe: letzteAbrufe }
  } finally {
    controller.abort()
    clearTimeout(timer)
  }
}
