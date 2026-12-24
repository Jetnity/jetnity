// lib/abo/ki-anfrage.ts
//
// Wer eine KI-Anfrage stellen darf: Schalter, Fingerabdruck und das Lesen der
// Entscheidung. Entschieden wird in der Datenbank
// (`scripts/db/abo-ki-kontingent-1/install.sql`), aufgerufen in
// `lib/modell/kontingent.ts`. Hier steht keine Zahl: Das Testkontingent kennt nur
// die Datenbank.

import { z } from 'zod'

import { fingerprint } from '@/lib/reiseaenderung/direct/bestaetigung'

/**
 * `PREPARED_DISABLED`: Alles bleibt, wie es vor dem Abo-System war.
 * `BLOCKIERT`: Der Schalter trägt einen unbekannten Wert. Ein Tippfehler darf nicht
 * heissen, dass KI ohne Konto und Kontingent läuft.
 */
export type AboZustand = 'PREPARED_DISABLED' | 'AKTIV' | 'BLOCKIERT'

export function kiAboZustand(wert: string | undefined): AboZustand {
  const gelesen = wert?.trim().toLowerCase() ?? ''
  if (gelesen === '' || gelesen === 'false' || gelesen === '0') return 'PREPARED_DISABLED'
  return gelesen === 'true' || gelesen === '1' ? 'AKTIV' : 'BLOCKIERT'
}

/**
 * Woran die Datenbank eine Wiederholung erkennt. Der Server bildet ihn aus dem
 * geprüften Inhalt; der Browser schickt keine Kennung mit, die sich fälschen liesse.
 */
export function anfrageFingerabdruck(inhalt: readonly (string | number)[]): Promise<string> {
  return fingerprint(JSON.stringify(inhalt))
}

export const KI_NICHT_VERFUEGBAR =
  'KI-Anfragen sind gerade nicht möglich. Du kannst deine Reise wie gewohnt selbst planen.'

const ABLEHNUNGEN = {
  NICHT_FREIGEGEBEN: KI_NICHT_VERFUEGBAR,
  KONTO_ERFORDERLICH:
    'Für KI-Anfragen brauchst du ein Jetnity-Konto. Selbst planen kannst du weiterhin ohne Konto.',
  ABO_ERFORDERLICH:
    'Für weitere KI-Anfragen brauchst du ein Abo. Selbst planen bleibt kostenlos.',
  ABO_UNKLAR:
    'Der Stand deines Abos lässt sich gerade nicht bestätigen. Bitte versuche es später erneut. Selbst planen kannst du weiterhin.',
  WIEDERHOLUNG_ERSCHOEPFT:
    'Diese Anfrage wurde gerade mehrmals gestellt. Bitte formuliere sie anders oder versuche es später erneut.',
} as const

export const KONTO_ERFORDERLICH = ABLEHNUNGEN.KONTO_ERFORDERLICH

const antwortSchema = z.union([
  z.object({ entscheidung: z.literal('ERLAUBT'), nutzung: z.string().uuid(), basis: z.enum(['gratis', 'abo']) }).strict(),
  z.object({
    entscheidung: z.enum(['NICHT_FREIGEGEBEN', 'KONTO_ERFORDERLICH', 'ABO_ERFORDERLICH', 'ABO_UNKLAR', 'WIEDERHOLUNG_ERSCHOEPFT']),
  }).strict(),
])

/** Nur eine vollständig erkannte Zusage ist eine. Alles Unbekannte ist ein Nein. */
export function kiEntscheidungLesen(antwort: unknown): { ok: true; id: string } | { ok: false; meldung: string } {
  const gelesen = antwortSchema.safeParse(antwort)
  if (!gelesen.success) return { ok: false, meldung: KI_NICHT_VERFUEGBAR }
  return gelesen.data.entscheidung === 'ERLAUBT'
    ? { ok: true, id: gelesen.data.nutzung }
    : { ok: false, meldung: ABLEHNUNGEN[gelesen.data.entscheidung] }
}
