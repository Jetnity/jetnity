'use client'

import { InlineSecondaryAction } from '../TripControls'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import { useEintragen } from './OrganisierenKontext'

const TEXTE: Record<Suchkategorie, string> = {
  fluege: 'Bereits gebuchten Flug eintragen',
  unterkunft: 'Unterkunft eintragen',
  aktivitaeten: 'Aktivität eintragen',
  verbindungen: 'Verbindung eintragen',
  mietwagen: 'Mietwagen eintragen',
}

export default function SelbstEintragen({ kategorie, vorgabe }: {
  kategorie: Suchkategorie
  vorgabe: EintragVorgabe | null
}) {
  const eintragen = useEintragen()
  if (!eintragen || !vorgabe) return null
  return (
    <div data-selbst-eintragen={kategorie}>
      <InlineSecondaryAction onClick={() => eintragen(vorgabe)}>{TEXTE[kategorie]}</InlineSecondaryAction>
    </div>
  )
}
