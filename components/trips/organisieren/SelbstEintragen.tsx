'use client'

import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import { useEintragen } from './OrganisierenKontext'

const TEXTE: Record<Suchkategorie, { satz: string; knopf: string }> = {
  fluege: { satz: 'Trag den Flug selbst ein, dann steht er mit Datum und Strecke in deinem Reiseplan.', knopf: 'Flug eintragen' },
  unterkunft: { satz: 'Trag die Unterkunft selbst ein, dann zählen die Nächte als geplant.', knopf: 'Unterkunft eintragen' },
  aktivitaeten: { satz: 'Trag deine Aktivität selbst ein und gib ihr einen Tag im Reiseplan.', knopf: 'Aktivität eintragen' },
  verbindungen: { satz: 'Trag Zug, Bus, Fähre oder Flug selbst ein, dann ist die Strecke geplant.', knopf: 'Verbindung eintragen' },
  mietwagen: { satz: 'Trag den Mietwagen selbst ein, dann stehen Abholung und Rückgabe in deinem Reiseplan.', knopf: 'Mietwagen eintragen' },
}

/** Der Weg neben der Suche: bereits Gebuchtes oder woanders Gefundenes in den Reiseplan eintragen. */
export default function SelbstEintragen({ kategorie, vorgabe, titel = 'Schon gebucht oder woanders gefunden?' }: {
  kategorie: Suchkategorie
  vorgabe: EintragVorgabe | null
  titel?: string
}) {
  const eintragen = useEintragen()
  if (!eintragen || !vorgabe) return null
  return (
    <div data-selbst-eintragen={kategorie} className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-card border border-border bg-card p-4 sm:p-6">
      <div className="min-w-0 flex-1 basis-72">
        <h3 className="text-subtitle text-foreground">{titel}</h3>
        <p className="mt-0.5 text-body text-muted-foreground">{TEXTE[kategorie].satz}</p>
      </div>
      <button
        type="button"
        onClick={() => eintragen(vorgabe)}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-input bg-card px-5 py-2 text-center text-sm font-semibold text-foreground transition-colors hover:bg-muted sm:w-auto"
      >
        {TEXTE[kategorie].knopf}
      </button>
    </div>
  )
}
