// lib/auth/mfa-rollout.ts
//
// Aktivierungsvertrag für Wiederherstellungscodes und serverseitige
// AAL2-Durchsetzung. Ablauf: docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md
//
// Drei getrennte Fragen, drei getrennte Quellen:
// - Aktivierung: Will der Betrieb es? Umgebungsvariablen.
// - Installation: Steht die Wiederherstellung geprüft in der Datenbank? Vertrags-RPC.
// - Freigabe: Wurde die Bereitschaft der Konten geprüft und festgehalten? Dieselbe
//   RPC, geschrieben nur durch scripts/db/mfa-wiederherstellung-1/freigabe.sql.
//
// Einschalten braucht jeden Nachweis. Ausschalten braucht eine Handlung: Eine
// Störung oder Rechteabweichung hebt eine freigegebene Durchsetzung nicht auf.

export type Umgebung = Readonly<Record<string, string | undefined>>

/** Muss zur Zahl in install.sql passen. */
export const MFA_VERTRAG = 1

export type MfaNachweis = {
  installation: 'INSTALLIERT' | 'ABWEICHEND' | 'NICHT_INSTALLIERT' | 'NICHT_PRUEFBAR'
  freigabe: boolean
}

type Zustand = 'PREPARED_DISABLED' | 'BLOCKIERT' | 'NICHT_PRUEFBAR' | 'AKTIV'

export type MfaRollout = { wiederherstellung: Zustand; durchsetzung: Zustand }

function an(wert: string | undefined): boolean {
  const gelesen = wert?.trim().toLowerCase()
  return gelesen === 'true' || gelesen === '1'
}

/**
 * Nur die Aktivierung. `true` heisst: gewollt und konfiguriert, aber noch durch
 * nichts belegt. Dient dazu, bei ausgeschalteten Schaltern nichts abzufragen.
 */
export function mfaSchalter(umgebung: Umgebung): { wiederherstellung: boolean; durchsetzung: boolean } {
  const wiederherstellung =
    an(umgebung.JETNITY_MFA_RECOVERY_CODES) &&
    !!umgebung.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    !!umgebung.SUPABASE_SERVICE_ROLE_KEY?.trim()
  return { wiederherstellung, durchsetzung: wiederherstellung && an(umgebung.JETNITY_MFA_AAL2_ENFORCEMENT) }
}

export function mfaRollout(umgebung: Umgebung, nachweis: MfaNachweis): MfaRollout {
  const schalter = mfaSchalter(umgebung)
  const { installation, freigabe } = nachweis
  return {
    wiederherstellung: !an(umgebung.JETNITY_MFA_RECOVERY_CODES)
      ? 'PREPARED_DISABLED'
      : !schalter.wiederherstellung
        ? 'BLOCKIERT'
        : installation === 'INSTALLIERT'
          ? 'AKTIV'
          : installation === 'NICHT_PRUEFBAR'
            ? 'NICHT_PRUEFBAR'
            : 'BLOCKIERT',
    durchsetzung: !an(umgebung.JETNITY_MFA_AAL2_ENFORCEMENT)
      ? 'PREPARED_DISABLED'
      : !schalter.durchsetzung
        ? 'BLOCKIERT'
        : installation === 'NICHT_PRUEFBAR'
          ? 'NICHT_PRUEFBAR'
          : installation !== 'NICHT_INSTALLIERT' && freigabe
            ? 'AKTIV'
            : 'BLOCKIERT',
  }
}
