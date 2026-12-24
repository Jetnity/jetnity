// lib/auth/wiederherstellung-ablauf.ts
//
// Entscheidungen hinter /api/auth/wiederherstellungscodes. Der Dienst und die
// Sitzung kommen von aussen, damit jeder Zweig ohne Netz prüfbar ist.
//
// Es geht bewusst nicht über Server Actions: `next dev` protokolliert deren
// Argumente standardmässig, und das Argument wäre hier der Klartext-Code.

import 'server-only'

import { sitzungAalPruefen, verifizierteFaktoren, type VerifizierterFaktor } from '@/lib/auth/sitzung-aal'
import type { CodeStand, KontoFaktor, WiederherstellungDienst } from '@/lib/auth/wiederherstellung-dienst'
import { codeHashen, codeNormalisieren, codesatzErzeugen } from '@/lib/auth/wiederherstellungscodes'

/** So lange nach einer TOTP-Bestätigung darf ein neuer Codesatz entstehen. */
const FRISCHE_SEKUNDEN = 10 * 60

type SitzungAuth = Parameters<typeof sitzungAalPruefen>[0] & {
  getSession: () => Promise<{ data: { session: { access_token: string } | null } }>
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
export function satzPasstZuFaktoren(erstelltUm: string, faktoren: readonly Pick<VerifizierterFaktor, 'created_at'>[]): boolean {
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

  const konto = sitzung.konto.id
  const bisher = await dienst.stand(konto)
  const satz = await codesatzErzeugen()
  const neu = await dienst.ersetzen(konto, bisher.vorhanden ? bisher.satzId : null, satz.salz, satz.hashes)
  if (!neu) return fehler(409, 'gleichzeitig_erstellt')

  // Eine Wiederherstellung an anderer Stelle kann den Faktor inzwischen entfernt
  // haben. Diese Codes wären dann wertlos und dürfen nicht als gültig erscheinen.
  const jetzige = (await dienst.faktoren(konto)).filter(({ status }) => status === 'verified')
  if (!satzPasstZuFaktoren(neu.erstelltUm, jetzige)) {
    await dienst.loeschen(konto, neu.satzId)
    return fehler(409, 'kein_faktor')
  }
  return { status: 200, body: { ok: true, codes: satz.codes } }
}

/**
 * Löst einen Code ein und nimmt danach den verlorenen zweiten Faktor weg. Eine
 * AAL1-Sitzung selbst auf AAL2 zu heben, kann nur der Auth-Server.
 *
 * Codes liegen in unserer Datenbank, Faktoren und Sitzungen beim Auth-Server. Dafür
 * gibt es keine gemeinsame Transaktion und wir behaupten auch keine. Stattdessen:
 * 1. Der entwertete Code hält den Beginn fest. Derselbe Code nimmt 24 Stunden lang
 *    wieder auf, und jeder Schritt danach darf beliebig oft laufen.
 * 2. Andere Sitzungen enden bestätigt, bevor ein Faktor fällt. Sonst würde eine
 *    fremde Sitzung, die bisher am zweiten Faktor hängt, damit freigeschaltet.
 * 3. Entfernt wird nur, was vor dem Beginn bestand. Eine später eingerichtete App
 *    gehört nicht zu diesem Verlust.
 * 4. Erfolg meldet nur der danach neu gelesene Stand, nie das Ausbleiben eines Fehlers.
 *
 * Ausnahmen vor Schritt 1 heissen: Ergebnis unbekannt. Derselbe Code bleibt richtig.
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

  // Antwortet die Auth-Verwaltung nicht, soll das keinen Code verbrauchen.
  const vorher = await dienst.faktoren(konto)
  const { data } = await sitzung.auth.getSession()
  if (!data.session) return fehler(401, 'sitzung')

  const versuch = await dienst.versuch(konto)
  if (versuch.stand === 'gesperrt') return fehler(429, 'gesperrt', { sekunden: versuch.sekunden })
  // Nicht verraten, ob das Konto keine Codes hat oder der Code falsch ist.
  if (versuch.stand === 'keine') return fehler(400, 'code_ungueltig')
  // Hat ein erster Durchgang den passenden Faktor schon entfernt, geht nur noch die Wiederaufnahme.
  const neu = satzPasstZuFaktoren(versuch.erstelltUm, faktoren)
  const beginn = await dienst.einloesen(konto, versuch.satzId, await codeHashen(code, versuch.salz), neu)
  if (beginn === null) return fehler(400, 'code_ungueltig')

  const verloren = ({ created_at }: KontoFaktor) => Date.parse(created_at) <= Date.parse(beginn)
  let uebrig: KontoFaktor[]
  try {
    await dienst.andereAbmelden(data.session.access_token)
    for (const faktor of vorher.filter(verloren)) {
      // Schon entfernt, gescheitert oder Antwort verloren: Das entscheidet der neue Stand.
      await dienst.faktorEntfernen(konto, faktor.id).catch(melden)
    }
    uebrig = (await dienst.faktoren(konto)).filter(({ status }) => status === 'verified')
  } catch (grund) {
    melden(grund)
    return fehler(503, 'abschluss_offen')
  }
  if (uebrig.some(verloren)) return fehler(503, 'abschluss_offen')

  // Übrige Codes gelten ohne Faktor ohnehin nicht mehr (satzPasstZuFaktoren).
  // Ein Fehler beim Aufräumen macht die Wiederherstellung nicht ungültig.
  await dienst.loeschen(konto, versuch.satzId).catch(melden)
  return uebrig.length > 0 ? fehler(409, 'faktor_neu') : { status: 200, body: { ok: true } }
}

function melden(grund: unknown): void {
  console.error('[wiederherstellung] nach dem Entwerten:', grund instanceof Error ? grund.message : 'unbekannt')
}
