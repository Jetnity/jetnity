// components/trips/TwelveGoAffiliateLinks.tsx
//
// Eine Fläche für benachbarte Zielvorkommen. Der Link wird erst beim
// Klick verlassen. Im Standardpfad lädt vorher nichts von 12Go.
// Auch die Vorschau verwendet ausschliesslich einen manuellen Ausgang.

import TwelveGoLink from './organisieren/omio/TwelveGoLink'

import { ORGANISIEREN_FLAECHE_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import { twelveGoKantenFuerReise, type TwelveGoKante } from '@/lib/providers/twelve-go/affiliate/kanten'
import { datumKurz } from '@/lib/trips/datum-anzeige'
import type { Trip } from '@/types/trips'
import TwelveGoTimetable from '@/components/trips/TwelveGoTimetable'

function Strecke({ kante }: { kante: TwelveGoKante }) {
  return (
    <span data-twelve-go-kante={kante.id} data-geplant={kante.geplantesDatum ?? ''}>
      {kante.vonName} → {kante.nachName}{kante.geplantesDatum ? ` · geplant am ${datumKurz(kante.geplantesDatum)}` : ''}
    </span>
  )
}

export default function TwelveGoAffiliateLinks({ reise }: { reise: Trip }) {
  if (process.env.NEXT_PUBLIC_TWELVE_GO_TIMETABLE_ENABLED === 'true') {
    return <TwelveGoTimetable reise={reise} />
  }
  const kanten = twelveGoKantenFuerReise(reise)
  if (kanten.length === 0) return null

  return (
    <section
      aria-label="Externe 12Go-Suche"
      data-organisieren-flaeche="twelve-go"
      data-twelve-go-affiliate="1"
      className={ORGANISIEREN_FLAECHE_KLASSE}
    >
      <h2 className="text-title text-foreground">Verbindungen bei 12Go</h2>
      <p className="mt-1 max-w-prose text-body text-muted-foreground">
        12Go öffnet sich in einem neuen Tab. Strecke, Datum und Reisende gibst du dort ein. Wähle die Währung bei 12Go, auch die Buchung läuft dort.
      </p>
      <ul className="mt-4 divide-y divide-border text-body text-foreground">
        <li className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <span className="grid min-w-0 gap-1">{kanten.map((kante) => <Strecke key={kante.id} kante={kante} />)}</span>
          <TwelveGoLink />
        </li>
      </ul>
      <p className="mt-4 max-w-prose text-meta text-muted-foreground">Preise und Plätze kommen von 12Go. Bei einer Buchung kann Jetnity eine Provision erhalten.</p>
    </section>
  )
}
