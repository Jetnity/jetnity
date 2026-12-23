// lib/auth/wiederherstellung-ablauf.ts
//
// Entscheidungen hinter /api/auth/wiederherstellungscodes. Der Dienst und die
// Sitzung kommen von aussen, damit jeder Zweig ohne Netz prüfbar ist.
//
// Es geht bewusst nicht über Server Actions: `next dev` protokolliert deren
// Argumente standardmässig, und das Argument wäre hier der Klartext-Code.

import 'server-only'

import { sitzungAalPruefen, verifizierteFaktoren, type VerifizierterFaktor } from '@/lib/auth/sitzung-aal'
import type { CodeStand, WiederherstellungDienst } from '@/lib/auth/wiederherstellung-dienst'
import { codeHashen, codeNormalisieren, codesatzErzeugen } from '@/lib/auth/wiederherstellungscodes'

/** So lange nach einer TOTP-Bestätigung darf ein neuer Codesatz entstehen. */
const FRISCHE_SEKUNDEN = 10 * 60

type SitzungAuth = Parameters<typeof sitzungAalPruefen>[0] & {
  signOut: (options: { scope: 'others' }) => Promise<{ error: unknown }>
}

export type Sitzung = { auth: SitzungAuth; konto: { id: string; factors?: unknown } }

export type Antwort = { status: number; body: Record<string, unknown> }

const fehler = (status: number, code: string, mehr: Record<string, unknown> = {}): Antwort => ({
  status,
  body: { ok: false, code, ...mehr },
})

/**
 * Codes gelten nur zusammen mit einem Faktor, der beim Erzeugen schon da war.
 * Wer die Authenticator-App entfernt und später neu einrichtet, soll nicht
 * unbemerkt mit einem vergessenen alten Codesatz weiterleben.
 */
export function satzPasstZuFaktoren(erstelltUm: string, faktoren: readonly VerifizierterFaktor[]): boolean {
  const satz = Date.parse(erstelltUm)
  return faktoren.some((faktor) => Date.parse(faktor.created_at) <= satz)
}

function totpIstFrisch(methoden: unknown, jetztMs: number): boolean {
  if (!Array.isArray(methoden)) return false
  return methoden.some((eintrag: unknown) => {
    if (!eintrag || typeof eintrag !== 'object') return false
    const { method, timestamp } = eintrag as { method?: unknown; timestamp?: unknown }
    return method === 'totp' && typeof timestamp === 'number' && jetztMs / 1000 - timestamp <= FRISCHE_SEKUNDEN
  })
}

function standKoerper(stand: CodeStand, faktoren: readonly VerifizierterFaktor[]): Record<string, unknown> {
  if (!stand.vorhanden || !satzPasstZuFaktoren(stand.erstelltUm, faktoren)) {
    return { ok: true, stand: 'AKTIV', offen: 0, gesamt: 0, erstelltUm: null }
  }
  return { ok: true, stand: 'AKTIV', offen: stand.offen, gesamt: stand.gesamt, erstelltUm: stand.erstelltUm }
}

/** Vor dem zweiten Faktor verrät die Antwort nur, ob es den Weg überhaupt gibt. */
export async function standLesen(dienst: WiederherstellungDienst, sitzung: Sitzung): Promise<Antwort> {
  const faktoren = verifizierteFaktoren(sitzung.konto)
  if (faktoren === null) return fehler(503, 'ausfall')
  const stand = await dienst.stand(sitzung.konto.id)
  if ((await sitzungAalPruefen(sitzung.auth, sitzung.konto)) !== 'erfuellt') {
    return { status: 200, body: { ok: true, stand: 'AKTIV' } }
  }
  return { status: 200, body: standKoerper(stand, faktoren) }
}

export async function codesErzeugen(
  dienst: WiederherstellungDienst,
  sitzung: Sitzung,
  jetztMs: number = Date.now(),
): Promise<Antwort> {
  const faktoren = verifizierteFaktoren(sitzung.konto)
  if (faktoren === null) return fehler(503, 'ausfall')
  if (faktoren.length === 0) return fehler(409, 'kein_faktor')

  // Eine übernommene AAL2-Sitzung allein darf keinen dauerhaften Zweitschlüssel
  // erzeugen. Deshalb zählt nur eine gerade eben abgegebene TOTP-Bestätigung.
  const { data, error } = await sitzung.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error || !data) return fehler(503, 'ausfall')
  if (data.currentLevel !== 'aal2' || !totpIstFrisch(data.currentAuthenticationMethods, jetztMs)) {
    return fehler(403, 'bestaetigung_noetig')
  }

  const satz = await codesatzErzeugen()
  await dienst.ersetzen(sitzung.konto.id, satz.salz, satz.hashes)
  return { status: 200, body: { ok: true, codes: satz.codes } }
}

/**
 * Löst einen Code ein und nimmt danach den verlorenen zweiten Faktor weg. Eine
 * AAL1-Sitzung selbst auf AAL2 zu heben, kann nur der Auth-Server.
 *
 * Reihenfolge: Erst lesend prüfen, ob Datenbank und Auth-Verwaltung antworten,
 * dann den Code entwerten, dann alle anderen Sitzungen beenden, erst dann die
 * Faktoren entfernen. Sonst würde eine fremde Sitzung, die bisher am zweiten
 * Faktor hängt, mit dem Entfernen freigeschaltet.
 */
export async function codeEinloesen(
  dienst: WiederherstellungDienst,
  sitzung: Sitzung,
  eingabe: unknown,
): Promise<Antwort> {
  const konto = sitzung.konto.id
  const faktoren = verifizierteFaktoren(sitzung.konto)
  if (faktoren === null) return fehler(503, 'ausfall')
  if (faktoren.length === 0) return fehler(409, 'kein_faktor')

  const code = typeof eingabe === 'string' ? codeNormalisieren(eingabe) : null
  if (!code) return fehler(400, 'code_ungueltig')

  const vorher = await dienst.faktoren(konto)
  const versuch = await dienst.versuch(konto)
  if (versuch.stand === 'gesperrt') return fehler(429, 'gesperrt', { sekunden: versuch.sekunden })
  // Nicht verraten, ob das Konto keine Codes hat oder der Code falsch ist.
  if (versuch.stand === 'keine' || !satzPasstZuFaktoren(versuch.erstelltUm, faktoren)) {
    return fehler(400, 'code_ungueltig')
  }
  if (!(await dienst.einloesen(konto, versuch.satzId, await codeHashen(code, versuch.salz)))) {
    return fehler(400, 'code_ungueltig')
  }

  try {
    const { error } = await sitzung.auth.signOut({ scope: 'others' })
    if (error) throw new Error('andere_sitzungen')
    for (const faktor of vorher) await dienst.faktorEntfernen(konto, faktor.id)
  } catch (grund) {
    console.error('[wiederherstellung] nach dem Entwerten abgebrochen:', grund instanceof Error ? grund.message : 'unbekannt')
    return fehler(503, 'abschluss_offen')
  }

  // Übrige Codes gelten ohne Faktor ohnehin nicht mehr (satzPasstZuFaktoren).
  // Ein Fehler beim Aufräumen macht die Wiederherstellung nicht ungültig.
  await dienst.loeschen(konto).catch(() => {
    console.error('[wiederherstellung] alter Codesatz blieb liegen')
  })
  return { status: 200, body: { ok: true } }
}
