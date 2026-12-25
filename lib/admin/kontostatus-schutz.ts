// Kontostatus-Schutz für den Administrationsbereich.
//
// `profiles.status` kennt active, pending, disabled und banned. Bisher las der
// Admin-Zugang nur die Rolle. Ein gesperrtes Konto mit ausreichender Rolle und
// AAL2 kam deshalb weiter in den Bereich. Dieses Modul entscheidet nur über
// den Status. Rolle, Eigentum und AAL2 bleiben bei den bestehenden Guards.
//
// Nur genau `active` lässt zu. Unbekannt, fehlend und jeder andere Wert
// lehnen ab. Ein Lesefehler ist kein stilles Durchlassen.

export const ADMIN_REQUIRED_ACCOUNT_STATUS = 'active' as const

export type AccountStatusLookup =
  | { ok: true; status: string }
  | { ok: false; reason: 'missing' | 'unknown' | 'failed' }

export type AccountStatusDecision =
  | { allowed: true; status: typeof ADMIN_REQUIRED_ACCOUNT_STATUS }
  | { allowed: false; denial: 'forbidden' | 'lookup-failed' }

export type OwnAccountStatusRead = () => Promise<{
  data: { status?: unknown } | null
  error: { message?: string | null } | null
}>

export function decideActiveAccountStatus(lookup: AccountStatusLookup): AccountStatusDecision {
  if (!lookup.ok) {
    return { allowed: false, denial: lookup.reason === 'failed' ? 'lookup-failed' : 'forbidden' }
  }
  if (lookup.status === ADMIN_REQUIRED_ACCOUNT_STATUS) {
    return { allowed: true, status: ADMIN_REQUIRED_ACCOUNT_STATUS }
  }
  return { allowed: false, denial: 'forbidden' }
}

export async function loadOwnAccountStatus(readOwnStatus: OwnAccountStatusRead): Promise<AccountStatusLookup> {
  try {
    const { data, error } = await readOwnStatus()
    if (error) return { ok: false, reason: 'failed' }
    if (!data) return { ok: false, reason: 'missing' }
    if (typeof data.status !== 'string' || data.status.length === 0) {
      return { ok: false, reason: 'unknown' }
    }
    return { ok: true, status: data.status }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

/** Entsperren und Übergang: nur ein höherer Rang darf den Status setzen. */
export function darfKontostatusWechseln(input: {
  actorId: string
  targetId: string
  actorIsOwner: boolean
  actorRank: number
  targetRank: number
}): boolean {
  if (input.actorId === input.targetId) return false
  if (input.actorIsOwner) return true
  return input.actorRank > input.targetRank
}

/**
 * Notzugang ohne Profilzeile bleibt der bestehende UI-Pfad.
 * Ein vorhandener, nicht aktiver Status sperrt auch den Notzugang.
 */
export function decideAdminAccountStatus(
  lookup: AccountStatusLookup,
  grant: 'role' | 'break-glass',
): AccountStatusDecision {
  if (!lookup.ok && lookup.reason === 'missing' && grant === 'break-glass') {
    return { allowed: true, status: ADMIN_REQUIRED_ACCOUNT_STATUS }
  }
  return decideActiveAccountStatus(lookup)
}
