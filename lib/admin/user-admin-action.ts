// Serverseitige Entscheidung für eine Rollen- oder Statusänderung.
//
// Die Rangregel selbst steht in `lib/auth/roles.ts`, der Zugang samt AAL2 in
// `lib/auth/admin-guard.ts`. Hier steht nur die Reihenfolge, in der beides vor
// dem Schreiben gilt, und die Bindung des Schreibvorgangs an den geprüften
// Stand. Datenbank und Protokoll kommen als Eingaben herein, damit jeder Pfad
// ohne echte Konten prüfbar ist.
//
// Vom Browser kommen Zielkennung, gewünschter Wert und der angezeigte Stand.
// Der angezeigte Stand kann eine Änderung nur verhindern, nie erlauben.

import { adminWriteErlaubt } from '@/lib/auth/admin-write-gate'
import type { AdminGrant } from '@/lib/auth/admin-access'
import {
  canAssignRole,
  canManageUsers,
  isAccountStatus,
  parseRole,
  rankOf,
  type AccountStatus,
  type Role,
} from '@/lib/auth/roles'
import { isDispatchableUserId } from '@/lib/admin/user-row-truth'
import type { UserAdminActionResult, UserAdminRejection } from '@/lib/admin/user-admin-action-result'

export type UserAdminActor = { user: { id: string }; role: Role | null; grant: AdminGrant }

export type UserAdminRequest =
  | { kind: 'role'; targetId: unknown; next: unknown; seen?: unknown }
  | { kind: 'status'; targetId: unknown; next: unknown; seen?: unknown }

export type StoredTarget = { user_id: unknown; role: unknown; status: unknown }

export type UserAdminDbError = { code?: string | null } | null

export type UserAdminWrite = {
  targetId: string
  /** Stand, an dem Rang und Berechtigung geprüft wurden. */
  checked: { role: Role; status: AccountStatus }
  patch: { role: Role } | { status: AccountStatus }
}

export type UserAdminPorts = {
  readTarget: (userId: string) => PromiseLike<{ data: StoredTarget | null; error: UserAdminDbError }>
  /** Schreibt nur auf den geprüften Stand und liefert die geschriebenen Zeilen zurück. */
  writeTarget: (write: UserAdminWrite) => PromiseLike<{ data: StoredTarget[] | null; error: UserAdminDbError }>
  log: Pick<Console, 'info' | 'warn' | 'error'>
  operationId: () => string
}

const LOG_PREFIX = { role: '[admin-rollen]', status: '[admin-konten]' } as const

/**
 * SQLSTATE-Klassen, bei denen Postgres die Anweisung zurückgerollt hat.
 * Verbindungsabbrüche (08), 40003 und alles Unbekannte fehlen bewusst: Dort
 * ist offen, ob die Änderung gespeichert wurde.
 */
const ROLLED_BACK = /^(22|23|28|42|44|P0)[0-9A-Z]{3}$|^(40001|40P01|55P03|57014)$/

function parseSeen(value: unknown): { role: Role; status: AccountStatus } | null {
  if (typeof value !== 'object' || value === null) return null
  const { role, status } = value as { role?: unknown; status?: unknown }
  const knownRole = parseRole(role)
  if (!knownRole || !isAccountStatus(status)) return null
  return { role: knownRole, status }
}

export async function runUserAdminAction(
  actor: UserAdminActor,
  request: UserAdminRequest,
  ports: UserAdminPorts,
): Promise<UserAdminActionResult> {
  const prefix = LOG_PREFIX[request.kind]
  const trace = `vorgang=${ports.operationId()} konto=${actor.user.id} rolle=${actor.role ?? 'keine'}`
  const reject = (code: UserAdminRejection, detail = ''): UserAdminActionResult => {
    ports.log.warn(`${prefix} abgelehnt ${trace}${detail} grund=${code}`)
    return { kind: 'rejected', code }
  }

  if (!adminWriteErlaubt({ grant: actor.grant }).erlaubt) return reject('write-not-permitted')
  const actorRole = actor.role
  if (!actorRole || !canManageUsers(actorRole)) return reject('write-not-permitted')

  const requestedId = typeof request.targetId === 'string' ? request.targetId.trim() : ''
  if (!isDispatchableUserId(requestedId)) return reject('invalid-input')

  const nextRole = request.kind === 'role' ? parseRole(request.next) : null
  const nextStatus = request.kind === 'status' && isAccountStatus(request.next) ? request.next : null
  if (!nextRole && !nextStatus) return reject('invalid-input', ` ziel=${requestedId}`)

  const seen = request.seen === undefined ? undefined : parseSeen(request.seen)
  if (seen === null) return reject('invalid-input', ` ziel=${requestedId}`)

  if (requestedId === actor.user.id) return reject('self', ` ziel=${requestedId}`)

  let read: Awaited<ReturnType<UserAdminPorts['readTarget']>>
  try {
    read = await ports.readTarget(requestedId)
  } catch {
    return reject('target-unreadable', ` ziel=${requestedId}`)
  }
  if (read.error) return reject('target-unreadable', ` ziel=${requestedId} sqlstate=${read.error.code || 'keiner'}`)
  if (!read.data) return reject('target-missing', ` ziel=${requestedId}`)

  // Ab hier gilt nur die gespeicherte Kennung. Postgres liest dieselbe UUID
  // auch in Grossbuchstaben oder ohne Striche; ein reiner Textvergleich mit der
  // Eingabe würde das eigene Konto dann nicht erkennen.
  const targetId = read.data.user_id
  if (typeof targetId !== 'string' || !targetId) return reject('target-unknown', ` ziel=${requestedId}`)
  const role = parseRole(read.data.role)
  const status = isAccountStatus(read.data.status) ? read.data.status : null
  if (targetId === actor.user.id) return reject('self', ` ziel=${targetId}`)
  if (!role || !status) return reject('target-unknown', ` ziel=${targetId}`)

  const from = nextRole ? role : status
  const to = nextRole ?? nextStatus
  const change = ` ziel=${targetId} zielrolle=${role} von=${from} auf=${to}`

  const allowed = nextRole
    ? canAssignRole({ actorRole, actorId: actor.user.id, targetId, currentTargetRole: role, nextRole })
    : actorRole === 'owner' || rankOf(actorRole) > rankOf(role)
  if (!allowed) return reject('rank', change)

  if (seen && (seen.role !== role || seen.status !== status)) return reject('stale', change)
  if (from === to) return reject('no-change', change)

  const unclear = (detail: string): UserAdminActionResult => {
    ports.log.error(`${prefix} unklar ${trace}${change} ${detail}`)
    return { kind: 'unclear' }
  }

  ports.log.info(`${prefix} beauftragt ${trace}${change}`)
  let written: Awaited<ReturnType<UserAdminPorts['writeTarget']>>
  try {
    written = await ports.writeTarget({
      targetId,
      checked: { role, status },
      patch: nextRole ? { role: nextRole } : { status: nextStatus! },
    })
  } catch {
    return unclear('grund=keine-antwort')
  }

  if (written.error) {
    const code = written.error.code || ''
    if (ROLLED_BACK.test(code)) return reject('database-refused', `${change} sqlstate=${code}`)
    return unclear(`grund=datenbankfehler sqlstate=${code || 'keiner'}`)
  }
  if (!Array.isArray(written.data)) return unclear('grund=rueckmeldung-unlesbar')
  if (written.data.length === 0) return reject('conflict', change)

  const [row] = written.data
  const expected = { role: nextRole ?? role, status: nextStatus ?? status }
  if (
    written.data.length !== 1 ||
    row?.user_id !== targetId ||
    row.role !== expected.role ||
    row.status !== expected.status
  ) {
    return unclear('grund=rueckmeldung-widerspricht')
  }

  ports.log.info(`${prefix} gesetzt ${trace}${change}`)
  return { kind: 'written' }
}
