// components/trips/Reisekarte.tsx
//
// Eine Reise in der Liste „Meine Reisen".
//
// Server-Komponente ohne Zustand: Die Karte stellt dar. Gastreise und Reise im
// Konto benutzen dieselbe – der Unterschied ist ein Abzeichen, keine zweite
// Ansicht. Der Link steht im Titel und spannt sich über die ganze Karte; das ⓘ
// des Fotos und die Archivaktion der Schale liegen darüber, nie darin.
//
// Titel, Orte und Abzeichen stehen auf dem Foto, in beiden Themen gleich: weisse
// Schrift auf einem Verlauf, der mit dem Text mitwächst. So hängt der Kontrast
// nicht vom Bild ab, und bei grosser Schrift wächst das Bild statt der Text heraus.
// Das Bildfeld braucht dafür `w-full`: Ohne feste Breite rechnet WebKit aus der gewachsenen
// Höhe über 16:10 eine Breite und schiebt Text, Menü und ⓘ aus der Karte.

import type { Route } from 'next'
import Link from 'next/link'
import { ArrowRight, CalendarDays, CloudOff, ListChecks, Users } from 'lucide-react'

import { STATUS_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import Reisefoto from '@/components/trips/organisieren/Reisefoto'
import { StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { reiseOrte } from '@/lib/trips/reise-orte'
import { motivVariante } from '@/lib/ui/motiv-variante'
import { cn } from '@/lib/utils'
import type { TripSource, TripSummary } from '@/types/trips'

const ABZEICHEN =
  'inline-flex min-w-0 items-center gap-1.5 rounded-2xl bg-[rgb(9_26_22/0.78)] px-2.5 py-1 text-xs font-semibold text-white ring-1 ring-inset ring-white/25'

export default function Reisekarte({
  reise,
  href,
  quelle,
  schale = false,
  ueberschrift = 'h2',
}: {
  reise: TripSummary
  href: Route
  quelle: TripSource
  schale?: boolean
  ueberschrift?: 'h2' | 'h3'
}) {
  const Titel = ueberschrift
  const ziel = reise.stages[0]
  const zeitraum = reisezeitraumAnzeigen(reise.startDate, reise.endDate)

  return (
    <div
      data-motiv={motivVariante(reise.id)}
      className={cn(
        'reisekarte-bild group relative flex h-full min-w-0 flex-col rounded-[26px] bg-white',
        !schale && 'border border-line-200 shadow-[0_12px_40px_rgba(15,46,42,0.06)]',
      )}
    >
      <div className="relative flex aspect-[16/10] w-full grow flex-col justify-between">
        <span className="absolute inset-0 overflow-hidden rounded-t-[25px] bg-surface-100 [&>img]:h-full [&>img]:w-full [&>img]:object-cover motion-safe:[&>img]:transition-transform motion-safe:[&>img]:duration-500 motion-safe:group-hover:[&>img]:scale-[1.04]">
          <Reisefoto ziel={ziel} breite={720} hoehe={450} />
        </span>
        <div className={cn('relative flex flex-wrap items-start gap-1.5 p-3', schale && 'reisekarte-abzeichen pr-16')}>
          <span className={ABZEICHEN}>{STATUS_BEZEICHNUNG[reise.status]}</span>
          <span className={ABZEICHEN}>
            <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {zeitraum ?? 'Zeitraum noch offen'}
          </span>
          {quelle === 'guest' ? (
            <span className={ABZEICHEN}>
              <CloudOff aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              Nur auf diesem Gerät
            </span>
          ) : null}
        </div>
        <div className="reisekarte-text relative bg-[linear-gradient(to_top,rgb(9_26_22/0.86)_0,rgb(9_26_22/0.62)_calc(100%-3.5rem),transparent_100%)] px-4 pb-4 pr-14 pt-14 text-white sm:px-5 sm:pr-14">
          <Titel className="hyphens-auto break-words text-xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-2xl">
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 after:z-[1]"
              data-reisekarte-link
            >
              {reise.title}
            </Link>
          </Titel>
          <p className="mt-1 hyphens-auto break-words text-sm leading-5 text-white">{reiseOrte(reise)}</p>
        </div>
        <StadtbildNachweis ziel={ziel} ecke="unten-rechts" richtung="oben" />
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-sm leading-5 text-ink-800">
          <span className="flex min-w-0 items-center gap-2">
            <Users aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />
            {reise.travellers} {reise.travellers === 1 ? 'Person' : 'Personen'}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            <ListChecks aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />
            {reise.dayCount} {reise.dayCount === 1 ? 'Tag' : 'Tage'}{reise.itemCount > 0 ? ` · ${reise.itemCount} ${reise.itemCount === 1 ? 'Planpunkt' : 'Planpunkte'}` : ''}
          </span>
        </div>
        <span aria-hidden="true" className="reisekarte-pfeil grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-100 text-brand-800 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5">
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </div>
  )
}
