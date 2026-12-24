import { can, type Capability, type Role } from '@/lib/auth/roles'
import type { AdminGrant } from '@/lib/auth/admin-access'

export type AdminNavKind = 'ready' | 'later'

/**
 * Gruppen der einen Admin-Navigation, in Anzeigereihenfolge. Ein neuer Bereich
 * braucht nur einen Eintrag in `ADMIN_NAV_ITEMS` mit einer dieser Gruppen.
 */
export const ADMIN_NAV_GROUPS = [
  { id: 'overview', label: 'Übersicht' },
  { id: 'accounts', label: 'Benutzer und Rollen' },
  { id: 'security', label: 'Sicherheit und Audit' },
  { id: 'operations', label: 'System und Betrieb' },
  { id: 'commerce', label: 'Zahlungen und Marketing' },
  { id: 'content', label: 'Inhalte und Sprache' },
] as const

export type AdminNavGroupId = (typeof ADMIN_NAV_GROUPS)[number]['id']

export type AdminNavItem = {
  href: string
  label: string
  kind: AdminNavKind
  group: AdminNavGroupId
  /**
   * Nur UX-Hinweis. Server-Gates bleiben alleinige Autorisierung.
   * `null` = für jeden mit Admin-Bereichszugang sichtbar.
   */
  capability: Capability | null
}

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { href: '/admin', label: 'Steuerzentrale', kind: 'ready', group: 'overview', capability: null },
  { href: '/admin/users', label: 'Nutzer', kind: 'ready', group: 'accounts', capability: 'konten-verwalten' },
  { href: '/admin/payments', label: 'Zahlungen', kind: 'ready', group: 'commerce', capability: 'betrieb-lesen' },
  { href: '/admin/security', label: 'Security', kind: 'ready', group: 'security', capability: 'betrieb-lesen' },
  { href: '/admin/system-health', label: 'System Health', kind: 'ready', group: 'operations', capability: 'betrieb-lesen' },
  { href: '/admin/provider-ops', label: 'Provider & Kosten', kind: 'ready', group: 'operations', capability: 'betrieb-lesen' },
  { href: '/admin/analytics', label: 'Reiseauswertung', kind: 'ready', group: 'operations', capability: 'betrieb-lesen' },
  { href: '/admin/content', label: 'Content-Inventar', kind: 'ready', group: 'content', capability: 'inhalte-moderieren' },
  { href: '/admin/marketing', label: 'Marketing-Links', kind: 'ready', group: 'commerce', capability: null },
  { href: '/admin/settings', label: 'Einstellungen', kind: 'ready', group: 'operations', capability: null },
  { href: '/admin/localization', label: 'Sprachkatalog', kind: 'ready', group: 'content', capability: null },
] as const

export type AdminNavFilterInput = {
  role: Role | null
  grant: AdminGrant
}

/**
 * UX-Filter für die Sidebar. Versteckt keine Autorisierung.
 * Break-Glass sieht Seiten, die nur Bereichszugang brauchen; Nutzer bleibt
 * ausgeblendet, weil die Seite ohne Datenbankrolle selbst umleitet.
 */
export function filterAdminNav(
  items: readonly AdminNavItem[],
  input: AdminNavFilterInput,
): AdminNavItem[] {
  return items.filter((item) => adminNavItemSichtbar(item, input))
}

export function adminNavItemSichtbar(
  item: AdminNavItem,
  input: AdminNavFilterInput,
): boolean {
  if (item.kind === 'later') {
    return true
  }
  if (item.capability === null) {
    return true
  }
  if (input.role && can(input.role, item.capability)) {
    return true
  }
  if (input.grant === 'break-glass' && item.capability !== 'konten-verwalten') {
    return true
  }
  return false
}

/** Sichtbare Bereiche je Gruppe. Eine Gruppe ohne sichtbaren Bereich entfällt. */
export function groupAdminNav(
  items: readonly AdminNavItem[],
): { id: AdminNavGroupId; label: string; items: AdminNavItem[] }[] {
  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: items.filter((item) => item.group === group.id),
  })).filter((group) => group.items.length > 0)
}

/** Expliziter Vertrag für Tests: Ausblenden ist keine Autorisierung. */
export function adminNavIstNurUx(): true {
  return true
}
