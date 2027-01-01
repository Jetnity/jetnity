'use client'

import { useId, useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'

import OrganisierenBestand from '@/components/trips/organisieren/OrganisierenBestand'
import { organisierenBestand } from '@/lib/trips/organisieren/bestand'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import type { Trip, TripItem } from '@/types/trips'

const GRUPPEN = [
  { key: 'fluege', titel: 'Flüge' },
  { key: 'unterkunft', titel: 'Unterkünfte' },
  { key: 'aktivitaeten', titel: 'Aktivitäten' },
  { key: 'mietwagen', titel: 'Mietwagen' },
  { key: 'verbindungen', titel: 'Verbindungen' },
] as const satisfies readonly { key: Suchkategorie; titel: string }[]

/**
 * Kompakter Bestand im Reiseplan. Dieselbe Ableitung wie zuvor in Organisieren:
 * Preis, Buchungsstand und Deduplizierung bleiben unverändert. Eine Zeile öffnet
 * den vorhandenen Eintrag; sie legt nichts neu an und schreibt nichts.
 */
export default function InDeinerReise({
  reise,
  ohneTag,
  onItem,
}: {
  reise: Trip
  ohneTag: readonly TripItem[]
  onItem?: (itemId: string) => void
}) {
  const id = useId()
  const [offen, setOffen] = useState(false)
  const gruppen = useMemo(
    () => GRUPPEN.map((gruppe) => ({ ...gruppe, eintraege: organisierenBestand(reise, ohneTag, gruppe.key) })),
    [reise, ohneTag],
  )
  const anzahl = gruppen.reduce((summe, gruppe) => summe + gruppe.eintraege.length, 0)
  if (anzahl === 0) return null
  const inhaltId = `${id}-inhalt`
  return (
    <section data-in-deiner-reise="" aria-labelledby={`${id}-titel`} className="mb-6 min-w-0">
      <button
        type="button"
        id={`${id}-titel`}
        className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-control px-1 py-2 text-left"
        data-in-deiner-reise-klapp=""
        aria-expanded={offen}
        aria-controls={inhaltId}
        onClick={() => setOffen((wert) => !wert)}
      >
        <span className="min-w-0">
          <span className="block hyphens-auto text-subtitle text-foreground [overflow-wrap:anywhere]">Reservierungen</span>
          <span className="mt-0.5 block text-meta text-muted-foreground">
            {anzahl} {anzahl === 1 ? 'Eintrag' : 'Einträge'}
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${offen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div id={inhaltId} hidden={!offen}>
        <div className="mt-4 grid min-w-0 gap-6">
          {gruppen.map((gruppe) => (
            gruppe.eintraege.length > 0 ? (
              <OrganisierenBestand
                key={gruppe.key}
                kategorie={gruppe.key}
                eintraege={gruppe.eintraege}
                titel={gruppe.titel}
                onItem={onItem}
              />
            ) : null
          ))}
        </div>
      </div>
    </section>
  )
}
