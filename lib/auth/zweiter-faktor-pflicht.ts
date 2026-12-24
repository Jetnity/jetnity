// lib/auth/zweiter-faktor-pflicht.ts
//
// Muss diese Anfrage den zweiten Faktor haben? Verbindet den Aktivierungsvertrag
// mit dem Stand der Sitzung. Relative Importe, weil auch proxy.ts sie lädt.

import 'server-only'

import type { Problem } from '../api/datenbank-lesen'
import { durchsetzungLesen } from './mfa-nachweis'
import { durchsetzungHaelt, mfaAnker, type Umgebung } from './mfa-rollout'
import { sitzungAalPruefen, type AalAuth, type GeprueftesKonto } from './sitzung-aal'

/**
 * Störungen halten die Durchsetzung, nur ein Beleg schaltet sie aus. Niemand verliert
 * dadurch dauerhaft etwas: Mit Authenticator-App geht es weiter, Codes brauchen
 * dieselbe Datenbank.
 */
export async function aal2PflichtGilt(umgebung: Umgebung): Promise<boolean> {
  return durchsetzungHaelt(await durchsetzungLesen(umgebung))
}

/**
 * Lohnt es sich, die Sitzung überhaupt anzusehen? Mit Anker ja; der Nachweis wird dann
 * erst für Sitzungen gefragt, die den zweiten Faktor schulden. Ohne Anker entscheidet
 * er zuerst, damit vor dem Rollout keine zusätzliche Abfrage beim Auth-Server entsteht.
 */
export async function aal2PflichtMoeglich(umgebung: Umgebung): Promise<boolean> {
  return mfaAnker(umgebung).art !== 'KEINER' || (await aal2PflichtGilt(umgebung))
}

/**
 * Zweite Schranke hinter dem Proxy, für Server Actions und Routen unter `/api`.
 * Ob eine Server Action nur über ihren eigenen Pfad erreichbar ist, soll dafür
 * keine Rolle spielen. Unbekannt gilt als nicht bestätigt.
 */
export async function zweiterFaktorFehlt(auth: AalAuth, konto: GeprueftesKonto): Promise<boolean> {
  if (!(await aal2PflichtMoeglich(process.env))) return false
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
  if (!(await aal2PflichtMoeglich(process.env))) return false
  const { data, error } = await auth.getUser()
  if (error) return error.name !== 'AuthSessionMissingError' && (await aal2PflichtGilt(process.env))
  return data.user !== null && (await zweiterFaktorFehlt(auth, data.user))
}
