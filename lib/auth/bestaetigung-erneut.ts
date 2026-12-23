// Erneutes Anfordern der Registrierungs-Bestätigung.
//
// Nutzt den bestehenden Supabase-Auth-Flow `resend({ type: 'signup' })`.
// Öffentliche Antworten bleiben neutral: weder Bestand noch Bestätigungsstand
// eines Kontos werden verraten. Doppelklicks und enge Wiederholungen sind
// clientseitig gesperrt; der Auth-Server behält sein eigenes Rate-Limit.
//
// Sperrzeitvertrag: Die Sperre beginnt, sobald eine Anfrage angenommen wird,
// und gilt `BESTAETIGUNG_ERNEUT_SPERRE_MS` ab diesem Zeitpunkt. Helper und UI
// lesen denselben Restwert. Abgelaufene Einträge werden entfernt.

export const BESTAETIGUNG_ERNEUT_ANTWORT =
  'Wenn zu dieser Adresse eine Bestätigung aussteht, wurde eine neue E-Mail angefordert. Bitte prüfe dein Postfach.'

export const BESTAETIGUNG_ERNEUT_WARTE =
  'Bitte warte kurz, bevor du die Bestätigung erneut anforderst.'

export const BESTAETIGUNG_ERNEUT_NETZ =
  'Die Verbindung ist gerade fehlgeschlagen. Bitte versuche es erneut.'

export const BESTAETIGUNG_ERNEUT_EMAIL =
  'Bitte gib eine gültige E-Mail-Adresse ein.'

export const BESTAETIGUNG_ERNEUT_SPERRE_MS = 60_000

export type BestaetigungErneutAuth = {
  resend: (eingabe: {
    type: 'signup'
    email: string
    options?: { emailRedirectTo?: string }
  }) => Promise<{ error: { message: string } | null }>
}

export type BestaetigungErneutErgebnis =
  | { art: 'neutral'; meldung: typeof BESTAETIGUNG_ERNEUT_ANTWORT }
  | { art: 'warten'; meldung: typeof BESTAETIGUNG_ERNEUT_WARTE }
  | { art: 'netz'; meldung: typeof BESTAETIGUNG_ERNEUT_NETZ }
  | { art: 'ungueltig'; meldung: typeof BESTAETIGUNG_ERNEUT_EMAIL }

const letzteAnfrage = new Map<string, number>()
const laufend = new Set<string>()

function bestaetigungEmailNormalisieren(roh: string): string {
  return roh.trim().toLowerCase()
}

function bestaetigungEmailGueltig(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function sperrenBereinigen(jetzt: number): void {
  for (const [email, start] of letzteAnfrage) {
    if (jetzt - start >= BESTAETIGUNG_ERNEUT_SPERRE_MS) letzteAnfrage.delete(email)
  }
}

/** Rest der gemeinsamen Sperre. 0 heisst: eine neue Anfrage ist erlaubt. */
export function bestaetigungErneutSperreRestMs(
  emailRoh: string,
  jetzt: number = Date.now(),
): number {
  sperrenBereinigen(jetzt)
  const email = bestaetigungEmailNormalisieren(emailRoh)
  if (!email) return 0
  if (laufend.has(email)) return BESTAETIGUNG_ERNEUT_SPERRE_MS
  const start = letzteAnfrage.get(email)
  if (typeof start !== 'number') return 0
  return Math.max(0, BESTAETIGUNG_ERNEUT_SPERRE_MS - (jetzt - start))
}

/** Nur für Tests: Anzahl noch gehaltener Sperreinträge nach Bereinigung. */
export function bestaetigungErneutOffeneSperren(jetzt: number = Date.now()): number {
  sperrenBereinigen(jetzt)
  return letzteAnfrage.size
}

/** Nur für Tests: setzt die In-Memory-Sperren zurück. */
export function bestaetigungErneutZuruecksetzen(): void {
  letzteAnfrage.clear()
  laufend.clear()
}

function netzfehler(meldung: string | undefined): boolean {
  const text = (meldung ?? '').toLowerCase()
  return (
    text.includes('failed to fetch') ||
    text.includes('network') ||
    text.includes('fetch') ||
    text.includes('load failed') ||
    text.includes('timeout')
  )
}

export async function bestaetigungErneutSenden(args: {
  email: string
  origin: string
  next: string
  auth: BestaetigungErneutAuth
  jetzt?: () => number
}): Promise<BestaetigungErneutErgebnis> {
  const email = bestaetigungEmailNormalisieren(args.email)
  if (!bestaetigungEmailGueltig(email)) {
    return { art: 'ungueltig', meldung: BESTAETIGUNG_ERNEUT_EMAIL }
  }

  const jetzt = (args.jetzt ?? Date.now)()
  sperrenBereinigen(jetzt)
  if (laufend.has(email) || bestaetigungErneutSperreRestMs(email, jetzt) > 0) {
    return { art: 'warten', meldung: BESTAETIGUNG_ERNEUT_WARTE }
  }

  laufend.add(email)
  letzteAnfrage.set(email, jetzt)
  try {
    const redirect = `${args.origin}/auth/callback?next=${encodeURIComponent(args.next)}`
    const { error } = await args.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: redirect },
    })
    if (error && netzfehler(error.message)) {
      return { art: 'netz', meldung: BESTAETIGUNG_ERNEUT_NETZ }
    }
    // Erfolg, unbekannte Adresse, bereits bestätigt und fachliche Ablehnung
    // teilen dieselbe öffentliche Antwort.
    return { art: 'neutral', meldung: BESTAETIGUNG_ERNEUT_ANTWORT }
  } catch (fehler) {
    const meldung = fehler instanceof Error ? fehler.message : undefined
    if (netzfehler(meldung) || !meldung) {
      return { art: 'netz', meldung: BESTAETIGUNG_ERNEUT_NETZ }
    }
    return { art: 'neutral', meldung: BESTAETIGUNG_ERNEUT_ANTWORT }
  } finally {
    laufend.delete(email)
    sperrenBereinigen((args.jetzt ?? Date.now)())
  }
}
