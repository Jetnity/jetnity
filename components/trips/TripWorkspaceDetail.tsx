'use client'

import { useEffect, useRef, useState } from 'react'
import { CalendarArrowDown, PenLine, Search, Trash2 } from 'lucide-react'

import { PlanpunktStatus } from '@/components/trips/LeistungsStatus'
import { LoeschFrage, EintragSymbol, TagWaehlen } from '@/components/trips/reiseplan/PlanEintrag'
import { LOESCHKNOPF, NEBENKNOPF, TEXTKNOPF } from '@/components/trips/reiseplan/knoepfe'
import {
  BUCHUNG_BEDEUTUNG,
  BUCHUNG_WIRD_GESPEICHERT,
  bookingZeiger,
  bookingZeigerMerken,
  createBookingMemory,
  startBookingAction,
} from '@/components/trips/useBookingActionLifecycle'
import { Preis } from '@/components/ui/preis'
import { leistungsstand } from '@/lib/trips/angebot-buchung-anzeige'
import { kannBuchungMarkieren } from '@/lib/trips/buchung'
import { detailDomainFuerKind, itemTrust } from '@/lib/trips/detail'
import { gespeicherterPreis } from '@/lib/trips/kostenbild'
import { eintragArt, eintragFakten } from '@/lib/trips/reiseplan'
import { manuellBearbeitbar } from '@/lib/trips/trip-plan-integrated/manual'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import type { Trip, TripItem, TripItemKind } from '@/types/trips'

/** Solange nichts gebucht ist, führt ein Weg zu den Angeboten unter «Organisieren». */
const SUCHE: Record<Exclude<TripItemKind, 'note'>, { kategorie: Suchkategorie; text: string }> = {
  flight: { kategorie: 'fluege', text: 'Flüge vergleichen' },
  stay: { kategorie: 'unterkunft', text: 'Unterkünfte vergleichen' },
  activity: { kategorie: 'aktivitaeten', text: 'Aktivitäten entdecken' },
  transfer: { kategorie: 'verbindungen', text: 'Verbindungen suchen' },
  rental_car: { kategorie: 'mietwagen', text: 'Mietwagen vergleichen' },
}

/** Kopf und Angaben eines Eintrags: was es ist, wann es stattfindet, was es kostet. */
export default function TripWorkspaceDetail({ reise, punkt, sucheOffen = false }: { reise: Trip; punkt: TripItem; sucheOffen?: boolean }) {
  const tag = reise.days.find((kandidat) => kandidat.id === punkt.dayId) ?? null
  const preis = gespeicherterPreis(punkt)
  const fakten = eintragFakten(punkt, tag)
  return (
    <section aria-label="Eintrag" data-workspace-detail="item" data-detail-domain={detailDomainFuerKind(punkt.kind) ?? undefined} data-detail-item={punkt.id} data-detail-suche={sucheOffen ? 'ein' : 'aus'} data-item-kind={punkt.kind} data-item-ungeplant={tag ? 'nein' : 'ja'} className="min-w-0">
      <div className="flex min-w-0 items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground"><EintragSymbol punkt={punkt} className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-meta text-muted-foreground">{eintragArt(punkt)}</p>
          <h2 className="text-title text-foreground [overflow-wrap:anywhere]">{punkt.title}</h2>
          {punkt.kind === 'note' ? null : <p className="mt-2"><PlanpunktStatus punkt={punkt} /></p>}
        </div>
      </div>

      {fakten.length > 0 || preis.art !== 'ohne' || punkt.note ? (
        <dl className="mt-6 min-w-0 divide-y divide-border rounded-card border border-border bg-card">
          {fakten.map(({ name, wert }) => <Fakt key={name} name={name}>{wert}</Fakt>)}
          {preis.art === 'preis' ? (
            <Fakt name="Preis">
              <Preis betrag={preis.betrag} waehrung={preis.waehrung} className="font-semibold" />
              {(punkt.routeItinerary?.legs.length ?? 0) > 1 ? <span className="block text-meta text-muted-foreground">für alle Flüge dieses Eintrags zusammen</span> : null}
              {preis.quelle === 'nutzer' ? <span className="block text-meta text-muted-foreground">dein eigener Preis für den ganzen Aufenthalt</span> : null}
            </Fakt>
          ) : preis.art === 'ungueltig' ? <Fakt name="Preis">Nicht lesbar</Fakt> : null}
          {punkt.note ? <Fakt name={punkt.kind === 'note' ? 'Text' : 'Notiz'}><span className="whitespace-pre-line">{punkt.note}</span></Fakt> : null}
        </dl>
      ) : null}
      {itemTrust(punkt) === 'herkunft-vorhanden' ? <p className="mt-3 text-meta text-muted-foreground">Angaben des Anbieters vom Zeitpunkt, als du den Eintrag gespeichert hast.</p> : null}
    </section>
  )
}

/** Was sich mit dem Eintrag tun lässt. Rückfragen klappen direkt unter den Knöpfen auf. */
export function EintragAktionen({ reise, punkt, sucheOffen, onSuche, onBuchungsstatus, onBearbeiten, onVerschieben, onLoeschen }: {
  reise: Trip
  punkt: TripItem
  sucheOffen: boolean
  onSuche: (kategorie: Suchkategorie, vonTastatur: boolean) => void
  onBuchungsstatus?: (itemId: string, gebucht: boolean) => Promise<string | null>
  onBearbeiten?: (punkt: TripItem, ausloeser: HTMLElement) => void
  onVerschieben?: (punkt: TripItem, tagId: string) => Promise<string | null>
  onLoeschen: (punkt: TripItem) => void
}) {
  const [feld, setFeld] = useState<'verschieben' | 'loeschen' | null>(null)
  const verschiebenKnopf = useRef<HTMLButtonElement>(null)
  const loeschenKnopf = useRef<HTMLButtonElement>(null)
  const eingeplant = reise.days.some((tag) => tag.id === punkt.dayId)
  const gebucht = leistungsstand(punkt) === 'vom_nutzer_markiert'
  const suche = punkt.kind === 'note' ? null : SUCHE[punkt.kind]
  const zurueck = () => {
    const knopf = feld === 'verschieben' ? verschiebenKnopf : loeschenKnopf
    setFeld(null)
    knopf.current?.focus()
  }

  return (
    <div className="min-w-0" onKeyDown={(ereignis) => {
      if (ereignis.key !== 'Escape' || !feld) return
      ereignis.preventDefault()
      ereignis.stopPropagation()
      zurueck()
    }}>
      <div className="mt-6 flex min-w-0 flex-wrap items-center gap-2">
        {onBearbeiten && punkt.kind !== 'flight' && manuellBearbeitbar(punkt) ? <button type="button" data-detail-bearbeiten onClick={(ereignis) => onBearbeiten(punkt, ereignis.currentTarget)} className={NEBENKNOPF}><PenLine className="h-4 w-4" aria-hidden="true" />Bearbeiten</button> : null}
        {onVerschieben && reise.days.length > (eingeplant ? 1 : 0) ? <button ref={verschiebenKnopf} type="button" aria-expanded={feld === 'verschieben'} onClick={() => setFeld((bisher) => bisher === 'verschieben' ? null : 'verschieben')} className={NEBENKNOPF}><CalendarArrowDown className="h-4 w-4" aria-hidden="true" />{eingeplant ? 'Verschieben' : 'Einplanen'}</button> : null}
        <button ref={loeschenKnopf} type="button" aria-expanded={feld === 'loeschen'} onClick={() => setFeld((bisher) => bisher === 'loeschen' ? null : 'loeschen')} className={LOESCHKNOPF}><Trash2 className="h-4 w-4" aria-hidden="true" />Löschen</button>
      </div>
      {feld ? (
        <div className="mt-3 min-w-0 rounded-card border border-border bg-card p-4 sm:p-5">
          {feld === 'loeschen' ? <LoeschFrage punkt={punkt} onLoeschen={() => onLoeschen(punkt)} onBehalten={zurueck} /> : (
            <TagWaehlen reise={reise} punkt={punkt} onAbbrechen={zurueck} onVerschieben={async (tagId) => {
              const fehler = await onVerschieben!(punkt, tagId)
              if (!fehler) setFeld(null)
              return fehler
            }} />
          )}
        </div>
      ) : null}

      {onBuchungsstatus && kannBuchungMarkieren(punkt) ? <Buchung key={punkt.id} punkt={punkt} gebucht={gebucht} onBuchungsstatus={onBuchungsstatus} /> : null}
      {suche && !gebucht && !sucheOffen ? (
        <button type="button" data-detail-suche onClick={(ereignis) => onSuche(suche.kategorie, ereignis.detail === 0)} className={`${TEXTKNOPF} mt-4`}><Search className="h-4 w-4" aria-hidden="true" />{suche.text}</button>
      ) : null}
    </div>
  )
}

function Fakt({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 gap-x-6 gap-y-0.5 px-4 py-3.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:px-5">
      <dt className="text-meta text-muted-foreground sm:pt-0.5">{name}</dt>
      <dd className="min-w-0 text-body text-foreground [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

function Buchung({ punkt, gebucht, onBuchungsstatus }: {
  punkt: TripItem
  gebucht: boolean
  onBuchungsstatus: (itemId: string, gebucht: boolean) => Promise<string | null>
}) {
  const [memory] = useState(createBookingMemory)
  const [laeuft, setLaeuft] = useState(false)
  const [meldung, setMeldung] = useState('')
  const lebt = useRef(true)
  useEffect(() => {
    lebt.current = true
    return () => { lebt.current = false }
  }, [])
  // Gebuchte Angaben sind geschützt. Bei eigenen Einträgen genügt es, die Markierung aufzuheben.
  const geschuetzt = gebucht && !manuellBearbeitbar(punkt) && manuellBearbeitbar({ ...punkt, bookingStatus: 'unconfirmed' })
  return (
    <section aria-label="Buchung" aria-busy={laeuft} className="mt-6 min-w-0 rounded-card border border-border bg-card p-4 sm:p-5">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="text-subtitle text-foreground">{gebucht ? 'Als gebucht markiert' : 'Schon gebucht?'}</h3>
          <p className="mt-0.5 text-meta text-muted-foreground">{BUCHUNG_BEDEUTUNG}{geschuetzt ? ' Zum Bearbeiten hebst du sie zuerst auf.' : ''}</p>
        </div>
        <button
          type="button"
          aria-disabled={laeuft}
          onPointerDown={bookingZeigerMerken}
          onClick={(ereignis) => startBookingAction(memory, onBuchungsstatus, punkt.id, !gebucht, ereignis.currentTarget, (offen, naechste) => {
            if (!lebt.current) return
            setLaeuft(offen !== null)
            setMeldung(naechste)
          }, bookingZeiger(ereignis))}
          className={NEBENKNOPF}
        >
          {laeuft ? 'Wird gespeichert …' : gebucht ? 'Markierung aufheben' : 'Als gebucht markieren'}
        </button>
      </div>
      <p role="status" className="sr-only">{laeuft ? BUCHUNG_WIRD_GESPEICHERT : ''}</p>
      {meldung ? <p role="alert" className="mt-3 text-body text-destructive">{meldung}</p> : null}
    </section>
  )
}
