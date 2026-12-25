'use client'

import { ChevronRight, Plus } from 'lucide-react'

import { PlanpunktStatus } from '@/components/trips/LeistungsStatus'
import { datumMitWochentag } from '@/lib/trips/datum-anzeige'
import { eintragZeile, type PlanStrecke } from '@/lib/trips/reiseplan'
import type { TripItem } from '@/types/trips'
import { HAUPTKNOPF, NEBENKNOPF } from './knoepfe'
import { EintragSymbol } from './PlanEintrag'

const HINWEIS = {
  mehrdeutig: 'Diese Strecke kommt in deiner Route mehrfach vor. Öffne sie über den Tag, an dem du reist.',
  'nicht-verfuegbar': 'Diese Strecke gibt es in deiner Route nicht mehr.',
  unlesbar: 'Der Link zu dieser Strecke ist unvollständig. Wähle sie in deiner Route.',
}

export function StreckenHinweis({ art }: { art: keyof typeof HINWEIS }) {
  return <p role="status" data-u1c-kante-hinweis={art} className="rounded-control bg-muted px-4 py-3 text-body text-foreground">{HINWEIS[art]}</p>
}

/** Eine Strecke zwischen zwei Aufenthalten: was eingetragen ist, oder wie du sie ergänzt. */
export default function Strecke({ strecke, schluessel, onItem, onEintragen, onSuchen }: {
  strecke: PlanStrecke
  schluessel: string
  onItem?: (id: string) => void
  onEintragen?: (ausloeser: HTMLElement) => void
  onSuchen?: () => void
}) {
  const { eintrag, kandidaten, von, nach, datum } = strecke
  return (
    <div data-u1c-kante-detail={schluessel} className="mt-2 min-w-0">
      <h2 className="text-title text-foreground [overflow-wrap:anywhere]">{von} → {nach}</h2>
      <p className="mt-1 text-body text-muted-foreground">{datum ? `Ankunft laut Plan: ${datumMitWochentag(datum)}` : 'Datum noch offen'}</p>

      {eintrag ? <Karte punkt={eintrag} onItem={onItem} /> : (
        <p className="mt-5 text-body text-foreground">
          {kandidaten.length > 0 ? 'Um dieses Datum steht schon etwas im Plan. Ergänze dort Start und Ziel, wenn es zu dieser Strecke gehört.' : 'Für diese Strecke ist noch nichts eingetragen.'}
        </p>
      )}
      {kandidaten.map((punkt) => <Karte key={punkt.id} punkt={punkt} onItem={onItem} />)}

      <div className="mt-5 flex min-w-0 flex-wrap gap-2">
        {!eintrag && onEintragen ? <button type="button" onClick={(ereignis) => onEintragen(ereignis.currentTarget)} className={HAUPTKNOPF}><Plus className="h-4 w-4" aria-hidden="true" />Verbindung eintragen</button> : null}
        {onSuchen ? <button type="button" data-u1c-alle-verbindungen onClick={onSuchen} className={NEBENKNOPF}>{eintrag ? 'Andere Verbindungen suchen' : 'Verbindungen suchen'}</button> : null}
      </div>
    </div>
  )
}

function Karte({ punkt, onItem }: { punkt: TripItem; onItem?: (id: string) => void }) {
  return (
    <button type="button" data-strecke-eintrag={punkt.id} disabled={!onItem} onClick={() => onItem?.(punkt.id)} className="mt-5 flex w-full min-w-0 items-center gap-3 rounded-card border border-input bg-card p-4 text-left hover:border-foreground">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"><EintragSymbol punkt={punkt} className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1">
        <strong className="block text-subtitle text-foreground [overflow-wrap:anywhere]">{punkt.title}</strong>
        <span className="mt-0.5 block text-meta text-muted-foreground [overflow-wrap:anywhere]">{eintragZeile(punkt, null)}</span>
        <span className="mt-2 block"><PlanpunktStatus punkt={punkt} /></span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  )
}
