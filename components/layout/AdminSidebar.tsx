'use client'

import { useId } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  Megaphone,
  CreditCard,
  ShieldCheck,
  Settings,
  Activity,
  Globe,
  HeartPulse,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useAdminSession } from '@/components/admin/AdminSessionProvider'
import { ADMIN_NAV_ITEMS, filterAdminNav, groupAdminNav, type AdminNavItem } from '@/lib/admin/navigation'
import { cn } from '@/lib/utils'

const NAV_ICONS: Record<string, LucideIcon> = {
  '/admin': LayoutDashboard,
  '/admin/users': Users,
  '/admin/payments': CreditCard,
  '/admin/security': ShieldCheck,
  '/admin/system-health': HeartPulse,
  '/admin/provider-ops': Wallet,
  '/admin/analytics': Activity,
  '/admin/content': FolderKanban,
  '/admin/marketing': Megaphone,
  '/admin/settings': Settings,
  '/admin/localization': Globe,
}

function istAktiv(pathname: string, href: string) {
  if (href === '/admin') return pathname === '/admin'
  return pathname === href || pathname.startsWith(`${href}/`)
}

function NavGruppe({ label, items, pathname }: { label: string; items: AdminNavItem[]; pathname: string }) {
  const titelId = useId()
  return (
    <div className="group-data-[collapsed=true]/admin-nav:border-t group-data-[collapsed=true]/admin-nav:border-border group-data-[collapsed=true]/admin-nav:pt-2 group-data-[collapsed=true]/admin-nav:first:border-t-0 group-data-[collapsed=true]/admin-nav:first:pt-0">
      {/* Eingeklappt bleibt der Gruppenname für Screenreader erhalten. */}
      <p id={titelId} className="mb-1 px-2 text-xs font-semibold text-muted-foreground group-data-[collapsed=true]/admin-nav:sr-only">
        {label}
      </p>
      <NavListe items={items} pathname={pathname} titelId={titelId} />
    </div>
  )
}

function NavListe({ items, pathname, titelId }: { items: AdminNavItem[]; pathname: string; titelId: string }) {
  return (
    <ul aria-labelledby={titelId} className="mt-1 space-y-1 px-1">
      {items.map((item) => {
        const active = istAktiv(pathname, item.href)
        const Icon = NAV_ICONS[item.href] ?? LayoutDashboard
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-label={item.kind === 'later' ? `${item.label} · In Planung` : item.label}
              aria-current={active ? 'page' : undefined}
              title={item.kind === 'later' ? `${item.label} · In Planung` : item.label}
              className={cn(
                'group relative flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 transition outline-none',
                'focus-visible:ring-2 focus-visible:ring-primary/40',
                active
                  ? 'border-primary/30 bg-primary/10 text-foreground'
                  : 'border-transparent text-foreground/80 hover:border-border hover:bg-muted',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-0 top-0 bottom-0 w-1 rounded-r-full transition-opacity',
                  active ? 'bg-primary opacity-100' : 'opacity-0 group-hover:opacity-50',
                )}
              />
              <Icon className={cn('h-4 w-4 shrink-0', active ? 'opacity-100' : 'opacity-80 group-hover:opacity-100')} />
              <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere] group-data-[collapsed=true]/admin-nav:hidden">{item.label}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export default function AdminSidebar({ className }: { className?: string }) {
  const pathname = usePathname()
  const session = useAdminSession()
  const sichtbar = filterAdminNav(ADMIN_NAV_ITEMS, session)
  const ready = sichtbar.filter((item) => item.kind === 'ready')
  const later = sichtbar.filter((item) => item.kind === 'later')

  return (
    <div
      className={cn(
        'group/sidebar sticky top-0 flex h-[100dvh] w-full shrink-0 flex-col bg-card/60 backdrop-blur supports-[backdrop-filter]:backdrop-blur-lg',
        className,
      )}
    >
      <div className="flex min-h-14 shrink-0 items-center border-b border-border px-4">
        <Link href="/admin" className="text-base font-extrabold tracking-tight relative pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-2.5 pointer-coarse:before:content-['']" aria-label="Steuerzentrale">
          <span className="group-data-[collapsed=true]/admin-nav:hidden">Jetnity Steuerzentrale</span>
          <span aria-hidden className="hidden group-data-[collapsed=true]/admin-nav:inline">J</span>
        </Link>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4 text-sm" aria-label="Hauptnavigation">
        <div className="space-y-4">
          {groupAdminNav(ready).map((group) => (
            <NavGruppe key={group.id} label={group.label} items={group.items} pathname={pathname} />
          ))}
          {later.length > 0 ? <NavGruppe label="In Planung" items={later} pathname={pathname} /> : null}
        </div>

        <div className="mt-6 group-data-[collapsed=true]/admin-nav:hidden border-t border-border pt-3 text-[11px] text-muted-foreground">
          <div>Interner Betrieb</div>
          <div className="opacity-80">© {new Date().getFullYear()} Jetnity</div>
        </div>
      </nav>
    </div>
  )
}
