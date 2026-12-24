import { recordUsersNavAction } from './next-navigation'

export async function setUserRole() {
  recordUsersNavAction('setUserRole')
  return { kind: 'written' as const }
}

export async function setUserStatus() {
  recordUsersNavAction('setUserStatus')
  return { kind: 'written' as const }
}
