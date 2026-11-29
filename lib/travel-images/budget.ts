import 'server-only'

import { providerOpsInMemoryCostGuard } from '@/lib/provider-ops'

// Gemeinsames Stundenbudget für jeden Aufruf von api.unsplash.com (Suche, «Download»-Meldung, Wiederholung).
//
// Das Demo-Limit des Anbieters (50 JSON-Aufrufe je Stunde) gilt je Zugangsschlüssel und Anwendung, nicht je Server-
// instanz und nicht je Art des Aufrufs. Ein Zähler im Prozess kennt nur seine eigene Instanz: Vercel startet beliebig
// viele davon. Deshalb gibt es in dieser Datei genau eine Regel: Ohne Reservierung bei einem gemeinsamen, atomaren
// Speicher findet kein Aufruf statt. Wo kein solcher Speicher angeschlossen ist, bleibt Unsplash aus und die Anzeige
// zeigt das neutrale Jetnity-Motiv (fail-closed).
//
// Stand 29.11.2026 (PO-Entscheid Option A, ADR-0258): Der Adapter liegt in
// `budget-datenbank.ts` und ruft `unsplash_budget_reservieren` / `unsplash_budget_sperren`.
// Das SQL-Paket `scripts/db/unsplash-budget-1/` ist vorbereitet und auf keiner gehosteten
// Datenbank angewendet. Bis zur Installation schlägt der Aufruf fehl und zählt als «nein».

/** Demo-Zugang laut API-Dokumentation: 50 JSON-Aufrufe je Stunde. Bilddateien (images.unsplash.com) zählen nicht. */
export const UNSPLASH_LIMIT_JE_STUNDE = 50
/** Sicherheitsabstand zum Demo-Limit: alle Aufrufe an api.unsplash.com zusammen, nie je Art. */
export const UNSPLASH_GESAMTBUDGET_JE_STUNDE = 40

export type BudgetUrteil = { ok: true } | { ok: false; retryAfterSec: number }

/**
 * Vertrag eines gemeinsamen Speichers. Die Umsetzung (nicht dieser Port) muss garantieren:
 *   - `reservieren` ist atomar über alle Instanzen und zählt genau einen Aufruf im Stundenfenster des Zugangsschlüssels;
 *   - die Uhr gehört dem Speicher, nicht dem Aufrufer;
 *   - jeder Fehler ist ein «nein».
 */
export type GemeinsamesBudget = Readonly<{
  reservieren(): Promise<BudgetUrteil>
  /** Optional: Der Anbieter hat das Limit gemeldet (403, 429 oder fast aufgebraucht); alle Instanzen sollen pausieren. */
  anbieterLimit?(sekunden: number): Promise<void>
}>

const FEHLT: BudgetUrteil = { ok: false, retryAfterSec: 60 }
const PORT_ZEITLIMIT_MS = 2000
const STUNDE_MS = 60 * 60 * 1000
const TAG_MS = 24 * STUNDE_MS

// Der Anschluss hängt an `globalThis` (wie der übrige Zustand): Next.js lädt Seiten und Route-Handler als getrennte
// Einstiege, und alle müssen denselben Port sehen.
const PORT_SCHLUESSEL = Symbol.for('jetnity.travel-images.unsplash.budget')

type PortHalter = { port?: GemeinsamesBudget }

function halter(): PortHalter {
  const g = globalThis as unknown as Record<symbol, PortHalter | undefined>
  return (g[PORT_SCHLUESSEL] ??= {})
}

/**
 * Schliesst einen gemeinsamen Speicher an (oder mit `null` wieder ab). Aufrufer ist ein künftiger Laufzeit-Adapter beim
 * Start des Servers; ohne ihn bleibt Unsplash ausser in der lokalen Entwicklung aus. Tests schliessen einen Doppelgänger an.
 */
export function budgetAnschliessen(port: GemeinsamesBudget | null): void {
  if (port) halter().port = port
  else delete halter().port
}

/** Ob ein gemeinsamer Speicher angeschlossen ist. Sagt nichts darüber, ob er erreichbar ist. */
export function budgetIstAngeschlossen(): boolean {
  return Boolean(halter().port)
}

export type BudgetQuelle = 'gemeinsam' | 'lokal'

/**
 * Ein angeschlossener gemeinsamer Speicher, sonst nur in der lokalen Entwicklung (`next dev`, ein Prozess, ein
 * Entwickler) ein Zähler im Prozess. Der lokale Zähler ist kein Nachweis für Preview oder Production und wird nirgends
 * als globales Budget ausgegeben. Alles andere: `null`, also kein Aufruf.
 */
export function budgetQuelle(umgebung: Readonly<Record<string, string | undefined>>): BudgetQuelle | null {
  if (halter().port) return 'gemeinsam'
  return umgebung.NODE_ENV === 'development' ? 'lokal' : null
}

/** Zähler im Prozess für die lokale Entwicklung: dieselben 40 je Stunde, aber nur für diesen einen Prozess. */
export function lokalesBudgetErzeugen(): GemeinsamesBudget & { leeren(): void } {
  const zaehler = providerOpsInMemoryCostGuard({
    fensterMs: STUNDE_MS,
    anfragenJeFenster: UNSPLASH_GESAMTBUDGET_JE_STUNDE,
    tagMs: TAG_MS,
    anfragenJeTag: 10 * UNSPLASH_GESAMTBUDGET_JE_STUNDE,
  })
  return {
    reservieren: () => zaehler.erlaubt('unsplash:api', () => Date.now()),
    leeren: () => zaehler.leeren(),
  }
}

function urteilLesen(wert: unknown): BudgetUrteil {
  if (!wert || typeof wert !== 'object') return FEHLT
  const v = wert as Record<string, unknown>
  if (v.ok === true) return { ok: true }
  const sekunden = v.retryAfterSec
  if (v.ok === false && typeof sekunden === 'number' && Number.isInteger(sekunden) && sekunden >= 1 && sekunden <= TAG_MS / 1000) {
    return { ok: false, retryAfterSec: sekunden }
  }
  return FEHLT
}

async function mitZeitlimit<T>(arbeit: Promise<T>): Promise<T> {
  let uhr: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      arbeit,
      new Promise<never>((_, nein) => { uhr = setTimeout(() => nein(new Error('Zeitlimit')), PORT_ZEITLIMIT_MS) }),
    ])
  } finally {
    clearTimeout(uhr)
  }
}

/**
 * Reserviert genau einen Aufruf. Fehlender Speicher, Ausnahme, Zeitüberschreitung und jede unlesbare Antwort ergeben «nein»:
 * wer nicht zählen kann, ruft nicht auf.
 */
export async function budgetReservieren(lokal: GemeinsamesBudget, umgebung: Readonly<Record<string, string | undefined>>): Promise<BudgetUrteil> {
  const quelle = budgetQuelle(umgebung)
  const port = quelle === 'gemeinsam' ? halter().port : quelle === 'lokal' ? lokal : undefined
  if (!port) return FEHLT
  try {
    return urteilLesen(await mitZeitlimit(port.reservieren()))
  } catch {
    return FEHLT
  }
}

/**
 * Meldet ein Limit des Anbieters an den gemeinsamen Speicher und wartet auf das Schreiben.
 * `false`, wenn kein Speicher hängt, die Sperre nicht ankommt oder die Antwort ausbleibt.
 * Der Aufruf wirft nie und öffnet nichts: eine fehlgeschlagene Sperre hebt keine Pause auf.
 */
export async function budgetAnbieterLimit(sekunden: number): Promise<boolean> {
  const port = halter().port
  if (!port?.anbieterLimit) return false
  try {
    await mitZeitlimit(port.anbieterLimit(Math.max(1, Math.ceil(sekunden))))
    return true
  } catch {
    return false
  }
}
