// lib/auth/mfa-rollout.ts
//
// Aktivierungsvertrag für Wiederherstellungscodes und serverseitige
// AAL2-Durchsetzung. Ablauf: docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md
//
// Die Durchsetzung hat zwei unabhängige Gedächtnisse:
// - Datenbank: Freigabe und Widerruf, geschrieben nur vom Eigentümer mit
//   freigabe.sql und widerruf.sql. Sie allein schaltet ein und aus.
// - Umgebung: die Kennung der Freigabe als Anker. Sie belegt, dass es eine Freigabe
//   gab, wenn die Datenbank nichts mehr davon weiss.
//
// Aus ist die Durchsetzung nur mit einem Beleg dafür: ausdrücklich widerrufen oder
// belegt nie freigegeben. Fehlende, unlesbare oder widersprüchliche Angaben halten sie.

export type Umgebung = Readonly<Record<string, string | undefined>>

/** Muss zur Zahl in install.sql passen. */
export const MFA_VERTRAG = 1

export type Installation = 'INSTALLIERT' | 'ABWEICHEND' | 'NICHT_INSTALLIERT' | 'NICHT_PRUEFBAR'

/** `ANKER_UNBEKANNT`: Die Datenbank kennt die Freigabe nicht, die in der Umgebung steht. */
export type Freigabe =
  | 'FREIGEGEBEN'
  | 'WIDERRUFEN'
  | 'NIE'
  | 'ANKER_UNBEKANNT'
  | 'NICHT_INSTALLIERT'
  | 'NICHT_PRUEFBAR'

export type WiederherstellungZustand = 'PREPARED_DISABLED' | 'BLOCKIERT' | 'NICHT_PRUEFBAR' | 'AKTIV'

/** `NACHWEIS_VERLOREN` und `NICHT_PRUEFBAR` halten die Pflicht. */
export type DurchsetzungZustand =
  | 'PREPARED_DISABLED'
  | 'BLOCKIERT'
  | 'WIDERRUFEN'
  | 'AKTIV'
  | 'NACHWEIS_VERLOREN'
  | 'NICHT_PRUEFBAR'

/**
 * `GEWOLLT` (`true`, `1`) belegt keine Freigabe: Ein Schalter allein darf nichts
 * durchsetzen. `UNLESBAR` ist eine beschädigte Kennung und zählt als Spur einer Freigabe.
 */
export type Anker =
  | { art: 'KEINER' | 'GEWOLLT' | 'UNLESBAR'; kennung: null }
  | { art: 'GESETZT'; kennung: string }

const KENNUNG = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

const lesen = (wert: string | undefined) => wert?.trim().toLowerCase() ?? ''
const an = (wert: string) => wert === 'true' || wert === '1'

export function mfaAnker(umgebung: Umgebung): Anker {
  const wert = lesen(umgebung.JETNITY_MFA_AAL2_ENFORCEMENT)
  if (KENNUNG.test(wert)) return { art: 'GESETZT', kennung: wert }
  if (an(wert)) return { art: 'GEWOLLT', kennung: null }
  return { art: ['', 'false', '0'].includes(wert) ? 'KEINER' : 'UNLESBAR', kennung: null }
}

/** `true` heisst: gewollt und konfiguriert, aber noch durch nichts belegt. */
export function wiederherstellungSchalter(umgebung: Umgebung): boolean {
  return (
    an(lesen(umgebung.JETNITY_MFA_RECOVERY_CODES)) &&
    !!umgebung.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    !!umgebung.SUPABASE_SERVICE_ROLE_KEY?.trim()
  )
}

export function wiederherstellungZustand(umgebung: Umgebung, installation: Installation): WiederherstellungZustand {
  if (!an(lesen(umgebung.JETNITY_MFA_RECOVERY_CODES))) return 'PREPARED_DISABLED'
  if (!wiederherstellungSchalter(umgebung)) return 'BLOCKIERT'
  if (installation === 'INSTALLIERT') return 'AKTIV'
  return installation === 'NICHT_PRUEFBAR' ? 'NICHT_PRUEFBAR' : 'BLOCKIERT'
}

export function durchsetzungZustand(umgebung: Umgebung, freigabe: Freigabe): DurchsetzungZustand {
  switch (freigabe) {
    case 'FREIGEGEBEN':
      return 'AKTIV'
    case 'WIDERRUFEN':
      // Mit beschädigtem Anker lässt sich nicht prüfen, ob dieser Widerruf seine Freigabe meint.
      return mfaAnker(umgebung).art === 'UNLESBAR' ? 'NACHWEIS_VERLOREN' : 'WIDERRUFEN'
    case 'ANKER_UNBEKANNT':
      return 'NACHWEIS_VERLOREN'
    case 'NIE':
    case 'NICHT_INSTALLIERT': {
      const { art } = mfaAnker(umgebung)
      if (art === 'KEINER') return 'PREPARED_DISABLED'
      return art === 'GEWOLLT' ? 'BLOCKIERT' : 'NACHWEIS_VERLOREN'
    }
    default:
      return 'NICHT_PRUEFBAR'
  }
}

/** Zählt die Zustände auf, die ausschalten. Jeder andere, auch ein künftiger, hält. */
export function durchsetzungHaelt(zustand: DurchsetzungZustand): boolean {
  return zustand !== 'PREPARED_DISABLED' && zustand !== 'BLOCKIERT' && zustand !== 'WIDERRUFEN'
}
