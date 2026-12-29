import { readCmpApi } from '@/lib/privacy/privacybee-cmp/schnappschuss'
import { FLUG_INLINE_P2_RELEASE_AUTHORIZED } from './freigabe'
import { flugWidgetOrigin } from './suche'

export type FlugRahmenPhase =
  | 'laedt'
  | 'bereit'
  | 'langsam'
  | 'fehler'
  | 'hoehe-fehler'
  | 'datenschutz'

export const FLUG_HOEHE_MIN = 80
export const FLUG_HOEHE_MAX = 20000
const HOEHE_WARTE_MS = 8000

/**
 * Travelpayouts embedding is fail-closed. The independent flight release
 * `FLUG_INLINE_P2_RELEASE_AUTHORIZED` must be true, and only a currently valid
 * explicit CMP read may allow the frame. Missing, malformed, inconsistent or
 * revoked CMP state blocks. Purpose mapping stays open for
 * TRAVELPAYOUTS-RELEASE-D0; until then every optional refusal is honored.
 * Query, storage, window flags, hostname and public runtime switches are not
 * read for either gate.
 */
export function flugDatenschutzErlaubt(api: unknown): boolean {
  const read = readCmpApi(api)
  return read.status === 'explicit' && read.optionalSatisfied === true
}

function flugReleaseErlaubt(): boolean {
  return Boolean(FLUG_INLINE_P2_RELEASE_AUTHORIZED)
}

function erlaubt(): boolean {
  return flugReleaseErlaubt() && flugDatenschutzErlaubt(window.PrivacyBee)
}

function objektDaten(data: unknown): data is Record<string, unknown> {
  return Boolean(data) && typeof data === 'object'
}

function gleicheQuelle(
  event: Pick<MessageEvent, 'origin' | 'source' | 'data'>,
  quelle: Window | null,
  origin: string,
): boolean {
  return Boolean(
    quelle &&
      event.source === quelle &&
      event.origin === origin &&
      objektDaten(event.data) &&
      event.data.type === 'jetnity-flight-widget',
  )
}

/** Source AND exact origin are checked; messages never carry flight offers or trip state. */
export function flugRahmenNachricht(
  event: Pick<MessageEvent, 'origin' | 'source' | 'data'>,
  quelle: Window | null,
  origin: string,
): 'bereit' | 'fehler' | null {
  if (!gleicheQuelle(event, quelle, origin) || !objektDaten(event.data))
    return null
  return event.data.status === 'bereit' || event.data.status === 'fehler'
    ? event.data.status
    : null
}

export function flugRahmenHoehe(
  event: Pick<MessageEvent, 'origin' | 'source' | 'data'>,
  quelle: Window | null,
  origin: string,
): { hoehe: number; seq: number } | null {
  if (!gleicheQuelle(event, quelle, origin) || !objektDaten(event.data))
    return null
  const daten = event.data
  if (daten.status !== 'hoehe') return null
  const schluessel = Object.keys(daten)
  if (
    schluessel.length !== 4 ||
    !schluessel.every((key) =>
      key === 'type' || key === 'status' || key === 'hoehe' || key === 'seq',
    )
  )
    return null
  if (
    typeof daten.hoehe !== 'number' ||
    typeof daten.seq !== 'number' ||
    !Number.isInteger(daten.hoehe) ||
    !Number.isInteger(daten.seq) ||
    daten.seq < 1 ||
    daten.hoehe < FLUG_HOEHE_MIN ||
    daten.hoehe > FLUG_HOEHE_MAX
  )
    return null
  return { hoehe: daten.hoehe, seq: daten.seq }
}

/** Otherwise valid height above the contract cap. Must fail closed, never clip. */
export function flugRahmenHoeheUeberlauf(
  event: Pick<MessageEvent, 'origin' | 'source' | 'data'>,
  quelle: Window | null,
  origin: string,
): { hoehe: number; seq: number } | null {
  if (!gleicheQuelle(event, quelle, origin) || !objektDaten(event.data))
    return null
  const daten = event.data
  if (daten.status !== 'hoehe') return null
  const schluessel = Object.keys(daten)
  if (
    schluessel.length !== 4 ||
    !schluessel.every((key) =>
      key === 'type' || key === 'status' || key === 'hoehe' || key === 'seq',
    )
  )
    return null
  if (
    typeof daten.hoehe !== 'number' ||
    typeof daten.seq !== 'number' ||
    !Number.isInteger(daten.hoehe) ||
    !Number.isInteger(daten.seq) ||
    daten.seq < 1 ||
    daten.hoehe <= FLUG_HOEHE_MAX
  )
    return null
  return { hoehe: daten.hoehe, seq: daten.seq }
}

export function flugRahmen(
  host: HTMLElement,
  url: string,
  status: (phase: FlugRahmenPhase) => void,
): () => void {
  let target: URL
  try {
    target = new URL(url)
  } catch {
    status('fehler')
    return () => {}
  }
  if (
    !flugWidgetOrigin(target.origin) ||
    target.origin === window.location.origin ||
    !['/', '/entdecken.html'].includes(target.pathname)
  ) {
    status('fehler')
    return () => {}
  }
  if (!erlaubt()) {
    status('datenschutz')
    return () => {}
  }
  const frame = document.createElement('iframe')
  frame.title = target.pathname === '/entdecken.html' ? 'Flugziel und Orientierungspreise' : 'Flugangebote und Preisvergleich'
  frame.className = 'flug-frame'
  // Separate-origin storage is required by the official widget. No Jetnity account origin.
  frame.setAttribute(
    'sandbox',
    'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms',
  )
  frame.setAttribute('credentialless', '')
  frame.referrerPolicy = 'origin'
  frame.allow =
    "camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'"
  let beendet = false
  let bereitGemeldet = false
  let letzteSeq = 0
  let letzteHoehe = 0
  const timer = setTimeout(() => {
    if (!beendet) status('langsam')
  }, 25000)
  let hoeheTimer = 0
  const stop = () => {
    if (beendet) return
    beendet = true
    clearTimeout(timer)
    if (hoeheTimer) clearTimeout(hoeheTimer)
    window.removeEventListener('message', nachricht)
    window.removeEventListener('focus', pruefen)
    window.removeEventListener('pageshow', pruefen)
    document.removeEventListener('privacybee:ready', pruefen)
    document.removeEventListener('privacybee:consent-changed', pruefen)
    frame.removeEventListener('error', fehler)
    frame.remove()
  }
  const pruefen = () => {
    if (!beendet && !erlaubt()) {
      stop()
      status('datenschutz')
    }
  }
  const fehler = () => {
    if (!beendet) {
      stop()
      status('fehler')
    }
  }
  const hoeheFehler = () => {
    if (beendet) return
    stop()
    status('hoehe-fehler')
  }
  const bereitZeigen = () => {
    if (beendet || letzteHoehe < FLUG_HOEHE_MIN) return
    clearTimeout(timer)
    if (hoeheTimer) {
      clearTimeout(hoeheTimer)
      hoeheTimer = 0
    }
    status('bereit')
  }
  const nachricht = (e: MessageEvent) => {
    if (beendet) return
    const ueberlauf = flugRahmenHoeheUeberlauf(e, frame.contentWindow, target.origin)
    if (ueberlauf) {
      // Same sequence contract as a normal height: stale or duplicate overflow stays inert.
      if (ueberlauf.seq <= letzteSeq) return
      letzteSeq = ueberlauf.seq
      hoeheFehler()
      return
    }
    const hoehe = flugRahmenHoehe(e, frame.contentWindow, target.origin)
    if (hoehe) {
      pruefen()
      if (beendet) return
      if (hoehe.seq <= letzteSeq) return
      letzteSeq = hoehe.seq
      if (hoehe.hoehe === letzteHoehe) {
        if (bereitGemeldet) bereitZeigen()
        return
      }
      // Height is capped by the contract. Unchanged values are ignored, so a
      // viewport-fed measurement cannot grow the frame without bound.
      letzteHoehe = hoehe.hoehe
      frame.style.height = `${hoehe.hoehe}px`
      frame.dataset.flugHoehe = String(hoehe.hoehe)
      if (bereitGemeldet) bereitZeigen()
      return
    }
    const phase = flugRahmenNachricht(e, frame.contentWindow, target.origin)
    if (!phase || beendet) return
    pruefen()
    if (beendet) return
    if (phase === 'fehler') {
      fehler()
      return
    }
    bereitGemeldet = true
    if (letzteHoehe >= FLUG_HOEHE_MIN) {
      bereitZeigen()
      return
    }
    if (!hoeheTimer)
      hoeheTimer = window.setTimeout(() => {
        if (!beendet && letzteHoehe < FLUG_HOEHE_MIN) hoeheFehler()
      }, HOEHE_WARTE_MS)
  }
  window.addEventListener('message', nachricht)
  window.addEventListener('focus', pruefen)
  window.addEventListener('pageshow', pruefen)
  document.addEventListener('privacybee:ready', pruefen)
  document.addEventListener('privacybee:consent-changed', pruefen)
  frame.addEventListener('error', fehler)
  status('laedt')
  if (!erlaubt()) {
    stop()
    status('datenschutz')
    return () => {}
  }
  frame.src = target.href
  host.replaceChildren(frame)
  return stop
}
