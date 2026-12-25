// components/trips/TwelveGoAffiliateLinks.tsx
//
// Eine Fläche für benachbarte Zielvorkommen. Der Link wird erst beim
// Klick verlassen. Im Standardpfad lädt vorher nichts von 12Go.
// Die separat freigeschaltete Vorschau lädt allgemeine Fahrpläne serverseitig.

import { ArrowUpRight } from 'lucide-react'

import { ORGANISIEREN_FLAECHE_KLASSE, ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'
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

function Ausgang({ kante }: { kante: TwelveGoKante }) {
  return (
    <a href={kante.href} target="_blank" rel="noopener noreferrer sponsored" data-twelve-go-art={kante.art} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
      {kante.art === 'route' ? kante.aktion : 'Bei 12Go suchen'}
      <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neuer Tab</span>
    </a>
  )
}

export default function TwelveGoAffiliateLinks({ reise }: { reise: Trip }) {
  // Build-time UI opt-in; the server independently requires its own explicit flag.
  if (process.env.NEXT_PUBLIC_TWELVE_GO_TIMETABLE_ENABLED === 'true') {
    return <TwelveGoTimetable reise={reise} />
  }
  const kanten = twelveGoKantenFuerReise(reise)
  if (kanten.length === 0) return null
  // Strecken ohne geprüfte Zuordnung öffnen alle dieselbe Suche: ein Link genügt.
  const zugeordnet = kanten.filter((kante) => kante.art === 'route')
  const allgemein = kanten.filter((kante) => kante.art === 'generic')

  return (
    <section
      aria-label="Externe 12Go-Suche"
      data-organisieren-flaeche="twelve-go"
      data-twelve-go-affiliate="1"
      className={ORGANISIEREN_FLAECHE_KLASSE}
    >
      <h2 className="text-title text-foreground">Verbindungen bei 12Go</h2>
      <p className="mt-1 max-w-prose text-body text-muted-foreground">
        12Go öffnet sich in einem neuen Tab. Strecke, Datum und Reisende gibst du dort ein, auch die Buchung läuft dort.
      </p>
      <ul className="mt-4 divide-y divide-border text-body text-foreground">
        {zugeordnet.map((kante) => (
          <li key={kante.id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0">
            <Strecke kante={kante} />
            <Ausgang kante={kante} />
          </li>
        ))}
        {allgemein.length > 0 ? (
          <li className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
            <span className="grid min-w-0 gap-1">{allgemein.map((kante) => <Strecke key={kante.id} kante={kante} />)}</span>
            <Ausgang kante={allgemein[0]!} />
          </li>
        ) : null}
      </ul>
      <p className="mt-4 max-w-prose text-meta text-muted-foreground">Preise und Plätze kommen von 12Go. Bei einer Buchung kann Jetnity eine Provision erhalten.</p>
    </section>
  )
}
