import type { ComponentType } from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { ChevronRight, Compass, Database, Globe2, Heart, Luggage, Settings, ShieldCheck, TicketCheck, UserRound, UsersRound } from 'lucide-react'

type Bereich = { href: string; name: string; text: string; symbol: ComponentType<{ className?: string }> }

const REISEN: readonly Bereich[] = [
  { href: '/reisen', name: 'Meine Reisen', text: 'Planen, weiterplanen und zurückblicken', symbol: Luggage },
  { href: '/account/bookings', name: 'Buchungen', text: 'Alles, was du als gebucht markiert hast', symbol: TicketCheck },
  { href: '/account/merkliste', name: 'Merkliste', text: 'Unterkünfte und Erlebnisse für später', symbol: Heart },
  { href: '/account/welt', name: 'Meine Welt', text: 'Länder und Orte, an denen du warst', symbol: Globe2 },
]

const KONTO: readonly Bereich[] = [
  { href: '/account/abo', name: 'Jetnity Pro', text: 'Abo, Rechnungen und Testkontingent', symbol: Compass },
  { href: '/account/travellers', name: 'Reisende', text: 'Du und deine Mitreisenden', symbol: UsersRound },
  { href: '/account/security', name: 'Anmeldung & Sicherheit', text: 'Passwort, Passkeys und zweiter Faktor', symbol: ShieldCheck },
  { href: '/account/settings', name: 'Einstellungen', text: 'Sprache und Darstellung', symbol: Settings },
  { href: '/account/settings#daten', name: 'Deine Daten', text: 'Exportieren oder Konto löschen', symbol: Database },
]

/**
 * Startseite des Kontos: ein Wegweiser. Jeder Bereich steht einmal da, mit einem Satz, wozu er dient.
 * Bewusst ohne Zahlen: Die Seite liest nur Name und E-Mail, und eine Zahl ohne gelesene Daten wäre erfunden.
 */
export default function KontoStart({ name, email, initiale }: { name: string; email: string | null; initiale: string | null }) {
  const angaben = [name, email].filter(Boolean).join(' · ')
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex min-w-0 items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary text-xl font-semibold text-primary-foreground" aria-hidden="true">
          {initiale ?? <UserRound className="h-6 w-6" />}
        </span>
        <div className="min-w-0">
          <h1 className="text-display text-foreground">Dein Konto</h1>
          {angaben ? <p className="mt-1 text-body text-muted-foreground [overflow-wrap:anywhere]">{angaben}</p> : null}
        </div>
      </header>
      <div className="mt-8 grid min-w-0 gap-10 lg:grid-cols-2 lg:gap-6">
        <Gruppe id="konto-reisen" titel="Reisen" bereiche={REISEN} />
        <Gruppe id="konto-verwalten" titel="Konto" bereiche={KONTO} />
      </div>
    </main>
  )
}

function Gruppe({ id, titel, bereiche }: { id: string; titel: string; bereiche: readonly Bereich[] }) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2 id={id} className="text-title text-foreground">{titel}</h2>
      <ul className="mt-4 divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
        {bereiche.map(({ href, name, text, symbol: Symbol }) => (
          <li key={href}>
            <Link href={href as Route} className="flex min-h-20 min-w-0 items-center gap-4 px-4 py-4 -outline-offset-4 hover:bg-muted sm:px-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"><Symbol className="h-5 w-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <strong className="block text-subtitle text-foreground">{name}</strong>
                <span className="block text-body leading-6 text-muted-foreground">{text}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
