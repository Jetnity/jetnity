'use client'

import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BedDouble, ChevronDown, MapPin, Plus, TriangleAlert } from 'lucide-react'

import { StadtbildMiniatur, StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { datumKurz, kalendertagNummer } from '@/lib/trips/datum-anzeige'
import type { QuerMitternachtHinweis } from '@/lib/trips/n12-chronology-1/laeufe'
import type { UnterkunftLuecke } from '@/lib/trips/naechte-abdeckung'
import { aufenthaltText, eintraegeText, streckenTitel, type PlanStrecke, type Ueberschneidung } from '@/lib/trips/reiseplan'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import { tagesfarbeStil } from '@/lib/trips/tagesfarbe'
import type { gespeicherteKosten } from '@/lib/trips/trip-plan-integrated/day'
import { tagesTimelineAbleiten, type TagesTimelineGruppe } from '@/lib/trips/trip-timeline-core-1'
import type { RouteLaufZeile, RouteZeile } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import type { Trip, TripDay, TripStage } from '@/types/trips'
import { NEBENKNOPF, TEXTKNOPF } from './knoepfe'
import { streckenZeile, StreckenSymbol } from './Route'
import { Ankuenfte, Tageseintraege } from './Tagesansicht'

/** Bis zu dieser Länge stehen alle Tage offen da. Längere Reisen beginnen mit der ersten Woche. */
const ALLE_OFFEN_BIS = 10
const ERSTE_TAGE = 7

const wochentag = new Intl.DateTimeFormat('de-CH', { weekday: 'long', timeZone: 'UTC' })
const tagMonat = new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'long', timeZone: 'UTC' })

/** «Montag» und «12. April», ohne lesbares Datum «Tag 3». */
function tagesname(tag: TripDay): { kurz: string; zahl: string; name: string; datum: string | null } {
  if (kalendertagNummer(tag.dayDate) === null) return { kurz: 'Tag', zahl: String(tag.dayIndex), name: tag.title?.trim() || `Tag ${tag.dayIndex}`, datum: null }
  const mittag = new Date(`${tag.dayDate}T12:00:00Z`)
  const name = wochentag.format(mittag)
  return { kurz: name.slice(0, 2), zahl: String(mittag.getUTCDate()), name, datum: tagMonat.format(mittag) }
}

/**
 * Der Reiseplan als Ablauf: alle Reisetage untereinander, gruppiert nach Ziel, dazwischen die
 * Weiterreise (DESIGN_SYSTEM.md 6.35). Die Tagesleiste springt hierher, statt den Inhalt
 * auszutauschen. Reihenfolge und Zuordnung kommen aus `routeModell`; hier wird nichts sortiert.
 */
export default function Reiseablauf({ reise, route, strecken, luecken, gewaehlt, sprung, zeigen, konflikte, ankuenfte, gesperrt, ortOffen, oben, kosten, onTag, onUeberblick, onItem, onStrecke, onStreckeSuchen, onUnterkunft, onUnterkunftSuchen, onVerteilen, onOrt, extras, flaeche, eintrag }: {
  reise: Trip
  route: readonly RouteZeile[]
  strecken: readonly PlanStrecke[]
  luecken: readonly UnterkunftLuecke[]
  gewaehlt: string | null
  /** Jede neue Nummer springt zum gewählten Tag, auch wenn er es schon war. */
  sprung: number
  /** Tage, an denen gerade etwas steht, das nicht zugeklappt sein darf. */
  zeigen: readonly string[]
  konflikte: ReadonlyMap<string, readonly Ueberschneidung[]>
  ankuenfte: readonly QuerMitternachtHinweis[]
  gesperrt: boolean
  ortOffen: string | null
  /** Einträge ohne Tag. Sie stehen vor dem ersten Tag, damit sie nicht untergehen. */
  oben?: ReactNode
  kosten: (tagId: string) => Pick<ReturnType<typeof gespeicherteKosten>, 'totals'>
  /** Ein Tipp auf die Überschrift wählt den Tag, ohne die Seite zu bewegen. */
  onTag: (id: string) => void
  onUeberblick: (stageId: string, tagId: string) => void
  onItem?: (id: string) => void
  onStrecke: (strecke: PlanStrecke, zeile: Extract<RouteZeile, { art: 'kante' }> | null) => void
  onStreckeSuchen?: (strecke: PlanStrecke) => void
  onUnterkunft: (vorgabe: EintragVorgabe, ausloeser: HTMLElement) => void
  onUnterkunftSuchen?: (stageId: string) => void
  onVerteilen?: () => void
  onOrt: (tagId: string, ausloeser: HTMLElement) => void
  /** Wetter und Folge des gewählten Tages. */
  extras: (tag: TripDay) => ReactNode
  /** Meldung, Auswahl oder Eingabe, die zu diesem Tag gehört. */
  flaeche: (tag: TripDay) => ReactNode
  eintrag: (gruppe: TagesTimelineGruppe['punkte'][number], tag: TripDay) => ReactNode
}) {
  const wurzel = useRef<HTMLDivElement>(null)
  const ohneSprung = useRef<{ tag: string; oben: number } | null>(null)
  const letzter = useRef<{ tag: string | null; sprung: number }>({ tag: null, sprung: 0 })
  const [offen, setOffen] = useState<Record<string, boolean>>({})
  const [gezeigt, setGezeigt] = useState('')

  const folge = route.flatMap((zeile) => zeile.art === 'lauf' ? zeile.tagIds : [])
  const istOffen = (id: string) => offen[id] ?? (folge.length <= ALLE_OFFEN_BIS || folge.indexOf(id) < ERSTE_TAGE)
  const muss = [...new Set([...(gewaehlt ? [gewaehlt] : []), ...zeigen])]
  const schluessel = JSON.stringify([muss, sprung])
  if (gezeigt !== schluessel) {
    setGezeigt(schluessel)
    if (muss.some((id) => !istOffen(id))) setOffen({ ...offen, ...Object.fromEntries(muss.map((id) => [id, true])) })
  }

  useLayoutEffect(() => {
    const vorher = letzter.current
    letzter.current = { tag: gewaehlt, sprung }
    if (!gewaehlt || (vorher.tag === gewaehlt && vorher.sprung === sprung)) return
    const still = ohneSprung.current?.tag === gewaehlt ? ohneSprung.current : null
    ohneSprung.current = null
    if (!still) return void zumTag(wurzel.current, gewaehlt)
    halten?.()
    // Über dem Ablauf ändert sich beim Wählen die Höhe. Der Tag bleibt trotzdem unter dem Zeiger.
    const oben = abschnittVon(wurzel.current, gewaehlt)?.getBoundingClientRect().top
    if (oben !== undefined && Math.abs(oben - still.oben) >= 1) window.scrollBy({ top: oben - still.oben, behavior: 'instant' })
  }, [gewaehlt, sprung])

  const tage = useMemo(() => new Map(reise.days.map((tag) => [tag.id, tag])), [reise])
  const besuche = (stageId: string) => route.filter((zeile) => zeile.art === 'lauf' && zeile.stageId === stageId).length
  const hin = strecken.find((strecke) => strecke.art === 'outbound')
  const rueck = strecken.find((strecke) => strecke.art === 'return')
  const alleOffen = folge.every(istOffen)
  const weiter = (strecke: PlanStrecke, zeile: Extract<RouteZeile, { art: 'kante' }> | null) => (
    <Weiterreise strecke={strecke} mehrdeutig={zeile?.mehrdeutig ?? false} onItem={onItem} onOeffnen={() => onStrecke(strecke, zeile)}
      onSuchen={onStreckeSuchen ? () => onStreckeSuchen(strecke) : undefined} />
  )

  return (
    <div ref={wurzel} className="ablauf" data-plan-ablauf>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4">
        <h2 className="text-title text-foreground">Tag für Tag</h2>
        {folge.length > ALLE_OFFEN_BIS ? (
          <button type="button" data-ablauf-alle onClick={() => setOffen(Object.fromEntries(folge.map((id) => [id, !alleOffen])))} className={TEXTKNOPF}>{alleOffen ? 'Alle einklappen' : 'Alle aufklappen'}</button>
        ) : null}
      </div>
      {oben}
      {hin ? weiter(hin, null) : null}
      {route.map((zeile) => {
        if (zeile.art === 'kante') {
          const strecke = strecken.find((kandidat) => kandidat.kante.id === zeile.kanteId)
          return strecke ? <Fragment key={zeile.occurrenceKey}>{weiter(strecke, zeile)}</Fragment> : null
        }
        const etappe = reise.stages.find((kandidat) => kandidat.id === zeile.stageId) ?? null
        const eigene = zeile.tagIds.flatMap((id) => tage.get(id) ?? [])
        const ersterTag = eigene[0]
        if (!ersterTag) return null
        return (
          <section key={zeile.schluessel} className="ablauf-ziel" data-ablauf-ziel={zeile.stageId ?? ''} aria-label={zeile.lesart === 'ziel' ? zeile.name : 'Tage ohne Ziel'}>
            <Zielkopf zeile={zeile} etappe={etappe} motiv={etappe ? reise.stages.indexOf(etappe) % 4 : 0}
              text={etappe ? aufenthaltText(etappe, eigene, besuche(etappe.id) > 1) : null}
              luecken={luecken.filter((luecke) => etappe && luecke.stageId === etappe.id && eigene.some((tag) => tag.dayDate && tag.dayDate >= luecke.start && tag.dayDate < luecke.end))}
              onUeberblick={etappe ? () => onUeberblick(etappe.id, ersterTag.id) : undefined}
              onVerteilen={zeile.lesart === 'zuordnung-offen' ? onVerteilen : undefined}
              onEintragen={(luecke, ausloeser) => onUnterkunft({ kind: 'stay', tagId: eigene.find((tag) => tag.dayDate === luecke.start)?.id ?? ersterTag.id, bis: luecke.end }, ausloeser)}
              onSuchen={etappe && onUnterkunftSuchen ? () => onUnterkunftSuchen(etappe.id) : undefined} />
            {eigene.map((tag) => (
              <Ablauftag key={tag.id} tag={tag} gewaehlt={tag.id === gewaehlt} offen={istOffen(tag.id)} gesperrt={gesperrt} ortOffen={ortOffen === tag.id}
                konflikt={tag.items.some((punkt) => konflikte.has(punkt.id))} summen={kosten(tag.id).totals}
                onKlappen={() => setOffen({ ...offen, [tag.id]: !istOffen(tag.id) })}
                onWaehlen={() => {
                  if (tag.id !== gewaehlt) ohneSprung.current = { tag: tag.id, oben: abschnittVon(wurzel.current, tag.id)?.getBoundingClientRect().top ?? 0 }
                  setOffen({ ...offen, [tag.id]: true })
                  onTag(tag.id)
                }}
                onOrt={(ausloeser) => onOrt(tag.id, ausloeser)}>
                {tag.id === gewaehlt ? extras(tag) : null}
                <Ankuenfte ankuenfte={ankuenfte.filter((hinweis) => hinweis.sichtbarAufTagId === tag.id && hinweis.rolle === 'fortsetzung')} onItem={onItem} />
                {tag.items.length > 0 ? <Tageseintraege gruppen={tagesTimelineAbleiten(tag.items)} eintrag={(gruppe) => eintrag(gruppe, tag)} /> : null}
                {flaeche(tag)}
              </Ablauftag>
            ))}
          </section>
        )
      })}
      {rueck ? weiter(rueck, null) : null}
    </div>
  )
}

const abschnittVon = (wurzel: ParentNode | null, tagId: string) => wurzel?.querySelector<HTMLElement>(`[data-ablauf-tag="${CSS.escape(tagId)}"]`) ?? null

let halten: (() => void) | null = null

/** Direkt nach dem Öffnen ordnet sich die Seite noch. Der Tag bleibt dabei oben, bis jemand etwas tut oder eine Sekunde um ist. */
function obenHalten(abschnitt: HTMLElement) {
  halten?.()
  const eingabe = new AbortController()
  const beobachter = new ResizeObserver(() => {
    if (abschnitt.getClientRects().length === 0) return ende()
    abschnitt.scrollIntoView({ block: 'start', behavior: 'instant' })
  })
  const uhr = window.setTimeout(() => ende(), 1000)
  // Die Scrollposition taugt nicht als Zeichen: Auch der Browser verschiebt sie, wenn sich die Seitenhöhe ändert.
  for (const art of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    document.addEventListener(art, ende, { capture: true, passive: true, signal: eingabe.signal })
  }
  function ende() {
    beobachter.disconnect()
    window.clearTimeout(uhr)
    eingabe.abort()
    if (halten === ende) halten = null
  }
  beobachter.observe(document.body)
  halten = ende
}

/** Springt an den Anfang eines Tages. Der Abstand zur Kopfzeile steht als `scroll-margin` in CSS. */
export function zumTag(wurzel: ParentNode | null, tagId: string): boolean {
  const abschnitt = abschnittVon(wurzel, tagId)
  if (!abschnitt || abschnitt.getClientRects().length === 0) return false
  abschnitt.scrollIntoView({ block: 'start', behavior: 'instant' })
  obenHalten(abschnitt)
  return true
}

function Zielkopf({ zeile, etappe, motiv, text, luecken, onUeberblick, onVerteilen, onEintragen, onSuchen }: {
  zeile: RouteLaufZeile
  etappe: TripStage | null
  motiv: number
  text: string | null
  luecken: readonly UnterkunftLuecke[]
  onUeberblick?: () => void
  onVerteilen?: () => void
  onEintragen: (luecke: UnterkunftLuecke, ausloeser: HTMLElement) => void
  onSuchen?: () => void
}) {
  const name = zeile.lesart === 'ziel' ? zeile.name : zeile.lesart === 'reise-ohne-ziel' ? 'Unterwegs' : 'Tage ohne Ziel'
  return (
    <div className="ablauf-zielkopf">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        {etappe ? (
          <span className="et-kopfbild" data-motiv={motiv}>
            <StadtbildMiniatur className="et-thumb detail" ziel={etappe} />
            <StadtbildNachweis ziel={etappe} />
          </span>
        ) : null}
        <div className="min-w-0 flex-[1_1_9rem]">
          <h3 className="text-title text-foreground [overflow-wrap:anywhere]">{name}</h3>
          {text ? <p className="text-meta text-muted-foreground">{text}</p> : null}
        </div>
        {onUeberblick ? <button type="button" data-plan-ueberblick aria-label={`Überblick ${name}`} onClick={onUeberblick} className={NEBENKNOPF}>Überblick</button> : null}
        {onVerteilen ? <button type="button" onClick={onVerteilen} className={NEBENKNOPF}>Tage verteilen</button> : null}
      </div>
      {luecken.map((luecke) => (
        <div key={luecke.start} data-ablauf-unterkunft={luecke.start} className="ablauf-karte mt-3">
          <span className="ablauf-symbol" aria-hidden="true"><BedDouble className="h-5 w-5" /></span>
          <p className="min-w-0 flex-[1_1_9rem] text-body text-foreground"><span className="block font-semibold">Unterkunft fehlt noch</span>
            <span className="block text-meta text-muted-foreground">{luecke.naechte === 1 ? '1 Nacht' : `${luecke.naechte} Nächte`} ab {datumKurz(luecke.start)}</span></p>
          <span className="ablauf-aktionen">
            {onSuchen ? <button type="button" aria-label={`Unterkunft in ${name} suchen`} onClick={onSuchen} className={NEBENKNOPF}>Suchen</button> : null}
            <button type="button" aria-label={`Unterkunft in ${name} eintragen`} onClick={(ereignis) => onEintragen(luecke, ereignis.currentTarget)} className={TEXTKNOPF}>Eintragen</button>
          </span>
        </div>
      ))}
    </div>
  )
}

/** «Weiter nach …» zwischen zwei Zielen. Eine Suche beginnt erst, wenn jemand sie öffnet. */
function Weiterreise({ strecke, mehrdeutig, onItem, onOeffnen, onSuchen }: {
  strecke: PlanStrecke
  mehrdeutig: boolean
  onItem?: (id: string) => void
  onOeffnen: () => void
  onSuchen?: () => void
}) {
  const belegt = strecke.belegt && !mehrdeutig
  const titel = belegt ? streckenTitel(strecke) : strecke.art === 'connection' ? `Weiter nach ${strecke.nach}` : streckenTitel({ ...strecke, belegt })
  const eintrag = mehrdeutig ? null : strecke.eintrag
  const ortspaar = `${strecke.von} nach ${strecke.nach}`
  return (
    <div data-ablauf-weiter={strecke.kante.id} data-stand={mehrdeutig ? 'mehrdeutig' : strecke.stand} className="ablauf-karte ablauf-weiter">
      <span className="ablauf-symbol" aria-hidden="true"><StreckenSymbol eintrag={belegt ? strecke.eintrag : null} className="h-5 w-5" /></span>
      <p className="min-w-0 flex-[1_1_9rem] text-body text-foreground [overflow-wrap:anywhere]">
        <span className="block font-semibold">{titel}</span>
        <span className="block text-meta text-muted-foreground">{mehrdeutig ? 'Diese Strecke kommt mehrfach vor. Öffne sie in deiner Route.' : streckenZeile(strecke)}</span>
      </p>
      {mehrdeutig ? null : (
        <span className="ablauf-aktionen">
          {eintrag ? (onItem ? <button type="button" aria-label={`${eintrag.title} ansehen`} onClick={() => onItem(eintrag.id)} className={TEXTKNOPF}>Ansehen</button> : null) : (
            <>
              {onSuchen ? <button type="button" aria-label={`Verbindung suchen: ${ortspaar}`} onClick={onSuchen} className={NEBENKNOPF}>{strecke.art === 'connection' ? 'Verbindung suchen' : 'Flug suchen'}</button> : null}
              <button type="button" aria-label={`${strecke.stand === 'unklar' ? 'Zuordnen' : 'Eintragen'}: ${ortspaar}`} onClick={onOeffnen} className={TEXTKNOPF}>{strecke.stand === 'unklar' ? 'Zuordnen' : 'Eintragen'}</button>
            </>
          )}
        </span>
      )}
    </div>
  )
}

function Ablauftag({ tag, gewaehlt, offen, gesperrt, ortOffen, konflikt, summen, onKlappen, onWaehlen, onOrt, children }: {
  tag: TripDay
  gewaehlt: boolean
  offen: boolean
  gesperrt: boolean
  ortOffen: boolean
  konflikt: boolean
  summen: readonly { amount: number; currency: string }[]
  onKlappen: () => void
  onWaehlen: () => void
  onOrt: (ausloeser: HTMLElement) => void
  children: ReactNode
}) {
  const id = useId()
  const { kurz, zahl, name, datum } = tagesname(tag)
  const voll = [name, datum].filter(Boolean).join(', ')
  const umfang = [
    datum ?? 'Datum noch offen',
    tag.items.length > 0 ? eintraegeText(tag.items.length) : 'Noch frei',
    summen.length > 0 ? `${summen.map((summe) => betragLesbar(summe.amount, summe.currency)).join(' + ')} eingetragen` : null,
  ].filter((teil) => teil !== null)
  return (
    <section className="ablauf-tag" data-ablauf-tag={tag.id} data-gewaehlt={gewaehlt || undefined} data-plan-tag-kontext={gewaehlt ? '' : undefined} aria-labelledby={`${id}-titel`} style={tagesfarbeStil(tag.dayIndex)}>
      <div className="ablauf-tagkopf">
        <button type="button" data-ablauf-klappen aria-label={`Einträge am ${voll}`} aria-expanded={offen} aria-controls={`${id}-inhalt`} onClick={onKlappen} className="ablauf-klappen">
          <ChevronDown className="h-5 w-5" aria-hidden="true" />
        </button>
        <h4 id={`${id}-titel`} className="min-w-0 flex-1">
          <button type="button" data-ablauf-waehlen aria-current={gewaehlt ? 'date' : undefined} onClick={onWaehlen} className="ablauf-waehlen">
            <span className="ablauf-datum" aria-hidden="true"><span>{kurz}</span><span>{zahl}</span></span>
            <span className="min-w-0 flex-1">
              <span data-plan-tag-datum className="ablauf-name">{name}</span>
              <span data-plan-tag-zaehler className="ablauf-umfang"><span className="sr-only">, </span>{umfang.map((teil, stelle) => <Fragment key={stelle}>{stelle > 0 ? ' · ' : null}<span className="ablauf-teil">{teil}</span></Fragment>)}</span>
              {konflikt && !offen ? <span className="ablauf-umfang flex items-center gap-1.5 font-medium text-status-achtung"><TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Zeiten überschneiden sich</span> : null}
            </span>
            {gewaehlt ? <span className="ablauf-gewaehlt"><MapPin className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Gewählter Tag</span></span> : null}
          </button>
        </h4>
      </div>
      <div id={`${id}-inhalt`} hidden={!offen} className="ablauf-inhalt">
        {offen ? (
          <>
            {children}
            <button type="button" data-plan-hinzufuegen data-plan-ort aria-expanded={ortOffen} disabled={gesperrt} onClick={(ereignis) => onOrt(ereignis.currentTarget)} className="ablauf-ort">
              <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />Ort hinzufügen<span className="sr-only">, {voll}</span>
            </button>
          </>
        ) : null}
      </div>
    </section>
  )
}
