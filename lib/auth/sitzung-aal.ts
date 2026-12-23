// lib/auth/sitzung-aal.ts
//
// Die eine Antwort auf die Frage, ob eine Sitzung den zweiten Faktor noch
// schuldet. Benutzt vom Proxy, von Server Actions und von Route Handlern.
//
// `nextLevel` aus `getAuthenticatorAssuranceLevel()` ist auf dem Server keine
// belastbare Quelle: Ohne JWT-Argument stammen die Faktoren aus dem Cookie, und
// den schreibt der Browser. Die Faktoren kommen deshalb aus `getUser()`, also
// vom Auth-Server. `currentLevel` steht im signierten Token, das derselbe
// `getUser()`-Aufruf gerade geprüft hat.

import { aal2DurchsetzungAktiv } from './mfa-rollout'

export type SitzungAal = 'erfuellt' | 'zweiter_faktor_noetig' | 'unbekannt'

type GeprueftesKonto = { factors?: unknown }

type AalAuth = {
  mfa: {
    getAuthenticatorAssuranceLevel: () => Promise<{
      data: { currentLevel: string | null; currentAuthenticationMethods?: unknown } | null
      error: unknown
    }>
  }
}

export type VerifizierterFaktor = { id: string; factor_type: string; created_at: string }

/** `null` heisst: Die Angabe des Auth-Servers ist unlesbar, nicht „kein Faktor“. */
export function verifizierteFaktoren(konto: GeprueftesKonto): VerifizierterFaktor[] | null {
  // GoTrue lässt das Feld weg, solange ein Konto keinen Faktor hat.
  if (konto.factors === undefined || konto.factors === null) return []
  if (!Array.isArray(konto.factors)) return null
  const gefunden: VerifizierterFaktor[] = []
  for (const eintrag of konto.factors as unknown[]) {
    if (!eintrag || typeof eintrag !== 'object') return null
    const faktor = eintrag as Record<string, unknown>
    if (typeof faktor.status !== 'string') return null
    if (faktor.status !== 'verified') continue
    if (typeof faktor.id !== 'string') return null
    gefunden.push({
      id: faktor.id,
      factor_type: typeof faktor.factor_type === 'string' ? faktor.factor_type : '',
      created_at: typeof faktor.created_at === 'string' ? faktor.created_at : '',
    })
  }
  return gefunden
}

/** `konto` muss aus einem erfolgreichen `getUser()` desselben Clients stammen. */
export async function sitzungAalPruefen(auth: AalAuth, konto: GeprueftesKonto): Promise<SitzungAal> {
  const faktoren = verifizierteFaktoren(konto)
  if (faktoren === null) return 'unbekannt'
  if (faktoren.length === 0) return 'erfuellt'
  try {
    const { data, error } = await auth.mfa.getAuthenticatorAssuranceLevel()
    if (error || !data) return 'unbekannt'
    return data.currentLevel === 'aal2' ? 'erfuellt' : 'zweiter_faktor_noetig'
  } catch {
    return 'unbekannt'
  }
}

/**
 * Zweite Schranke hinter dem Proxy, für Server Actions und Routen unter `/api`.
 * Ob eine Server Action nur über ihren eigenen Pfad erreichbar ist, soll dafür
 * keine Rolle spielen. Unbekannt gilt als
 * nicht bestätigt. Bei ausgeschalteter Durchsetzung findet kein Aufruf statt.
 */
export async function zweiterFaktorFehlt(auth: AalAuth, konto: GeprueftesKonto): Promise<boolean> {
  if (!aal2DurchsetzungAktiv(process.env)) return false
  return (await sitzungAalPruefen(auth, konto)) !== 'erfuellt'
}

/**
 * Dasselbe für Lesewege, die ihre Identität sonst nur an RLS abgeben. Ohne
 * Sitzung liefert RLS nichts, das braucht hier keine Sperre. Ein Auth-Server,
 * der nicht antwortet, gilt dagegen als nicht bestätigt.
 */
export async function leserOhneZweitenFaktor(
  auth: AalAuth & {
    getUser: () => Promise<{ data: { user: GeprueftesKonto | null }; error: { name?: string } | null }>
  },
): Promise<boolean> {
  if (!aal2DurchsetzungAktiv(process.env)) return false
  const { data, error } = await auth.getUser()
  if (error) return error.name !== 'AuthSessionMissingError'
  return data.user !== null && (await zweiterFaktorFehlt(auth, data.user))
}
