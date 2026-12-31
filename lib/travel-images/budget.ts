import 'server-only'

// Gemeinsames Stundenbudget für jeden Aufruf von api.unsplash.com (Suche, «Download»-Meldung, Wiederholung).
//
// Das Demo-Limit des Anbieters (50 JSON-Aufrufe je Stunde) gilt je Zugangsschlüssel und Anwendung, nicht je Server-
// instanz und nicht je Art des Aufrufs. Ein Zähler im Prozess kennt nur seine eigene Instanz: Vercel startet beliebig
// viele davon. Deshalb gibt es in dieser Datei genau eine Regel: Ohne Reservierung bei einem gemeinsamen, atomaren
// Speicher findet kein Aufruf statt. Wo kein solcher Speicher angeschlossen ist, bleibt Unsplash aus und die Anzeige
// zeigt das neutrale Jetnity-Motiv (fail-closed).
//
// Stand 29.11.2026 (PO-Entscheid Option A, ADR-0258, Korrektur ADR-0259 und ADR-0260): Der Adapter liegt in
// `budget-datenbank.ts` und ruft `unsplash_budget_freigeben`, `unsplash_budget_sendung_schliessen`
// und `unsplash_budget_sperren`. Eine Freigabe lässt eine Zeile stehen, bevor der Aufruf hinausgeht.
// Solange sie steht, ist jede weitere Freigabe ein Nein, auch in einem anderen Prozess. Nur eine
// sicher verarbeitete Antwort oder eine erfolgreich geschriebene Limitsperre nimmt sie weg.
// Das SQL-Paket `scripts/db/unsplash-budget-1/` ist vorbereitet und auf keiner gehosteten Datenbank
// angewendet. Bis zur Installation schlägt der Aufruf fehl und zählt als «nein». Ein Zähler im
// Prozess gibt es nicht, auch nicht in `next dev`. Production braucht zusätzlich den Schalter
// `UNSPLASH_PRODUCTION_ENABLED` (ADR-0263). Fehlt er, bleibt auch ein angeschlossener Speicher zu.

/** Demo-Zugang laut API-Dokumentation: 50 JSON-Aufrufe je Stunde. Bilddateien (images.unsplash.com) zählen nicht. */
export const UNSPLASH_LIMIT_JE_STUNDE = 50
/** Sicherheitsabstand zum Demo-Limit: alle Aufrufe an api.unsplash.com zusammen, nie je Art. */
export const UNSPLASH_GESAMTBUDGET_JE_STUNDE = 40

export type BudgetUrteil = { ok: true; kennung: string } | { ok: false; retryAfterSec: number }

/** Kennung einer einzelnen Freigabe. Nur diese Kennung darf dieselbe Sendung wieder schliessen. */
export const SENDUNGS_KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Vertrag eines gemeinsamen Speichers. Die Umsetzung (nicht dieser Port) muss garantieren:
 *   - `reservieren` ist atomar über alle Instanzen und zählt genau einen Aufruf im Stundenfenster des Zugangsschlüssels;
 *   - die Uhr gehört dem Speicher, nicht dem Aufrufer;
 *   - jeder Fehler ist ein «nein».
 */
export type GemeinsamesBudget = Readonly<{
  /**
   * Zählt einen Aufruf und lässt eine offene Sendung im gemeinsamen Speicher stehen.
   * Solange sie steht, ist jede weitere Freigabe ein Nein, auch in einem anderen Prozess.
   * Fehlt die Funktion, gilt das als «nein».
   */
  freigeben(): Promise<BudgetUrteil>
  /**
   * Nimmt nur die Sendung mit dieser Kennung weg, nachdem ihr Antwortkörper vollständig
   * gelesen und verarbeitet wurde. Eine andere oder spätere Sendung bleibt stehen.
   * Ein ausdrückliches Nein ist endgültig unbestätigt. Bei einem Übertragungsfehler
   * darf derselbe Abschluss erneut versucht werden, nie der Anbieteraufruf.
   */
  sendungSchliessen(kennung: string): Promise<void | boolean>
  /**
   * Der Anbieter hat das Limit gemeldet. Die Limitsperre gilt für alle.
   * Entfernt wird nur die Sendung mit dieser Kennung.
   */
  anbieterLimit?(sekunden: number, kennung: string): Promise<void>
}>

// Eine bestätigte Kennung bleibt an genau den Port gebunden, der sie vergeben hat.
// Weder ein späterer Anschluss noch eine Wiederholung darf das Ziel wechseln.
export type SendungsKennung = Readonly<{ wert: string; port: GemeinsamesBudget }>
type Freigabe = { ok: true; kennung: SendungsKennung } | { ok: false; grund: 'gesperrt' | 'unklar' }
const GESPERRT = { ok: false, grund: 'gesperrt' } as const
const UNKLAR = { ok: false, grund: 'unklar' } as const
const ABSCHLUSS_VERSUCHE = 3
const PORT_ZEITLIMIT_MS = 2000
const TAG_MS = 24 * 60 * 60 * 1000
const SPERRE_VERSUCHE = 3

// Der Anschluss hängt an `globalThis` (wie der übrige Zustand): Next.js lädt Seiten und Route-Handler als getrennte
// Einstiege, und alle müssen denselben Port sehen.
const PORT_SCHLUESSEL = Symbol.for('jetnity.travel-images.unsplash.budget')

/** Umgebung und Projekt, an die ein Datenbank-Port gebunden wurde. */
export type BudgetBindung = {
  readonly umgebung: 'development' | 'production'
  readonly projekt: string
  readonly origin: string
}

type PortHalter = {
  port?: GemeinsamesBudget
  geschlossen?: boolean
  datenbank?: boolean
  bindung?: BudgetBindung
}

function halter(): PortHalter {
  const g = globalThis as unknown as Record<symbol, PortHalter | undefined>
  return (g[PORT_SCHLUESSEL] ??= {})
}

/**
 * Schliesst einen gemeinsamen Speicher an (oder mit `null` wieder ab). Ohne ihn bleibt Unsplash aus,
 * auch lokal und in Preview. Tests schliessen einen Doppelgänger an. Ein neuer Anschluss hebt eine
 * zuvor festgehaltene Sperre dieser Prozesskopie auf; der Speicher selbst bleibt, wie er ist.
 */
export function budgetAnschliessen(
  port: GemeinsamesBudget | null,
  art: 'datenbank' | 'andere' = 'andere',
  bindung?: BudgetBindung,
): void {
  const stand = halter()
  stand.geschlossen = false
  stand.datenbank = art === 'datenbank' && port !== null
  if (art === 'datenbank' && port && bindung) stand.bindung = bindung
  else delete stand.bindung
  if (port) stand.port = port
  else delete stand.port
}

/**
 * Trennt eine vom Datenbank-Adapter angeschlossene Verbindung.
 * Ein Testdoppelgänger bleibt: er ist keine Postgres-Verbindung.
 * Eine ungültige Umgebung ruft das auf, bevor irgendetwas gesendet wird.
 */
export function budgetDatenbankTrennen(): void {
  if (!halter().datenbank) return
  budgetAnschliessen(null)
}

/** Ob ein gemeinsamer Speicher angeschlossen ist. Sagt nichts darüber, ob er erreichbar ist. */
export function budgetIstAngeschlossen(): boolean {
  return Boolean(halter().port)
}

/** Ob der angeschlossene Port der Datenbank-Adapter ist. Ein Testdoppelgänger ohne diese Art zählt nicht. */
export function budgetIstDatenbank(): boolean {
  return halter().datenbank === true && Boolean(halter().port)
}

/** Ob der Datenbank-Port genau zu dieser Umgebung, diesem Projekt und diesem Origin gehört. */
export function budgetBindungPasst(erwartet: BudgetBindung): boolean {
  const stand = halter()
  if (!stand.datenbank || !stand.port || !stand.bindung) return false
  return stand.bindung.umgebung === erwartet.umgebung
    && stand.bindung.projekt === erwartet.projekt
    && stand.bindung.origin === erwartet.origin
}

export type BudgetQuelle = 'gemeinsam'

/**
 * Ein angeschlossener gemeinsamer Speicher, sonst `null` und kein Aufruf.
 * `umgebung` bleibt im Vertrag, damit Aufrufer nicht raten: sie ändert die Quelle nicht.
 * Ein Zähler im Prozess ist kein Ersatz, auch nicht bei `NODE_ENV=development`.
 */
export function budgetQuelle(umgebung: Readonly<Record<string, string | undefined>>): BudgetQuelle | null {
  void umgebung
  if (halter().port) return 'gemeinsam'
  return null
}

function urteilLesen(wert: unknown, port: GemeinsamesBudget): Freigabe {
  if (!wert || typeof wert !== 'object') return UNKLAR
  const v = wert as Record<string, unknown>
  if (v.ok === true && typeof v.kennung === 'string' && SENDUNGS_KENNUNG.test(v.kennung)) {
    return { ok: true, kennung: { wert: v.kennung, port } }
  }
  const sekunden = v.retryAfterSec
  if (v.ok === false && typeof sekunden === 'number' && Number.isInteger(sekunden) && sekunden >= 1 && sekunden <= TAG_MS / 1000) {
    return GESPERRT
  }
  return UNKLAR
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
 * Gibt genau einen Aufruf frei und verlangt, dass der Speicher dabei eine offene Sendung festhält.
 * Fehlender Speicher, festgehaltene Sperre, schon offene Sendung, Ausnahme, Zeitüberschreitung
 * und jede unlesbare Antwort ergeben «nein»: wer das nicht festhalten kann, ruft nicht auf.
 */
export async function budgetFreigeben(umgebung: Readonly<Record<string, string | undefined>>): Promise<Freigabe> {
  if (halter().geschlossen || budgetQuelle(umgebung) !== 'gemeinsam') return GESPERRT
  const port = halter().port
  if (!port) return GESPERRT
  try {
    return urteilLesen(await mitZeitlimit(port.freigeben()), port)
  } catch {
    // Der Speicher kann bereits geschrieben haben. Weder erneut freigeben noch eine Kennung erraten.
    return UNKLAR
  }
}

/**
 * Schliesst eine offene Sendung, nachdem die Anbieterantwort verarbeitet wurde.
 * Nur bei ausgebliebener Bestätigung die gleiche Operation begrenzt wiederholen.
 * Ein ausdrückliches Nein kann auch eine bereits gelöschte Sendung bedeuten.
 * Es ist weder ein Erfolgsnachweis noch ein Grund, eine neue Sendung zu öffnen.
 */
export async function budgetSendungSchliessen({ wert, port }: SendungsKennung): Promise<boolean> {
  if (!SENDUNGS_KENNUNG.test(wert)) return false
  for (let versuch = 0; versuch < ABSCHLUSS_VERSUCHE; versuch += 1) {
    try {
      // Bestehende Ports bestätigen durch fehlerfreien Abschluss, der RPC-Port explizit.
      const antwort = await mitZeitlimit(port.sendungSchliessen(wert))
      return antwort === true || antwort === undefined
    } catch {
      // Keine neue Freigabe, kein neuer Anbieteraufruf.
    }
  }
  return false
}

/**
 * Meldet ein Limit des Anbieters an den gemeinsamen Speicher und wartet auf das Schreiben.
 * Zuerst hält diese Prozesskopie jede weitere Anfrage an. Nur ein erfolgreiches Schreiben hebt das wieder auf;
 * die Limitsperre im Speicher bleibt dann in Kraft und nimmt die offene Sendung in derselben
 * Transaktion mit. `false`, wenn kein Speicher hängt, die Sperre nach wiederholtem Versuch nicht
 * ankommt oder die Antwort ausbleibt. Die offene Sendung bleibt dann für jeden Prozess zu.
 * Der Aufruf wirft nie und öffnet nichts.
 */
export async function budgetAnbieterLimit(sekunden: number, { wert, port }: SendungsKennung): Promise<boolean> {
  const stand = halter()
  if (stand.port === port) stand.geschlossen = true
  if (!port.anbieterLimit || !SENDUNGS_KENNUNG.test(wert)) return false
  const frist = Math.max(1, Math.ceil(sekunden))
  for (let versuch = 0; versuch < SPERRE_VERSUCHE; versuch += 1) {
    try {
      await mitZeitlimit(port.anbieterLimit(frist, wert))
      if (stand.port === port) stand.geschlossen = false
      return true
    } catch {
      // Nächster Versuch. Die Prozesskopie bleibt zu, bis ein Schreiben gelingt.
    }
  }
  return false
}
