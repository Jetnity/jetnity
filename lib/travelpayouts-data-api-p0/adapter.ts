import 'server-only'
import { anfrage, auswerten, pruefeAuswahl, reisetage, type Anfrage, type Auswahl, type Ergebnis } from './vertrag'

// Einziger Laufzeiteinstieg. Ohne Transport und ohne Aktivierung per Konfiguration.
export const preisorientierung: (auswahl: Auswahl) => Ergebnis = () => {
  return { status: 'deaktiviert' }
}

// Nur im lokalen Prüfstand. Die Herkunftsbestätigung gehört zur Fixture, nicht zum JSON.
type Probe = { status: number; markt?: string; waehrung?: string; json?: string; retryAfter?: string }
export type Quelle = (anfrage: Anfrage, signal: AbortSignal) => Promise<Probe>
type Treffer = Extract<Ergebnis, { status: 'orientierung' }>
const MINUTE = 60_000
const MAX_VERSUCHE = 6 // rollendes Fenster, inkl. Wiederholung, pro Prüfstand
const MAX_PARALLEL = 2

// HTTP Retry-After (Sekunden oder HTTP-Datum). Ohne klare Frist bleibt die Instanz gesperrt.
function freigabe(ab: number, retryAfter?: string) {
  const wert = retryAfter?.trim()
  if (!wert) return Infinity
  if (/^\d+$/.test(wert)) return ab + Math.max(MINUTE, Number(wert) * 1000)
  const datum = Date.parse(wert)
  return Number.isFinite(datum) && new Date(datum).toUTCString() === wert
    ? Math.max(ab + MINUTE, datum)
    : Infinity
}

export function erstellePruefadapter(katalog: readonly Auswahl[], fixture: Quelle, jetzt = Date.now) {
  // Nur der vorgegebene synthetische Katalog erreicht die Quelle. Schlüssel sind lokale Katalogindizes.
  const daten = structuredClone(katalog)
  const cache = new Map<number, { bis: number; wert: Treffer }>()
  const laeuft = new Map<number, Promise<Ergebnis>>()
  const stopp = new AbortController()
  let beginn: number[] = []
  let gesperrtBis = 0

  function stoppen() {
    stopp.abort()
    cache.clear()
  }

  async function abruf(a: Auswahl, key: number): Promise<Ergebnis> {
    const auftrag = new AbortController()
    const abbruch = () => auftrag.abort()
    stopp.signal.addEventListener('abort', abbruch, { once: true })
    const timer = setTimeout(abbruch, 1500) // Gesamtbudget für beide Versuche
    const beendet = new Promise<null>(resolve => {
      auftrag.signal.addEventListener('abort', () => resolve(null), { once: true })
    })
    try {
      for (let versuch = 0; versuch < 2; versuch++) {
        if (stopp.signal.aborted) return { status: 'deaktiviert' }
        const start = jetzt()
        beginn = beginn.filter(t => t > start - MINUTE)
        if (start < gesperrtBis || beginn.length >= MAX_VERSUCHE) return { status: 'limit' }
        beginn.push(start)
        const aufruf = anfrage(a)
        const probe = await Promise.race([fixture(aufruf, auftrag.signal), beendet])
        if (stopp.signal.aborted) return { status: 'deaktiviert' }
        if (!probe || auftrag.signal.aborted) return { status: 'fehler' }
        if (probe.status === 429 || (probe.status === 503 && probe.retryAfter !== undefined)) {
          gesperrtBis = Math.max(gesperrtBis, freigabe(jetzt(), probe.retryAfter))
          return { status: 'limit' }
        }
        if (versuch === 0 && [502, 503, 504].includes(probe.status)) continue
        if (probe.status !== 200 || probe.markt !== 'CH' || probe.waehrung !== 'CHF' ||
            typeof probe.json !== 'string' || Buffer.byteLength(probe.json) > 65_536) return { status: 'fehler' }
        const stand = jetzt()
        const wert = auswerten(a, JSON.parse(probe.json), stand)
        if (wert.status === 'orientierung') {
          const bis = Math.min(stand + 5 * MINUTE, ...wert.preise.map(p => p.bis))
          if (cache.size >= 32) cache.delete(cache.keys().next().value!)
          cache.set(key, { bis, wert })
        }
        return wert
      }
    } catch {
      // Keine Rohdaten, Netzfehler oder Zugangswerte an den Verbraucher durchreichen.
      if (stopp.signal.aborted) return { status: 'deaktiviert' }
    } finally {
      clearTimeout(timer)
      stopp.signal.removeEventListener('abort', abbruch)
    }
    return { status: 'fehler' }
  }

  async function lesen(eingabe: Auswahl): Promise<Ergebnis> {
    if (stopp.signal.aborted) return { status: 'deaktiviert' }
    const stand = jetzt()
    const a = pruefeAuswahl(eingabe, stand)
    if (!a) return { status: 'ungueltig' }
    const key = daten.findIndex(d => d.von === a.von && d.nach === a.nach && d.hin === a.hin && d.feld === a.feld &&
      (a.art === 'einfach' ? d.art === 'einfach' : d.art === 'retour' && d.rueck === a.rueck))
    if (key < 0) return { status: 'ungueltig' }
    if (stand < gesperrtBis) return { status: 'limit' }
    const alt = cache.get(key)
    if (alt && stand < alt.bis) {
      const tage = reisetage(a, stand)
      if (alt.wert.preise.every(p => p.gefunden <= stand && tage.includes(p.tag))) return structuredClone(alt.wert)
    }
    cache.delete(key)
    let lauf = laeuft.get(key)
    if (!lauf) {
      if (laeuft.size >= MAX_PARALLEL) return { status: 'limit' }
      lauf = abruf(a, key).finally(() => laeuft.delete(key))
      laeuft.set(key, lauf)
    }
    const wert = await lauf
    return stopp.signal.aborted ? { status: 'deaktiviert' } : structuredClone(wert)
  }

  return { lesen, stoppen }
}
