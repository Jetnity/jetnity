import { ROLE_LABELS, type Role } from '@/lib/auth/roles'

/** Was die eigene Rolle hier darf. Nur Anzeige; entschieden wird in der Server-Action. */
export function UserAdminAccess({ actorRole, assignable }: { actorRole: Role; assignable: readonly Role[] }) {
  return (
    <dl className="grid min-w-0 gap-4 rounded-2xl border border-border bg-card p-4 text-sm sm:grid-cols-3 [&_dt]:text-muted-foreground [&_dd]:mt-1 [&_dd]:[overflow-wrap:anywhere]">
      <div>
        <dt>Deine Rolle</dt>
        <dd className="font-medium">{ROLE_LABELS[actorRole]}</dd>
      </div>
      <div>
        <dt>Rollen, die du vergeben kannst</dt>
        <dd>{assignable.map((role) => ROLE_LABELS[role]).join(', ') || 'Keine'}</dd>
      </div>
      <div>
        <dt>Konten, die du ändern kannst</dt>
        <dd>{actorRole === 'owner' ? 'Alle ausser deinem eigenen' : 'Nur Konten mit niedrigerem Rang als deinem'}</dd>
      </div>
    </dl>
  )
}
