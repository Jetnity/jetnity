'use client'

import { useId } from 'react'
import { Route } from 'lucide-react'
import { datumKurz } from '@/lib/trips/datum-anzeige'
import { eintragVorgabe } from '@/lib/trips/organisieren/offen'
import { abschnittOrt, type ReiseAbschnitt } from '@/lib/providers/omio/reise'
import type { Trip } from '@/types/trips'
import Fahrplan from './omio/Fahrplan'
import { useEintragen } from './OrganisierenKontext'
import SelbstEintragen from './SelbstEintragen'

/**
 * Verbindungen, solange kein Anbieter antwortet: die offenen Strecken der Reise, jede mit dem Weg, sie selbst
 * einzutragen. Eine leere Suchmaske würde nur zu einer Absage führen.
 */
export default function StreckenOhneSuche({ reise, abschnitte, satz, kanteId, erneut }: {
  reise: Trip
  abschnitte: readonly (ReiseAbschnitt & { offen: boolean })[]
  satz?: string | null
  kanteId?: string
  erneut: () => void
}) {
  const titelId = useId()
  const eintragen = useEintragen()
  // Hin- und Rückreise stehen unter «Flüge».
  const offene = abschnitte.filter((s) => (s.offen && s.kanteId.startsWith('connection:')) || s.kanteId === kanteId)
    .sort((a, b) => Number(b.kanteId === kanteId) - Number(a.kanteId === kanteId))
  return <>
    <section aria-labelledby={titelId} className="min-w-0" data-verbindungen-ohne-suche="">
      <h3 id={titelId} className="text-title text-foreground">Verbindungen planen</h3>
      <div className="mt-1 flex min-w-0 flex-wrap items-center justify-between gap-x-6">
        <p role="status" className="min-w-0 text-body text-muted-foreground">{satz ? `${satz} ` : null}Die Verbindungssuche ist gerade nicht verfügbar.</p>
        <button type="button" onClick={erneut} className="min-h-11 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground">Erneut versuchen</button>
      </div>
      {offene.length > 0 ? (
        <ul className="mt-3 divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
          {offene.map((s) => {
            const von = abschnittOrt(s.von), nach = abschnittOrt(s.nach)
            const vorgabe = eintragVorgabe(reise, 'verbindungen', { datum: s.datum, von: { ...s.von, anzeige: von, placeId: s.von.placeId ?? null }, nach: { ...s.nach, anzeige: nach, placeId: s.nach.placeId ?? null } })
            return (
              <li key={s.kanteId} className="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-4 sm:p-5 md:grid-cols-[2.75rem_minmax(0,1fr)_auto] md:items-center md:px-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-foreground"><Route className="h-5 w-5" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h4 className="text-subtitle text-foreground [overflow-wrap:anywhere]">{von} → {nach}</h4>
                  <p className="mt-0.5 text-body text-muted-foreground">{s.datum ? datumKurz(s.datum) : 'Datum noch offen'}</p>
                  <Fahrplan von={s.von} nach={s.nach} />
                </div>
                {eintragen && vorgabe ? (
                  <button type="button" onClick={() => eintragen(vorgabe)}
                    className="col-span-full inline-flex min-h-11 w-full items-center justify-center rounded-full border border-input bg-card px-5 py-2 text-center text-sm font-semibold text-foreground transition-colors hover:bg-muted md:col-span-1 md:w-auto">
                    Verbindung eintragen<span className="sr-only">: {von} nach {nach}</span>
                  </button>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </section>
    {offene.length === 0 ? <SelbstEintragen kategorie="verbindungen" vorgabe={eintragVorgabe(reise, 'verbindungen')} /> : null}
  </>
}
