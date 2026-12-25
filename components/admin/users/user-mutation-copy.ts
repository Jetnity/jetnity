import { canAccessAdminArea, ROLE_LABELS, type AccountStatus, type Role } from '@/lib/auth/roles'
import type { UserAdminRejection } from '@/lib/admin/user-admin-action-result'
import type {
  AmbiguousReason,
  CapturedSubject,
  HoldReason,
  MutationIntent,
  OperationPhase,
  TargetOperation,
} from '@/lib/admin/user-mutation-lifecycle'
import type { MutationBlockReason } from '@/lib/admin/user-row-truth'

export const STATUS_LABELS: Record<AccountStatus, string> = {
  active: 'Aktiv',
  pending: 'Ausstehend',
  disabled: 'Deaktiviert',
  banned: 'Gesperrt',
}

export const RECOVER_LABEL = 'Hinweis schliessen, ohne erneut zu senden'

export function roleLabel(role: Role | null): string {
  return role ? ROLE_LABELS[role] : 'Unbekannte Rolle'
}

export function statusLabel(status: AccountStatus | null): string {
  return status ? STATUS_LABELS[status] : 'Unbekannter Status'
}

function subjectLabel(subject: Pick<CapturedSubject, 'displayName' | 'email' | 'userId'>): string {
  return subject.displayName || subject.email || 'Ohne Namen'
}

export function blockCopy(reason: MutationBlockReason): string {
  if (reason === 'self') return 'Das eigene Konto lässt sich hier nicht ändern.'
  if (reason === 'rank') return 'Für dieses Konto fehlt die Berechtigung.'
  if (reason === 'unknown-role') return 'Die gespeicherte Rolle ist unbekannt. Es wird keine Änderung angeboten.'
  if (reason === 'unknown-status') return 'Der gespeicherte Status ist unbekannt. Es wird keine Änderung angeboten.'
  return 'Die Kontokennung ist unbrauchbar. Es wird keine Änderung gesendet.'
}

/** Kurzer Grund in der Zeile. Der ganze Satz steht im Aktionsmenü. */
export function readOnlyHint(reason: MutationBlockReason): string {
  if (reason === 'self') return 'Nur Ansicht: eigenes Konto'
  if (reason === 'rank') return 'Nur Ansicht: gleicher oder höherer Rang'
  if (reason === 'unknown-role') return 'Nur Ansicht: Rolle nicht lesbar'
  if (reason === 'unknown-status') return 'Nur Ansicht: Status nicht lesbar'
  return 'Nur Ansicht: Kennung nicht lesbar'
}

/** Jede Ablehnung ist eine belegte Aussage: Es wurde nichts gespeichert. */
export function rejectionCopy(code: UserAdminRejection): string {
  switch (code) {
    case 'write-not-permitted':
      return 'Diese Sitzung darf keine Konten ändern. Es wurde nichts geändert.'
    case 'invalid-input':
      return 'Die Anfrage war unvollständig oder ungültig. Es wurde nichts geändert.'
    case 'self':
      return 'Das eigene Konto lässt sich hier nicht ändern.'
    case 'target-unreadable':
      return 'Die Berechtigung für dieses Konto konnte nicht geprüft werden. Es wurde nichts geändert. Du kannst es später erneut versuchen.'
    case 'target-missing':
      return 'Das Konto wurde nicht gefunden. Es wurde nichts geändert.'
    case 'target-unknown':
      return 'Die gespeicherte Rolle oder der gespeicherte Status ist unbekannt. Es wurde nichts geändert.'
    case 'rank':
      return 'Für diese Änderung fehlt die Berechtigung. Es wurde nichts geändert.'
    case 'stale':
      return 'Das Konto wurde inzwischen geändert. Es wurde nichts gespeichert. Prüfe den aktuellen Stand in der Liste.'
    case 'no-change':
      return 'Das Konto hat diesen Stand bereits. Es wurde nichts geändert.'
    case 'conflict':
      return 'Das Konto wurde gleichzeitig geändert oder die Datenbank hat die Änderung nicht zugelassen. Es wurde nichts gespeichert.'
    case 'database-refused':
      return 'Die Datenbank hat die Änderung abgelehnt. Es wurde nichts gespeichert.'
  }
}

export const PHASE_TITLES: Record<Exclude<OperationPhase, 'confirming'>, string> = {
  pending: 'Änderung läuft',
  fulfilled: 'Wird geprüft',
  confirmed: 'In der Liste bestätigt',
  rejected: 'Nicht geändert',
  ambiguous: 'Ergebnis nicht bestätigt',
}

export function holdCopy(reason: HoldReason): string {
  if (reason === 'removed') return 'Das Konto ist in der aktuellen Liste nicht mehr vorhanden. Es wird nichts gesendet.'
  if (reason === 'changed') return 'Das Konto hat sich seit der Auswahl geändert. Es wird nichts gesendet.'
  if (reason === 'unknown') return 'Rolle oder Status sind nicht mehr bekannt. Es wird nichts gesendet.'
  if (reason === 'malformed') return 'Die Kontokennung ist unbrauchbar. Es wird nichts gesendet.'
  return 'Diese Änderung ist nicht mehr zulässig. Es wird nichts gesendet.'
}

export function confirmationTitle(subject: CapturedSubject): string {
  return `Änderung für ${subjectLabel(subject)} bestätigen`
}

export type ConfirmationChange = { label: string; from: string; to: string; unchanged: string }

export function confirmationChange(subject: CapturedSubject, intent: MutationIntent): ConfirmationChange {
  return intent.kind === 'role'
    ? {
        label: 'Rolle',
        from: roleLabel(subject.role),
        to: roleLabel(intent.nextRole),
        unchanged: `Status bleibt: ${statusLabel(subject.status)}`,
      }
    : {
        label: 'Status',
        from: statusLabel(subject.status),
        to: statusLabel(intent.nextStatus),
        unchanged: `Rolle bleibt: ${roleLabel(subject.role)}`,
      }
}

export function confirmationFacts(subject: CapturedSubject): { label: string; value: string }[] {
  return [
    { label: 'Konto', value: subjectLabel(subject) },
    { label: 'E-Mail', value: subject.email ?? 'Keine E-Mail hinterlegt' },
    { label: 'Kennung', value: subject.userId },
  ]
}

/**
 * Was die Änderung tatsächlich bewirkt. Im Administrationsbereich gilt nur ein
 * aktives Konto. Anmeldung und Sitzungen ausserhalb davon bleiben unverändert,
 * bis ein eigener Auth-Entscheid das ändert.
 */
export function confirmationEffect(subject: CapturedSubject, intent: MutationIntent): string | null {
  if (intent.kind === 'status') {
    if (intent.nextStatus === 'active') {
      return 'Gespeichert wird der Kontostatus. Ein aktives Konto kann den Administrationsbereich wieder betreten, sofern Rolle und AAL2 stimmen. Anmeldung und bestehende Sitzungen ausserhalb der Administration bleiben unverändert.'
    }
    return 'Gespeichert wird der Kontostatus. Ein nicht aktives Konto verliert den Administrationsbereich. Die Rolle bleibt. Anmeldung und bestehende Sitzungen ausserhalb der Administration enden dadurch nicht.'
  }
  const before = canAccessAdminArea(subject.role)
  const after = canAccessAdminArea(intent.nextRole)
  if (!before && after) return 'Die neue Rolle öffnet diesem Konto den Administrationsbereich.'
  if (before && !after) return 'Das Konto verliert den Zugang zum Administrationsbereich.'
  if (before && after) return 'Der Umfang der Rechte im Administrationsbereich ändert sich.'
  return null
}

function named(operation: TargetOperation): string {
  return `${subjectLabel(operation.subject)} (${operation.subject.userId})`
}

function desiredPhrase(operation: TargetOperation): string {
  if (operation.intent.kind === 'role') return `die Rolle ${roleLabel(operation.intent.nextRole)}`
  return `den Status ${statusLabel(operation.intent.nextStatus)}`
}

function currentPhrase(operation: TargetOperation): string {
  const truth = operation.laterTruth
  if (!truth) return 'einen anderen Stand'
  if (operation.intent.kind === 'role') return `die Rolle ${roleLabel(truth.role)}`
  return `den Status ${statusLabel(truth.status)}`
}

export function outcomeCopy(operation: TargetOperation): string {
  const who = named(operation)
  if (operation.phase === 'pending') {
    return `Die Änderung für ${who} läuft. Eine Rückmeldung ist noch keine bestätigte Speicherung.`
  }
  if (operation.phase === 'fulfilled') {
    if (operation.nonCanonical === 'failed') {
      return `Die letzte Abfrage für ${who} ist fehlgeschlagen. Sie zeigt nicht, dass das Konto fehlt, und bestätigt die Speicherung nicht.`
    }
    if (operation.nonCanonical === 'invalid') {
      return `Die letzte Abfrage für ${who} ist ungültig. Sie zeigt nicht, dass das Konto fehlt, und bestätigt die Speicherung nicht.`
    }
    return `Der Server meldet die Änderung für ${who} als geschrieben. Eine neue Abfrage hat sie noch nicht bestätigt.`
  }
  if (operation.phase === 'confirmed') {
    if (operation.nonCanonical === 'failed') {
      return `Eine frühere Abfrage zeigte für ${who} ${desiredPhrase(operation)}. Die letzte Abfrage ist fehlgeschlagen und setzt keinen neuen Stand.`
    }
    if (operation.nonCanonical === 'invalid') {
      return `Eine frühere Abfrage zeigte für ${who} ${desiredPhrase(operation)}. Die letzte Abfrage ist ungültig und setzt keinen neuen Stand.`
    }
    return `Die neue Abfrage zeigt für ${who} ${desiredPhrase(operation)}.`
  }
  if (operation.phase === 'rejected') {
    return `Die Änderung für ${who} wurde abgelehnt: ${operation.message ?? 'ohne lesbare Rückmeldung'}`
  }
  if (operation.phase === 'ambiguous') {
    if (operation.nonCanonical) return historicalUnread(who, operation)
    if (operation.confirmedOnce) return historicalCopy(who, operation)
    return ambiguousCopy(who, operation.ambiguousReason)
  }
  return `Für ${who} liegt keine Änderung vor.`
}

function rememberedPhrase(operation: TargetOperation): string {
  if (operation.laterTruth) return currentPhrase(operation)
  if (operation.confirmedOnce) return desiredPhrase(operation)
  if (operation.ambiguousReason === 'unchanged') return 'das Konto unverändert'
  if (operation.ambiguousReason === 'contradictory') return 'einen anderen Stand'
  return 'keine gesicherte Speicherung'
}

function historicalUnread(who: string, operation: TargetOperation): string {
  const kind = operation.nonCanonical === 'invalid' ? 'ungültig' : 'fehlgeschlagen'
  const earlier =
    operation.ambiguousReason === 'absent'
      ? `Eine frühere akzeptierte Abfrage enthielt ${who} nicht.`
      : `Eine frühere akzeptierte Abfrage zeigte für ${who} ${rememberedPhrase(operation)}.`
  return `${earlier} Die letzte Abfrage ist ${kind} und setzt keinen neuen Stand. Es wird nichts erneut gesendet.`
}

function historicalCopy(who: string, operation: TargetOperation): string {
  const earlier = `Eine frühere Abfrage zeigte für ${who} ${desiredPhrase(operation)}.`
  if (operation.ambiguousReason === 'absent') {
    return `${earlier} Die letzte akzeptierte Abfrage enthält das Konto nicht. Die frühere Beobachtung ist nicht mehr der aktuelle Stand. Es wird nichts erneut gesendet.`
  }
  return `${earlier} Die letzte akzeptierte Abfrage zeigt ${currentPhrase(operation)}. Die frühere Beobachtung ist nicht mehr der aktuelle Stand. Es wird nichts erneut gesendet.`
}

function ambiguousCopy(who: string, reason: AmbiguousReason | null): string {
  if (reason === 'absent') return `${who} fehlt in der neuen Abfrage. Das ist keine bestätigte Speicherung.`
  if (reason === 'unchanged') return `Die neue Abfrage zeigt ${who} unverändert. Das ist keine bestätigte Speicherung.`
  if (reason === 'contradictory') {
    return `Die neue Abfrage widerspricht der gewünschten Änderung für ${who}. Das ist keine bestätigte Speicherung.`
  }
  return `Für ${who} liegt keine eindeutige Rückmeldung vor. Die Änderung kann gespeichert sein oder nicht. Es wird nicht erneut gesendet.`
}

export const DETACHED_PREFIX =
  'Diese Rückmeldung gehört nur zu diesem Konto und nicht zu den jetzt sichtbaren Konten.'
