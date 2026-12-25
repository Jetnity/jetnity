'use client'

// components/layout/PublicNavbar.tsx
//
// Die öffentliche Leiste. Sie kennt die Sitzung.
//
// ---------------------------------------------------------------------------
// Warum die Sitzung im Browser gelesen wird und nicht im Layout
// ---------------------------------------------------------------------------
//
// Ein `createServerComponentClient()` in `app/(public)/layout.tsx` wäre der
// kürzere Weg – und würde jede öffentliche Seite dynamisch machen, weil das
// Layout dann Cookies liest. Die Startseite ist Marketing und soll statisch
// bleiben.
//
// Diese Komponente ist ohnehin ein Client Component (Menü, aktiver Pfad). Sie
// liest die Sitzung deshalb selbst: `getSession()` von `@supabase/ssr` schaut
// dafür in die Cookies, die der Server gesetzt hat, und geht nicht ins Netz.
// `onAuthStateChange` hält den Stand nach – eine Anmeldung in einem anderen Tab
// oder ein Abmelden erreichen die Leiste damit ohne Neuladen.
//
// Sicherheit: Was die Leiste zeigt, ist eine Anzeige und keine Berechtigung.
// Über Zugriff entscheiden weiterhin Middleware, Server Components und RLS.
//
// ---------------------------------------------------------------------------
// Warum nach dem Abmelden erneut gelesen wird
// ---------------------------------------------------------------------------
//
// `signOutAction()` löscht die Cookies auf dem Server und leitet nur nach
// bestätigtem Erfolg weiter. Die Leiste liegt im Layout und wird dabei nicht
// neu aufgebaut; `onAuthStateChange` schweigt, weil der Browser-Client nicht
// selbst abgemeldet hat. Ohne erneutes Lesen stünde nach dem Abmelden weiter
// „Abmelden“ da. Ein unbestätigter Fehler bleibt sichtbar und retrybar.
//
// Gelesen wird deshalb nach jedem Wechsel des Pfads und nach jedem
// abgeschlossenen Vorgang. Nicht angenommen: `getSession()` schaut jedes Mal in
// die Cookies, und nur was dort liegt, entscheidet – ein gescheitertes Abmelden
// darf nicht als beendete Sitzung erscheinen (`standAusSitzung`).

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useFormStatus } from 'react-dom'

import { signOutAction } from '@/app/auth/sign-out'
import GlobalesAbmeldenForm from '@/components/auth/GlobalesAbmeldenForm'
import KopfLeiste from '@/components/layout/KopfLeiste'
import GastCreateLink from '@/components/trips/GastCreateLink'
import DarstellungWahl from '@/components/workspace/DarstellungWahl'
import useWorkspaceTheme from '@/components/workspace/useWorkspaceTheme'
import { KontoAngebot } from '@/components/workspace/WorkspaceAccountMenu'
import {
  HAUPTNAVIGATION,
  sitzungseintraege,
  standAusSitzung,
  type Navigationseintrag,
  type Sitzungsstand,
} from '@/lib/auth/oeffentliche-navigation'
import { createBrowserClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

const MOBILE_NAV_ID = 'oeffentliche-mobile-navigation'
/** Nur mit Konto nutzbar. Ein Gast sieht stattdessen «Anmelden». */
const KONTO_LINKS = [
  { label: 'Merkliste', href: '/account/merkliste' },
  { label: 'Bestätigte Buchungen', href: '/account/bookings' },
  { label: 'Einstellungen', href: '/account/settings' },
] as const

export default function PublicNavbar() {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [sitzung, setSitzung] = React.useState<Sitzungsstand>('unbekannt')
  const menuKnopf = React.useRef<HTMLButtonElement>(null)
  const kopf = React.useRef<HTMLElement>(null)
  const { theme, setTheme } = useWorkspaceTheme()

  // Das Menü gehört zu seiner Seite: Nach einem Wechsel, auch mit «Zurück» im Browser, ist es zu.
  const [menuePfad, setMenuePfad] = React.useState(pathname)
  if (menuePfad !== pathname) {
    setMenuePfad(pathname)
    setMobileOpen(false)
  }

  // Ohne Supabase-Konfiguration – etwa in einer Vorschau ohne Umgebung – bleibt
  // der Stand `unbekannt`. Die Leiste behauptet dann nichts, statt die Seite mit
  // einer Ausnahme abzureissen.
  const clientHolen = () => {
    try {
      return createBrowserClient()
    } catch {
      return null
    }
  }

  const lebt = React.useRef(true)
  React.useEffect(() => {
    lebt.current = true
    return () => {
      lebt.current = false
    }
  }, [])

  const sitzungLesen = React.useCallback(async () => {
    const client = clientHolen()
    if (!client) return

    const { data } = await client.auth.getSession()
    if (lebt.current) setSitzung(standAusSitzung(Boolean(data.session)))
  }, [])

  // Nach jedem Wechsel des Pfads: Eine Anmeldung leitet auf `/reisen`, ein
  // Abmelden auf `/`. Beide erreichen die Leiste sonst nicht, weil das Layout
  // bestehen bleibt.
  React.useEffect(() => {
    void sitzungLesen()
  }, [pathname, sitzungLesen])

  // Eine Anmeldung in einem anderen Tab erreicht die Leiste ohne Neuladen.
  React.useEffect(() => {
    const client = clientHolen()
    if (!client) return

    const { data: beobachter } = client.auth.onAuthStateChange((_ereignis, aktuelleSitzung) => {
      if (lebt.current) setSitzung(standAusSitzung(Boolean(aktuelleSitzung)))
    })

    return () => beobachter.subscription.unsubscribe()
  }, [])

  const isActive = (href: string) => {
    if (href === '/entdecken') return pathname === '/entdecken'
    if (href === '/reisen') return pathname === '/reisen' || pathname.startsWith('/reisen/')
    if (href === '/account') return pathname === '/account' || pathname.startsWith('/account/')
    return false
  }

  // Sprungmarken wie /#pro aendern den Pfad nicht, das Menue muss sich
  // trotzdem schliessen, damit das Ziel sichtbar wird.
  const closeMobile = () => setMobileOpen(false)

  React.useEffect(() => {
    if (!mobileOpen) return
    const schliessen = (ereignis: KeyboardEvent) => {
      if (ereignis.key !== 'Escape') return
      ereignis.preventDefault()
      setMobileOpen(false)
      menuKnopf.current?.focus()
    }
    const daneben = (ereignis: PointerEvent) => {
      if (ereignis.target instanceof Node && !kopf.current?.contains(ereignis.target)) setMobileOpen(false)
    }
    document.addEventListener('keydown', schliessen)
    document.addEventListener('pointerdown', daneben)
    return () => {
      document.removeEventListener('keydown', schliessen)
      document.removeEventListener('pointerdown', daneben)
    }
  }, [mobileOpen])

  const eintraege = sitzungseintraege(sitzung)
  const links = eintraege.filter((eintrag) => eintrag.art === 'link')
  const vorgaenge = eintraege.filter((eintrag) => eintrag.art === 'aktion')

  return (
    <KopfLeiste
      variante="oeffentlich"
      kopfRef={kopf}
      menue={{
        offen: mobileOpen,
        steuert: MOBILE_NAV_ID,
        onKlick: () => setMobileOpen((current) => !current),
      }}
      menueRef={menuKnopf}
      className="sticky top-0 z-50 border-b border-border bg-card pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]"
      // Die Ränder gleichen den Leerraum in Symbol und Wortmarke aus: Beide stehen optisch auf der Kante des Inhalts.
      innenClassName="mx-auto flex min-h-[60px] w-full max-w-7xl flex-nowrap items-center justify-between gap-x-1 gap-y-2 py-1 pl-1.5 pr-2 sm:pl-3.5 sm:pr-4 md:min-h-[72px] md:flex-wrap md:gap-x-3 md:py-2 md:pl-1 lg:pl-3 lg:pr-6"
      mitte={
        <nav className="hidden min-w-0 flex-wrap items-center gap-1 md:flex" aria-label="Hauptnavigation">
          {HAUPTNAVIGATION.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              // Ab md sichtbar, auf Tablets also weiterhin per Finger bedient: volle Trefferhöhe.
              className={cn(
                'inline-flex min-h-11 min-w-0 items-center whitespace-normal rounded-full px-4 py-2 text-sm font-medium',
                isActive(item.href) ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      }
      // Das Kontomenü trägt alles, was mit der Person zu tun hat; das Menü nur Ziele der Seite.
      kontomenue={
        <>
          {sitzung === 'gast' ? <KontoAngebot /> : null}
          {links.length > 0 ? (
            <ul>
              {links.map((eintrag) => (
                <li key={eintrag.label}><Sitzungseintrag eintrag={eintrag} onNachlesen={sitzungLesen} /></li>
              ))}
              {sitzung === 'konto' ? KONTO_LINKS.map((link) => (
                <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
              )) : null}
            </ul>
          ) : null}
          <DarstellungWahl theme={theme} onWahl={setTheme} />
          {vorgaenge.length > 0 ? (
            <ul className="workspace-session">
              {vorgaenge.map((eintrag) => (
                <li key={eintrag.label}><Sitzungseintrag eintrag={eintrag} onNachlesen={sitzungLesen} /></li>
              ))}
            </ul>
          ) : null}
        </>
      }
      darunter={
        <nav
          id={MOBILE_NAV_ID}
          aria-label="Mobile Navigation"
          hidden={!mobileOpen}
          inert={!mobileOpen}
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-100%)] overflow-y-auto border-b border-border bg-card px-4 pb-5 pt-2 shadow-raised [overflow-wrap:anywhere] md:hidden"
        >
          <ul className="grid gap-1">
            {HAUPTNAVIGATION.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  onClick={closeMobile}
                  className={cn(
                    'flex min-h-12 min-w-0 items-center rounded-control px-3 text-base font-medium text-foreground hover:bg-muted',
                    isActive(item.href) && 'bg-muted',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <GastCreateLink
            createHref="/planen"
            createLabel="Reise planen"
            onClick={closeMobile}
            className="mt-3 flex min-h-12 items-center justify-center rounded-full bg-primary px-5 text-center text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          />
        </nav>
      }
    />
  )
}

/**
 * Ein sitzungsabhängiger Eintrag: Link oder Vorgang.
 *
 * Der Vorgang ist ein Formular auf `signOutAction()`. Die Server Action löscht
 * die Sitzungscookies und leitet nur nach bestätigtem Erfolg auf die Startseite
 * – ein Abmelden im Browser allein liesse die Cookies des Servers stehen.
 */
function Sitzungseintrag({ eintrag, onNachlesen }: {
  eintrag: Navigationseintrag
  onNachlesen: () => void
}) {
  if (eintrag.art === 'link') return <Link href={eintrag.href}>{eintrag.label}</Link>

  return (
    <GlobalesAbmeldenForm action={signOutAction} fehlerClassName="px-3 text-xs font-medium">
      <AbmeldenKnopf label={eintrag.label} onNachlesen={onNachlesen} />
    </GlobalesAbmeldenForm>
  )
}

/**
 * Der Knopf im Formular – und die Stelle, die den Abschluss des Vorgangs merkt.
 *
 * `useFormStatus` gilt nur innerhalb des Formulars, deshalb ist das eine eigene
 * Komponente. Sobald der Vorgang von „läuft“ auf „fertig“ wechselt, liest die
 * Leiste die Sitzung erneut. Der Weg über den Server ist nötig, weil ein
 * Abmelden im Browser die Cookies des Servers stehen liesse – die Leiste erfährt
 * davon aber nur, wenn sie danach selbst nachsieht.
 */
function AbmeldenKnopf({ label, onNachlesen }: { label: string; onNachlesen: () => void }) {
  const { pending } = useFormStatus()
  const lief = React.useRef(false)

  React.useEffect(() => {
    if (pending) {
      lief.current = true
      return
    }
    if (lief.current) {
      lief.current = false
      onNachlesen()
    }
  }, [pending, onNachlesen])

  return <button type="submit">{label}</button>
}
