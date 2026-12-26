'use client'

import { useContext, useMemo, useState, type ReactNode } from 'react'
import { ListTree, Map as Karte } from 'lucide-react'

import PlanKartenplatz, { PlanKartenKontext } from '@/components/trips/reisekarte/PlanKartenplatz'
import { tripMapStops } from '@/lib/maps/trip-map'
import type { KartenPosition, KartenVerbindung } from '@/lib/maps/etappen-kartenauswahl'
import type { PlanStrecke } from '@/lib/trips/reiseplan'
import type { RouteZeile } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import type { Trip } from '@/types/trips'
import Etappenkarte from './Etappenkarte'

/**
 * Links der Plan, rechts die Karte. Ohne eine einzige Kartenposition gibt es keine Karte,
 * und der Plan nimmt die ganze Breite.
 */
export default function PlanRahmen({ reise, route, strecken, etappeId, tagId, verbindung, umschalten, setzen, onAbbrechen, onAuswahl, onEdge, onSuche, onPosition, children }: {
  reise: Trip
  route: RouteZeile[]
  strecken: readonly PlanStrecke[]
  etappeId: string | null
  tagId?: string
  verbindung?: KartenVerbindung
  /** Schmal lässt sich zwischen Liste und Karte wechseln. Nur in der Route sinnvoll. */
  umschalten: boolean
  /** Eine Position für ein neues Ziel wird auf der Karte gewählt. */
  setzen: boolean
  onAbbrechen: () => void
  onAuswahl: (id: string, tagId?: string) => void
  onEdge?: (kanteId: string, tagId: string) => void
  onSuche?: (kategorie: 'unterkunft' | 'aktivitaeten', etappeId: string) => void
  onPosition: (position: KartenPosition) => void
  children: ReactNode
}) {
  const [gewaehlt, setGewaehlt] = useState<'liste' | 'karte'>('liste')
  const anbieterKarte = useContext(PlanKartenKontext) !== null
  const hatOrte = useMemo(() => tripMapStops(reise).some((stop) => stop.position), [reise])
  const karte = hatOrte || anbieterKarte || setzen
  const zeigt = karte && (setzen || (umschalten && gewaehlt === 'karte')) ? 'karte' : 'liste'
  const auswaehlen = (id: string) => {
    setGewaehlt('liste')
    const lauf = route.find((zeile) => zeile.art === 'lauf' && zeile.stageId === id)
    onAuswahl(id, lauf?.art === 'lauf' ? lauf.tagIds[0] : undefined)
  }

  return (
    <div className="et-atlas" data-trip-atlas data-workspace-plan-layout="premium-b">
      {karte && umschalten && !setzen ? (
        <div className="et-mobile-tabs" role="group" aria-label="Darstellung">
          <button type="button" aria-pressed={zeigt === 'liste'} onClick={() => setGewaehlt('liste')}><ListTree className="h-4 w-4" aria-hidden="true" />Liste</button>
          <button type="button" aria-pressed={zeigt === 'karte'} onClick={() => setGewaehlt('karte')}><Karte className="h-4 w-4" aria-hidden="true" />Karte</button>
        </div>
      ) : null}
      <div className="et-board" data-karte={karte || undefined} data-zeigt={zeigt}>
        <div className="et-panel" data-plan-rahmen="">{children}</div>
        {karte ? (
          <div className="et-map-wrap">
            <PlanKartenplatz reise={reise} route={route} etappe={etappeId ?? undefined} tag={tagId} verbindung={verbindung} setzen={setzen}
              hinreise={strecken.some((strecke) => strecke.art === 'outbound')} rueckreise={strecken.some((strecke) => strecke.art === 'return')}
              onAuswahl={auswaehlen} onSuche={onSuche} onEdge={onEdge} onPosition={onPosition}>
              <Etappenkarte reise={reise} auswahl={etappeId} verbindung={verbindung} onAuswahl={auswaehlen} setzen={setzen} onAbbrechen={onAbbrechen} onPosition={onPosition} />
            </PlanKartenplatz>
          </div>
        ) : null}
      </div>
    </div>
  )
}
