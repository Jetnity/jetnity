// lib/auth/mfa-rollout.ts
//
// Aktivierungsvertrag für Wiederherstellungscodes und serverseitige
// AAL2-Durchsetzung. Ablauf: docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md
//
// Beide Schalter sind standardmässig aus. Die Durchsetzung wirkt nie allein:
// Ohne aktive Wiederherstellungscodes meldet der Vertrag BLOCKIERT und verhält
// sich wie ausgeschaltet, damit niemand ohne Ausweg vor der Prüfung steht.

type Umgebung = Readonly<Record<string, string | undefined>>

export type MfaRollout = {
  wiederherstellung: 'PREPARED_DISABLED' | 'BLOCKIERT' | 'AKTIV'
  durchsetzung: 'PREPARED_DISABLED' | 'BLOCKIERT' | 'AKTIV'
}

function an(wert: string | undefined): boolean {
  const gelesen = wert?.trim().toLowerCase()
  return gelesen === 'true' || gelesen === '1'
}

export function mfaRollout(umgebung: Umgebung): MfaRollout {
  const dienstMoeglich =
    !!umgebung.NEXT_PUBLIC_SUPABASE_URL?.trim() && !!umgebung.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const wiederherstellung = !an(umgebung.JETNITY_MFA_RECOVERY_CODES)
    ? 'PREPARED_DISABLED'
    : dienstMoeglich
      ? 'AKTIV'
      : 'BLOCKIERT'
  const durchsetzung = !an(umgebung.JETNITY_MFA_AAL2_ENFORCEMENT)
    ? 'PREPARED_DISABLED'
    : wiederherstellung === 'AKTIV'
      ? 'AKTIV'
      : 'BLOCKIERT'
  return { wiederherstellung, durchsetzung }
}

export function wiederherstellungAktiv(umgebung: Umgebung): boolean {
  return mfaRollout(umgebung).wiederherstellung === 'AKTIV'
}

export function aal2DurchsetzungAktiv(umgebung: Umgebung): boolean {
  return mfaRollout(umgebung).durchsetzung === 'AKTIV'
}
