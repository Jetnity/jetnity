// Rückmeldung einer Rollen- oder Statusänderung an die Oberfläche.
//
// Der Server nennt nur einen Code. Datenbanktexte, Konten- oder Rollendaten
// verlassen ihn auf diesem Weg nicht; die Sätze dazu stehen in
// `components/admin/users/user-mutation-copy.ts`.

export const USER_ADMIN_REJECTIONS = [
  /** Notzugang oder keine Rolle mit der Fähigkeit `konten-verwalten`. */
  'write-not-permitted',
  'invalid-input',
  'self',
  /** Die Prüfung des Zielkontos ist ausgefallen. Kein Beleg für ein fehlendes Konto. */
  'target-unreadable',
  'target-missing',
  /** Gespeicherte Rolle oder gespeicherter Status sind nicht bekannt. */
  'target-unknown',
  'rank',
  /** Das Konto sieht nicht mehr so aus, wie es angezeigt wurde. */
  'stale',
  'no-change',
  /** Der Schreibvorgang traf keine Zeile im geprüften Stand. */
  'conflict',
  'database-refused',
] as const

export type UserAdminRejection = (typeof USER_ADMIN_REJECTIONS)[number]

/**
 * `unclear` heisst: Der Schreibauftrag ging hinaus, aber sein Ergebnis ist
 * nicht belegt. Das ist weder Erfolg noch Ablehnung.
 */
export type UserAdminActionResult =
  | { kind: 'written' }
  | { kind: 'rejected'; code: UserAdminRejection }
  | { kind: 'unclear' }

/** Alles, was keine lesbare Rückmeldung ist, bleibt unklar. */
export function readUserAdminActionResult(value: unknown): UserAdminActionResult {
  if (typeof value !== 'object' || value === null) return { kind: 'unclear' }
  const { kind, code } = value as { kind?: unknown; code?: unknown }
  if (kind === 'written') return { kind }
  if (kind === 'rejected') {
    const known = USER_ADMIN_REJECTIONS.find((item) => item === code)
    if (known) return { kind, code: known }
  }
  return { kind: 'unclear' }
}
