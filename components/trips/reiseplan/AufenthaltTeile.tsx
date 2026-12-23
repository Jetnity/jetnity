'use client'

import { ArrowDownToLine, ArrowUpFromLine, BedDouble, MapPin, Plus } from 'lucide-react'
import type { Trip, TripItem, TripItemKind } from '@/types/trips'
import { AUFENTHALT_TEILE, aufenthaltTeile, planungsstand, unterkunftNaechte, type AufenthaltEintrag, type AufenthaltTeil } from '@/lib/trips/aufenthalt'
import { datumMitWochentag, mitSatzpunkt } from '@/lib/trips/datum-anzeige'
import { GespeicherterPreisstand } from '@/components/trips/LeistungsStatus'
import { gespeicherterPreis } from '@/lib/trips/kostenbild'
import { MOBILITY_MODE_BEZEICHNUNG } from '@/lib/mobility/domain'
import { dauerFuerPunkt } from '@/lib/trips/endpunkt-zeitzonen'

const titel = { ankommen: 'Ankommen', bleiben: 'Hier bleiben', unternehmen: 'Hier unternehmen', weiterreisen: 'Weiterreisen' }
const symbole = { ankommen: ArrowDownToLine, bleiben: BedDouble, unternehmen: MapPin, weiterreisen: ArrowUpFromLine }
const arten: Record<string, TripItemKind> = { ankommen: 'transfer', bleiben: 'stay', unternehmen: 'activity', weiterreisen: 'transfer' }
function zeit(datum: string | null, uhrzeit: string | null) {
  return [datumMitWochentag(datum) ?? 'Datum offen', uhrzeit ? `${uhrzeit} Uhr` : 'Uhrzeit offen'].join(' · ')
}

export default function AufenthaltTeile({ reise, stageId, dayId, onItem, onEdit, onAdd }: {
  reise: Trip; stageId: string; dayId?: string | null
  onItem?: (id: string) => void; onEdit?: (item: TripItem, trigger: HTMLButtonElement) => void; onAdd?: (kind: TripItemKind) => void
}) {
  const { teile, offen, mehrdeutig } = aufenthaltTeile(reise, stageId, dayId)
  const eintrag = (ansicht: AufenthaltEintrag, teil: AufenthaltTeil | 'offen') => {
    const { item, zeit: ortszeit, flugteil, verbindung, hinweis } = ansicht
    const ankunft = teil === 'ankommen'
    // View identity only: the edit callback still receives the unchanged original item.
    const fokus = JSON.stringify([stageId, dayId ?? null, teil, item.id, flugteil ?? null])
    const naechte = unterkunftNaechte(item)
    return <li key={`${item.id}:${flugteil ?? 'eintrag'}`} className="aufenthalt-eintrag" data-aufenthalt-item={item.id} data-aufenthalt-flugteil={flugteil}>
      <button type="button" className="aufenthalt-titel" onClick={() => onItem?.(item.id)} disabled={!onItem}>{item.title}</button>
      {verbindung && <p>{verbindung}</p>}
      {hinweis && <p>{hinweis}</p>}
      <p>{planungsstand(item, reise)}</p>
      {(item.originName || item.destinationName) && <p>{item.kind === 'rental_car' ? 'Mietwagen: Abholung / Rückgabe' : item.mobilityMode ? MOBILITY_MODE_BEZEICHNUNG[item.mobilityMode as keyof typeof MOBILITY_MODE_BEZEICHNUNG] : 'Verbindung'}: {item.originName || 'Start offen'} → {item.destinationName || 'Ziel offen'}</p>}
      <p>{item.kind === 'stay' ? 'Check-in' : item.kind === 'rental_car' ? 'Abholung' : ankunft ? 'Ankunft' : 'Beginn'}: {zeit(ortszeit.datum, ortszeit.uhrzeit)}</p>
      {item.kind === 'stay' && <p>Check-out: {zeit(item.endsOn, item.endsAt)} · {naechte === null ? 'Nächte noch offen' : `${naechte} ${naechte === 1 ? 'Nacht' : 'Nächte'}`}</p>}
      {item.kind === 'rental_car' && <p>Rückgabe: {mitSatzpunkt(zeit(item.endsOn, item.endsAt))} Dies ist kein Fahrtverlauf.</p>}
      {(item.kind === 'transfer' || item.kind === 'flight') && (() => {
        const dauer = dauerFuerPunkt(item)
        return <p data-rechnerische-dauer={dauer.art}>{dauer.art === 'bestimmt' ? dauer.text : 'Reisedauer offen · Zeitzonen nicht vollständig hinterlegt.'}</p>
      })()}
      {flugteil !== undefined && (item.routeItinerary?.legs.length ?? 0) > 1 && <p>Der Preis gilt für alle Flugteile dieses Eintrags zusammen.</p>}
      {gespeicherterPreis(item).art === 'ohne' && <p>Preis noch offen</p>}
      <GespeicherterPreisstand punkt={item} />
      {onEdit && <button type="button" className="aufenthalt-aktion" data-aufenthalt-bearbeiten={item.id} data-aufenthalt-fokus={fokus} onClick={event => onEdit(item, event.currentTarget)} aria-label={`${item.title} bearbeiten`}>Bearbeiten / einplanen</button>}
    </li>
  }
  return <div className="aufenthalt-teile" data-aufenthalt-teile>
    {mehrdeutig && <p role="status">Einige Einträge sind nicht eindeutig zugeordnet. Bitte prüfe den Tagesplan.</p>}
    {AUFENTHALT_TEILE.map(teil => {
      const Icon = symbole[teil]
      return <section key={teil} className="aufenthalt-teil" aria-label={titel[teil]} data-aufenthalt-teil={teil}>
        <h3><Icon size={20} aria-hidden="true" />{titel[teil]}</h3>
        {teile[teil].length ? <ul>{teile[teil].map(item => eintrag(item, teil))}</ul> : <p>Noch kein passender Eintrag.</p>}
        {onAdd && <button type="button" className="aufenthalt-aktion" data-aufenthalt-ergaenzen={teil} onClick={() => onAdd(arten[teil]!)}><Plus size={16} aria-hidden="true" />{teil === 'bleiben' ? 'Unterkunft ergänzen' : teil === 'unternehmen' ? 'Aktivität ergänzen' : 'Reiseabschnitt ergänzen'}</button>}
      </section>
    })}
    {offen.length > 0 && <section className="aufenthalt-teil" aria-label="Weitere Einträge"><h3>Weitere Einträge</h3><p>Bitte prüfe die Zuordnung dieser Einträge.</p><ul>{offen.map(item => eintrag(item, 'offen'))}</ul></section>}
  </div>
}
