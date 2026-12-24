import type { Route } from 'next'
import Link from 'next/link'
import { ArrowRight, Plus } from 'lucide-react'

import Reisefoto from '@/components/trips/organisieren/Reisefoto'
import { StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import { naechsteReiseAus } from '@/lib/account/naechste-reise'
import { etappenZeitraumAnzeigen, mitSatzpunkt } from '@/lib/trips/datum-anzeige'
import type { TripSummary } from '@/types/trips'

/**
 * The account landing never fetches a second trip list. Supplied rows are an already-read collection.
 * Das Bild ist das Foto der ersten Etappe der fortgesetzten Reise, sonst das neutrale Motiv. Der Verlauf trägt
 * die weisse Schrift: auf schmalen Bildschirmen über die ganze Fläche, auf breiten nur auf der Textseite.
 * Die Schaltflächen haben einen festen Radius: Bei 200 % Schrift sind sie mehrzeilig, und eine volle Rundung schnitte den Text an.
 */
export default function PersoenlicherReiseeinstieg({
  reisen,
  weitereReisen = false,
}: {
  reisen?: readonly TripSummary[]
  weitereReisen?: boolean
}) {
  // Without a device calendar, choose the last edited open trip; do not claim it is the next departure.
  const fortsetzung = reisen ? naechsteReiseAus(reisen, null)?.reise : null
  const erstesMal = reisen?.length === 0 && !weitereReisen
  const nurArchiv = reisen !== undefined && !fortsetzung && !erstesMal
  const zeitraum = fortsetzung ? etappenZeitraumAnzeigen(fortsetzung.startDate, fortsetzung.endDate) : null

  const ziel = fortsetzung?.stages[0]

  return (
    <section aria-label="Dein nächster Schritt" data-reiseeinstieg data-motiv="1" className="relative flex min-w-0 flex-col justify-end rounded-panel text-white sm:min-h-[22rem]">
      <span className="absolute inset-0 overflow-hidden rounded-panel bg-[rgb(9_26_22)]">
        <span className="absolute inset-x-0 top-0 h-60 sm:h-full [&>img]:h-full [&>img]:w-full [&>img]:object-cover">
          <Reisefoto ziel={ziel} groesse="gross" breite={1440} hoehe={960} sofort />
          <span aria-hidden="true" className="absolute inset-x-0 -bottom-px top-0 bg-[linear-gradient(to_top,rgb(9_26_22)_0,rgb(9_26_22/0.74)_4.5rem,transparent_8rem)] sm:bg-[linear-gradient(90deg,rgb(9_26_22/0.9)_0,rgb(9_26_22/0.7)_36rem,rgb(9_26_22/0.08)_max(100%,54rem))]" />
        </span>
      </span>
      <div className="relative min-w-0 px-5 pb-14 pt-44 sm:max-w-[36rem] sm:px-8 sm:py-9">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.13em] text-citrus-400">Deine Reise beginnt hier</p>
          <h2 className="mt-2 break-words text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
            {fortsetzung ? fortsetzung.title : erstesMal ? 'Beginne deine erste Reise.' : nurArchiv ? 'Wohin geht deine nächste Reise?' : 'Dein Plan. Dein nächster Schritt.'}
          </h2>
          <p className="mt-3 max-w-prose text-base leading-7 text-white">
            {fortsetzung
              ? `${mitSatzpunkt(`Hier hast du zuletzt weitergeplant${zeitraum ? ` · ${zeitraum}` : ''}`)} Öffne deinen Reiseplan und mache dort weiter.`
              : erstesMal
                ? 'Wähle ein Ziel und deinen Zeitraum. Danach bringst du Route, Unterkunft und Erlebnisse in deinem Reiseplan zusammen.'
                : nurArchiv
                  ? 'Beginne einen neuen Reiseplan oder öffne deine gespeicherten Reisen.'
                  : 'Setze eine gespeicherte Reise fort oder beginne mit einem neuen Ziel. Deine Reisen bleiben an einem Ort.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {fortsetzung || reisen === undefined ? (
              <Link href={fortsetzung ? `/reisen/${fortsetzung.id}` as Route : '/reisen'} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[1.75rem] bg-citrus-400 px-5 py-3 text-sm font-semibold text-brand-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                Reise fortsetzen <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : null}
            <Link href="/planen" className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[1.75rem] px-5 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${fortsetzung || reisen === undefined ? 'border border-white/60 bg-[rgb(9_26_22/0.55)] text-white hover:bg-[rgb(9_26_22/0.8)]' : 'bg-citrus-400 text-brand-900'}`}>
              <Plus className="h-4 w-4" aria-hidden="true" />{erstesMal ? 'Erste Reise beginnen' : 'Neue Reise beginnen'}
            </Link>
            {nurArchiv ? <Link href="/reisen?archiv=archiv" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-white underline underline-offset-4">Archivierte Reisen ansehen</Link> : null}
          </div>
        </div>
      </div>
      <StadtbildNachweis ziel={ziel} groesse="gross" ecke="unten-rechts" richtung="oben" />
    </section>
  )
}
