// lib/auth/zweiter-faktor-pflicht.ts
//
// Muss diese Anfrage den zweiten Faktor haben? Verbindet den Aktivierungsvertrag
// mit dem Stand der Sitzung. Der Nachweis wird zuletzt gefragt: Gäste, Konten ohne
// 2FA und bestätigte Sitzungen hängen so nie an dieser Abfrage. Relative Importe,
// weil auch proxy.ts sie lädt.

import 'server-only'

import type { Problem } from '../api/datenbank-lesen'
import { mfaRolloutLesen } from './mfa-nachweis'
import { mfaSchalter, type Umgebung } from './mfa-rollout'
import { sitzungAalPruefen, type AalAuth, type GeprueftesKonto } from './sitzung-aal'

/**
 * `NICHT_PRUEFBAR` hält die Durchsetzung. Sonst würde eine Datenbankstörung den
 * zweiten Faktor für alle aufheben. Niemand verliert dadurch dauerhaft etwas:
 * Mit Authenticator-App geht es weiter, Codes brauchen dieselbe Datenbank.
 */
export async function aal2PflichtGilt(umgebung: Umgebung): Promise<boolean> {
  if (!mfaSchalter(umgebung).durchsetzung) return false
  const { durchsetzung } = await mfaRolloutLesen(umgebung)
  return durchsetzung === 'AKTIV' || durchsetzung === 'NICHT_PRUEFBAR'
}

/**
 * Zweite Schranke hinter dem Proxy, für Server Actions und Routen unter `/api`.
 * Ob eine Server Action nur über ihren eigenen Pfad erreichbar ist, soll dafür
 * keine Rolle spielen. Unbekannt gilt als nicht bestätigt.
 */
export async function zweiterFaktorFehlt(auth: AalAuth, konto: GeprueftesKonto): Promise<boolean> {
  if (!mfaSchalter(process.env).durchsetzung) return false
  return (await sitzungAalPruefen(auth, konto)) !== 'erfuellt' && (await aal2PflichtGilt(process.env))
}

/** Antwort eines Lesewegs ohne zweiten Faktor. Nie eine leere Liste: Die wäre eine Aussage über das Konto. */
export const ZWEITER_FAKTOR_OFFEN: Problem = {
  status: 503,
  message: 'Die Anmeldung ist gerade nicht vollständig bestätigt.',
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
  if (!mfaSchalter(process.env).durchsetzung) return false
  const { data, error } = await auth.getUser()
  if (error) return error.name !== 'AuthSessionMissingError' && (await aal2PflichtGilt(process.env))
  return data.user !== null && (await zweiterFaktorFehlt(auth, data.user))
}
