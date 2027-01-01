'use client'

import { useEffect, useId, useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from 'react'
import { BedDouble, CalendarArrowDown, Car, MoreHorizontal, PenLine, Plane, StickyNote, Ticket, Trash2, TriangleAlert } from 'lucide-react'

import { PlanpunktStatus } from '@/components/trips/LeistungsStatus'
import { Preis } from '@/components/ui/preis'
import type { PreparationZiel } from '@/lib/readiness/preparation-premium-experience-5'
import { leistungsstand, leistungsstandText } from '@/lib/trips/angebot-buchung-anzeige'
import { gespeicherterPreis } from '@/lib/trips/kostenbild'
import { eintragArt, eintragZeile, tagText, tageNachAufenthalt, ueberschneidungText, type Ueberschneidung } from '@/lib/trips/reiseplan'
import { verschiebeVorschau } from '@/lib/trips/rp06-verschiebe-vorschau-1/vorschau'
import type { vorbereitungenFuerPunkt } from '@/lib/trips/trip-plan-integrated/day'
import { cn } from '@/lib/utils'
import type { Trip, TripItem, TripItemKind } from '@/types/trips'
import { AUSWAHL, FELD, GEFAHRKNOPF, HAUPTKNOPF, NEBENKNOPF } from './knoepfe'
import { StreckenSymbol } from './Route'

const SYMBOL: Record<Exclude<TripItemKind, 'transfer'>, ComponentType<{ className?: string }>> = {
  flight: Plane, stay: BedDouble, activity: Ticket, rental_car: Car, note: StickyNote,
}
const AKTION = 'inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full px-3 py-2 text-left text-sm font-semibold text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-50'

export function EintragSymbol({ punkt, className }: { punkt: TripItem; className?: string }) {
  if (punkt.kind === 'transfer') return <StreckenSymbol eintrag={punkt} className={className} />
  const Symbol = SYMBOL[punkt.kind]
  return <Symbol className={className} aria-hidden="true" />
}

/** Auswahl eines Reisetags mit Bestätigung. Steht dort, wo verschoben wird. */
export function TagWaehlen({ reise, punkt, gesperrt, onVerschieben, onAbbrechen }: {
  reise: Trip
  punkt: TripItem
  gesperrt?: boolean
  onVerschieben: (tagId: string) => Promise<string | null>
  onAbbrechen: () => void
}) {
  const id = useId()
  const feld = useRef<HTMLSelectElement>(null)
  const lebt = useRef(true)
  const [ziel, setZiel] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState('')
  const vorschau = useMemo(() => verschiebeVorschau(reise, punkt, ziel), [reise, punkt, ziel])
  const beschreibung = [vorschau && `${id}-vorschau`, fehler && `${id}-fehler`].filter(Boolean).join(' ') || undefined
  useEffect(() => {
    lebt.current = true
    feld.current?.focus()
    return () => { lebt.current = false }
  }, [])
  const verschieben = async () => {
    if (!ziel || laeuft) return
    setLaeuft(true)
    setFehler('')
    const meldung = await onVerschieben(ziel)
    if (!lebt.current) return
    setLaeuft(false)
    if (meldung) setFehler(meldung)
  }
  return (
    <div role="group" aria-label={`Tag für ${punkt.title} wählen`} data-plan-verschieben={punkt.id} className="grid min-w-0 gap-3">
      <label className={`${FELD} max-w-sm`}>{punkt.dayId ? 'Neuer Tag' : 'Tag im Plan'}
        <select ref={feld} value={vorschau ? ziel : ''} disabled={laeuft || gesperrt} onChange={(ereignis) => {
          setZiel(ereignis.target.value)
          setFehler('')
        }} aria-describedby={beschreibung} className={AUSWAHL}>
          <option value="">Tag wählen</option>
          {tageNachAufenthalt(reise).map(({ schluessel, name, tage }) => {
            const optionen = tage.filter((tag) => tag.id !== punkt.dayId).map((tag) => <option key={tag.id} value={tag.id}>{tagText(tag)}</option>)
            return name && optionen.length > 0 ? <optgroup key={schluessel} label={name}>{optionen}</optgroup> : optionen
          })}
        </select>
      </label>
      <div id={`${id}-vorschau`} role="status" aria-atomic="true" className="min-w-0 empty:sr-only">
        {vorschau ? (
          <div className="grid min-w-0 gap-2 rounded-control bg-muted p-3 text-sm text-foreground [overflow-wrap:anywhere]">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1">
              <dt className="text-muted-foreground">Bisher</dt>
              <dd>{vorschau.bisher}</dd>
              <dt className="font-semibold">Neu</dt>
              <dd className="font-semibold">{vorschau.neu}</dd>
            </dl>
            {vorschau.hinweis ? <p>{vorschau.hinweis}</p> : null}
            {vorschau.konflikte === null ? <p>Zeitüberschneidungen lassen sich gerade nicht prüfen.</p> : vorschau.konflikte.map(konflikt => (
              <p key={konflikt.andereId} className="flex min-w-0 items-start gap-2 rounded-control bg-status-achtung-soft p-2 font-medium text-status-achtung">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{ueberschneidungText(konflikt)}
              </p>
            ))}
          </div>
        ) : null}
      </div>
      {fehler ? <p id={`${id}-fehler`} role="alert" className="text-meta text-destructive">{fehler}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!vorschau || laeuft || gesperrt} onClick={() => void verschieben()} className={HAUPTKNOPF}>{laeuft ? 'Wird verschoben …' : punkt.dayId ? 'Verschieben' : 'Einplanen'}</button>
        <button type="button" disabled={laeuft} onClick={onAbbrechen} className={NEBENKNOPF}>Abbrechen</button>
      </div>
    </div>
  )
}

/** Rückfrage vor dem Löschen, an Ort und Stelle. */
export function LoeschFrage({ punkt, gesperrt, onLoeschen, onBehalten }: {
  punkt: TripItem
  gesperrt?: boolean
  onLoeschen: () => void
  onBehalten: () => void
}) {
  const behalten = useRef<HTMLButtonElement>(null)
  useEffect(() => { behalten.current?.focus() }, [])
  return (
    <div role="group" aria-label={`«${punkt.title}» löschen?`} data-plan-entfernen-frage={punkt.id} className="grid min-w-0 gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground [overflow-wrap:anywhere]">«{punkt.title}» löschen?</p>
        <p className="mt-0.5 text-meta text-muted-foreground">
          Das lässt sich nicht rückgängig machen.{leistungsstand(punkt) === 'vom_nutzer_markiert' ? ' Deine Buchung beim Anbieter bleibt bestehen.' : ''}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={gesperrt} onClick={onLoeschen} className={GEFAHRKNOPF}>Löschen</button>
        <button ref={behalten} type="button" onClick={onBehalten} className={NEBENKNOPF}>Behalten</button>
      </div>
    </div>
  )
}

type Feld = 'aktionen' | 'verschieben' | 'loeschen' | null

/**
 * Ein Eintrag auf der Zeitachse des Tages. Tippen öffnet die Einzelheiten; Bearbeiten,
 * Verschieben und Löschen stehen hinter den drei Punkten und klappen am Eintrag auf.
 */
export default function PlanEintrag({ reise, punkt, zeit, tagesdatum, konflikte = [], vorbereitung, gesperrt = false, ruhig = false, onOeffnen, onBearbeiten, onVerschieben, onLoeschen, onVorbereitung, children }: {
  reise: Trip
  punkt: TripItem
  zeit: string | null
  tagesdatum: string | null
  konflikte?: readonly Ueberschneidung[]
  vorbereitung?: ReturnType<typeof vorbereitungenFuerPunkt>[number]
  gesperrt?: boolean
  /** Nur Symbol, Name, Uhrzeit und «…». Preis, Stand und Notiz stehen im geöffneten Eintrag. */
  ruhig?: boolean
  onOeffnen?: () => void
  onBearbeiten?: (punkt: TripItem, ausloeser: HTMLElement) => void
  onVerschieben?: (punkt: TripItem, tagId: string) => Promise<string | null>
  onLoeschen: () => void
  onVorbereitung?: (ziel: PreparationZiel) => void
  /** Weitere Hinweise zu diesem Eintrag. */
  children?: ReactNode
}) {
  const [feld, setFeld] = useState<Feld>(null)
  const mehr = useRef<HTMLButtonElement>(null)
  // Ohne Weg zu den Einzelheiten dürfen sie in der Zeile nicht fehlen.
  const knapp = ruhig && Boolean(onOeffnen)
  const preis = gespeicherterPreis(punkt)
  const status = !knapp && leistungsstandText(punkt) !== 'Geplant'
  const zeile = eintragZeile(punkt, tagesdatum, !knapp)
  const zurueck = () => {
    setFeld(null)
    mehr.current?.focus()
  }
  const escape = (ereignis: KeyboardEvent) => {
    if (ereignis.key !== 'Escape' || !feld) return
    ereignis.preventDefault()
    ereignis.stopPropagation()
    zurueck()
  }
  const inhalt = (
    <>
      <span className="eintrag-symbol flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
        <EintragSymbol punkt={punkt} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block text-subtitle text-foreground [overflow-wrap:anywhere]">{punkt.title}</strong>
        {knapp ? <span className="sr-only">, {eintragArt(punkt)}</span> : null}
        {zeile ? <span className="mt-0.5 block text-meta text-muted-foreground [overflow-wrap:anywhere]">{zeile}</span> : null}
        {status || (!knapp && preis.art === 'preis') ? (
          <span className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
            {status ? <PlanpunktStatus punkt={punkt} /> : null}
            {preis.art === 'preis' ? <Preis betrag={preis.betrag} waehrung={preis.waehrung} className="text-body font-semibold text-foreground" /> : null}
          </span>
        ) : null}
        {punkt.note && !knapp ? <span className="mt-2 block text-body leading-6 text-foreground [overflow-wrap:anywhere]">{punkt.note}</span> : null}
      </span>
    </>
  )
  const flaeche = 'flex min-h-11 min-w-0 flex-1 items-start gap-3 p-4 pr-1 text-left'

  return (
    <li data-plan-punkt={punkt.id} data-ruhig={ruhig || undefined} className="et-achse-zeile" onKeyDown={escape}>
      <span className="et-achse-zeit">
        {zeit !== null
          ? <time dateTime={zeit} data-plan-zeit className="text-body font-semibold tabular-nums text-foreground">{zeit}</time>
          : <span data-plan-flexibel className="sr-only">Ohne feste Zeit</span>}
      </span>
      <span aria-hidden="true" className="et-achse-punkt" data-flexibel={zeit === null || undefined} />
      <div className={cn('min-w-0 overflow-hidden rounded-card border bg-card', konflikte.length > 0 ? 'border-status-achtung-line' : 'border-border')}>
        <div className="flex min-w-0 items-start">
          {onOeffnen
            ? <button type="button" onClick={onOeffnen} className={cn(flaeche, 'hover:bg-muted/60')}>{inhalt}</button>
            : <div className={flaeche}>{inhalt}</div>}
          <button
            ref={mehr}
            type="button"
            aria-label={`${punkt.title}: Aktionen`}
            aria-expanded={feld !== null}
            onClick={() => setFeld((offen) => offen ? null : 'aktionen')}
            className="m-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {konflikte.map((konflikt) => (
          <p key={konflikt.andereId} data-plan-konflikt={konflikt.andereId} className="flex items-start gap-2 bg-status-achtung-soft px-4 py-2.5 text-meta font-medium text-status-achtung [overflow-wrap:anywhere]">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{ueberschneidungText(konflikt)}
          </p>
        ))}
        {children}
        {vorbereitung && onVorbereitung && (!knapp || feld === 'aktionen') ? (
          <Fuss>
            <button type="button" onClick={() => onVorbereitung(vorbereitung.ziel)} className={cn(AKTION, 'underline decoration-border decoration-2 underline-offset-4')}>{vorbereitung.title}</button>
          </Fuss>
        ) : null}
        {feld === 'aktionen' ? (
          <Fuss>
            {onBearbeiten ? <button type="button" aria-label={`${punkt.title} bearbeiten`} disabled={gesperrt} onClick={() => { setFeld(null); onBearbeiten(punkt, mehr.current!) }} className={AKTION}><PenLine className="h-4 w-4" aria-hidden="true" />Bearbeiten</button> : null}
            {onVerschieben && reise.days.length > (punkt.dayId ? 1 : 0) ? <button type="button" aria-label={`${punkt.title} verschieben`} disabled={gesperrt} onClick={() => setFeld('verschieben')} className={AKTION}><CalendarArrowDown className="h-4 w-4" aria-hidden="true" />{punkt.dayId ? 'Verschieben' : 'Einplanen'}</button> : null}
            <button type="button" aria-label={`${punkt.title} löschen`} data-plan-entfernen={`${punkt.dayId ?? ''}:${punkt.id}`} disabled={gesperrt} onClick={() => setFeld('loeschen')} className={cn(AKTION, 'text-destructive')}><Trash2 className="h-4 w-4" aria-hidden="true" />Löschen</button>
          </Fuss>
        ) : null}
        {feld === 'verschieben' && onVerschieben ? <div className="border-t border-border p-4"><TagWaehlen reise={reise} punkt={punkt} gesperrt={gesperrt} onVerschieben={(tagId) => onVerschieben(punkt, tagId)} onAbbrechen={zurueck} /></div> : null}
        {feld === 'loeschen' ? <div className="border-t border-border p-4"><LoeschFrage punkt={punkt} gesperrt={gesperrt} onLoeschen={() => { setFeld(null); onLoeschen() }} onBehalten={zurueck} /></div> : null}
      </div>
    </li>
  )
}

function Fuss({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-wrap items-center gap-1 border-t border-border px-2 py-1.5">{children}</div>
}

/** Ein Umstieg mit anderem Abflughafen: Die Fahrt dazwischen fehlt noch im Plan. */
export function FlughafenWechsel({ von, nach, onEintragen }: { von: string; nach: string; onEintragen?: (ausloeser: HTMLElement) => void }) {
  return (
    <div data-plan-flughafenwechsel={`${von}:${nach}`} className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 border-t border-border px-4 py-1.5 text-meta text-foreground">
      <p className="min-w-0 py-1">Beim Umsteigen wechselst du von {von} nach {nach}.</p>
      {onEintragen ? <button type="button" onClick={(ereignis) => onEintragen(ereignis.currentTarget)} className={cn(AKTION, '-mx-3 underline decoration-border decoration-2 underline-offset-4')}>Transfer eintragen</button> : null}
    </div>
  )
}
