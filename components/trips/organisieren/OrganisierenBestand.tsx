'use client'

import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'

import { Preis } from '@/components/ui/preis'
import { LeistungsStatus } from '@/components/trips/LeistungsStatus'
import type { BestandEintrag } from '@/lib/trips/organisieren/bestand'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'

const ZAHLWORT: Record<Suchkategorie, [string, string]> = {
  fluege: ['Flug', 'Flüge'],
  unterkunft: ['Unterkunft', 'Unterkünfte'],
  aktivitaeten: ['Aktivität', 'Aktivitäten'],
  mietwagen: ['Mietwagen', 'Mietwagen'],
  verbindungen: ['Verbindung', 'Verbindungen'],
}

const SICHTBAR = 3

/** Eine fehlende Preisangabe braucht keinen Hinweis; ein unlesbarer Preis wird als solcher genannt. */
function PreisText({ preis }: { preis: BestandEintrag['preis'] }) {
  if (preis.art === 'ohne') return null
  return preis.art === 'preis'
    ? <Preis betrag={preis.betrag} waehrung={preis.waehrung} className="max-w-full whitespace-normal text-body font-semibold text-foreground" />
    : <span className="text-meta text-muted-foreground">Preis nicht lesbar</span>
}

/** Was in dieser Kategorie schon in der Reise steht. Preis und Buchungsstand kommen unverändert aus dem Bestand. */
export default function OrganisierenBestand({
  kategorie,
  eintraege,
  onItem,
  titel,
}: {
  kategorie: Suchkategorie
  eintraege: readonly BestandEintrag[]
  onItem?: (itemId: string) => void
  /** Gruppenüberschrift im Reiseplan. Ohne Angabe bleibt der bisherige Bestandstitel. */
  titel?: string
}) {
  const id = useId()
  const [alle, setAlle] = useState(false)
  if (eintraege.length === 0) return null
  const sichtbar = alle ? eintraege : eintraege.slice(0, SICHTBAR)
  const zeile = 'org-bestand-zeile grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-4 text-left sm:px-6'
  return (
    <section aria-labelledby={`${id}-titel`} data-organisieren-bestand={kategorie} className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 id={`${id}-titel`} className="text-title text-foreground">{titel ?? ZAHLWORT[kategorie][1]}</h3>
        <p className="text-meta text-muted-foreground">{eintraege.length} {ZAHLWORT[kategorie][eintraege.length === 1 ? 0 : 1]}</p>
      </div>
      <div className="mt-4 overflow-hidden rounded-card border border-border bg-card">
        <ul className="divide-y divide-border">
          {sichtbar.map((eintrag) => {
            const inhalt = (
              <>
                <span className="min-w-0">
                  <span className="block text-subtitle text-foreground [overflow-wrap:anywhere]">{eintrag.titel}</span>
                  {eintrag.wann ? <span className="mt-0.5 block text-body text-muted-foreground">{eintrag.wann}</span> : null}
                  <span className="mt-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
                    <LeistungsStatus stand={eintrag.stand === 'gebucht' ? 'vom_nutzer_markiert' : 'unverbindliches_angebot'} text={eintrag.standText} />
                    <PreisText preis={eintrag.preis} />
                  </span>
                </span>
                {onItem ? <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
              </>
            )
            return (
              <li key={eintrag.id}>
                {onItem ? (
                  <button type="button" className={`${zeile} transition-colors hover:bg-muted focus-visible:outline-offset-[-4px]`} onClick={() => onItem(eintrag.id)}>
                    {inhalt}
                    <span className="sr-only">Im Reiseplan öffnen</span>
                  </button>
                ) : (
                  <div className={zeile}>{inhalt}</div>
                )}
              </li>
            )
          })}
        </ul>
        {eintraege.length > SICHTBAR ? (
          <div className="border-t border-border px-4 sm:px-6">
            <button type="button" className="min-h-11 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground"
              aria-expanded={alle} onClick={() => setAlle((wert) => !wert)}>
              {alle ? 'Weniger anzeigen' : `Alle ${eintraege.length} anzeigen`}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}
