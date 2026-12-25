// app/(admin)/admin/users/actions.ts
'use server'

import { revalidatePath } from 'next/cache'
import { createServerComponentClient } from '@/lib/supabase/server'
import { enforceActiveAdminAccountPage } from '@/lib/admin/kontostatus-schutz-server'
import { requireAdminPage } from '@/lib/auth/admin-guard'
import type { AccountStatus, Role } from '@/lib/auth/roles'
import { runUserAdminAction, type UserAdminRequest } from '@/lib/admin/user-admin-action'
import type { UserAdminActionResult } from '@/lib/admin/user-admin-action-result'

/**
 * Server-Actions sind eigene Eintrittspunkte: Das Layout der Gruppe `(admin)`
 * schützt sie nicht. Jede Action prüft deshalb selbst. Zugang, Fähigkeit und
 * AAL2 entscheidet `requireAdminPage`, Rang und Schreibbindung
 * `runUserAdminAction`. Die Argumente stammen aus einem Netzaufruf und gelten
 * dort als ungeprüft, auch wenn sie hier einen Typ tragen.
 */

/** Angezeigter Stand. Er kann eine Änderung nur verhindern. */
type SeenState = { role: Role; status: AccountStatus }

const TARGET_COLUMNS = 'user_id, role, status'

async function run(request: UserAdminRequest): Promise<UserAdminActionResult> {
  const actor = await requireAdminPage({ surface: 'users-action', capability: 'konten-verwalten' })
  await enforceActiveAdminAccountPage(actor.user.id, actor.grant)

  const result = await runUserAdminAction(actor, request, {
    readTarget: async (userId) =>
      (await createServerComponentClient())
        .from('profiles')
        .select(TARGET_COLUMNS)
        .eq('user_id', userId)
        .maybeSingle(),
    writeTarget: async ({ targetId, checked, patch }) =>
      (await createServerComponentClient())
        .from('profiles')
        .update(patch)
        .eq('user_id', targetId)
        .eq('role', checked.role)
        .eq('status', checked.status)
        .select(TARGET_COLUMNS),
    // Als Objekt übergeben: `removeConsole` in next.config.js entfernt direkte
    // `console.info(...)`-Aufrufe aus dem Production-Build. Die Zeile über eine
    // erfolgreiche Änderung ist aber der einzige Nachweis des Vorgangs.
    log: console,
    operationId: () => crypto.randomUUID(),
  })

  if (result.kind !== 'rejected') revalidatePath('/admin/users')
  return result
}

/** setUserRole – unterstützt FormData und direkte Argumente */
export async function setUserRole(formData: FormData): Promise<UserAdminActionResult>
export async function setUserRole(user_id: string, role: Role, seen?: SeenState): Promise<UserAdminActionResult>
export async function setUserRole(a: FormData | string, b?: Role, seen?: SeenState): Promise<UserAdminActionResult> {
  return a instanceof FormData
    ? run({ kind: 'role', targetId: a.get('user_id'), next: a.get('role') })
    : run({ kind: 'role', targetId: a, next: b, seen })
}

/** setUserStatus – unterstützt FormData und direkte Argumente */
export async function setUserStatus(formData: FormData): Promise<UserAdminActionResult>
export async function setUserStatus(user_id: string, status: AccountStatus, seen?: SeenState): Promise<UserAdminActionResult>
export async function setUserStatus(a: FormData | string, b?: AccountStatus, seen?: SeenState): Promise<UserAdminActionResult> {
  return a instanceof FormData
    ? run({ kind: 'status', targetId: a.get('user_id'), next: a.get('status') })
    : run({ kind: 'status', targetId: a, next: b, seen })
}
