// lib/auth/sitzung-aal.ts
//
// Die eine Antwort auf die Frage, ob eine Sitzung den zweiten Faktor noch
// schuldet. Ohne Umgebung und Datenbank, deshalb auch im Browser benutzbar. Ob
// der zweite Faktor Pflicht ist, entscheidet lib/auth/zweiter-faktor-pflicht.ts.
//
// `nextLevel` aus `getAuthenticatorAssuranceLevel()` ist auf dem Server keine
// belastbare Quelle: Ohne JWT-Argument stammen die Faktoren aus dem Cookie, und
// den schreibt der Browser. Die Faktoren kommen deshalb aus `getUser()`, also
// vom Auth-Server. `currentLevel` steht im signierten Token, das derselbe
// `getUser()`-Aufruf gerade geprüft hat.

export type SitzungAal = 'erfuellt' | 'zweiter_faktor_noetig' | 'unbekannt'

export type GeprueftesKonto = { factors?: unknown }

export type AalAuth = {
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
