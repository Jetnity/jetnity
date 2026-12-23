'use client'

import { Fragment, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  ChevronRight,
  ListTree,
  Map as MapIcon,
  MapPin,
  Plane,
  Plus,
  Route,
  NotebookPen,
  Ticket,
  BusFront,
  TrainFront,
  Ship,
  ArrowRightLeft,
  Car,
} from 'lucide-react'
import type { Trip, TripItem, TripItemKind, TripSource } from '@/types/trips'
import { landName } from '@/lib/country/darstellung'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { StadtbildMiniatur, StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import { mobilitaetsAbdeckung, type Bewegungskante } from '@/lib/mobility/kanten'
import { MOBILITY_MODE_BEZEICHNUNG } from '@/lib/mobility/domain'
import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import type { RouteZeile } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import Etappenkarte from './Etappenkarte'
import PlanKartenplatz from '@/components/trips/reisekarte/PlanKartenplatz'
import { hotelPlanOrte } from '@/lib/trips/hotel-suchkontext'
import EtappenTage from './EtappenTage'
import Tageswetter from '@/components/trips/wetter/Tageswetter'
import StoppForm from './StoppForm'
import AufenthaltTeile from './AufenthaltTeile'

type Props = {
  reise: Trip
  quelle: TripSource
  route: RouteZeile[]
  tagId: string | null
  focusRoute: boolean
  onDay: (id: string) => void
  onRoute?: () => void
  onEdge?: (id: string, day: string) => void
  onSaved?: (graph: Trip) => void
  verbindung?: { vonId: string; nachId: string }
  onEtappensuche?: (kategorie: 'unterkunft' | 'aktivitaeten', etappeId: string, hotelOrtKey?: string) => void
  onItem?: (id: string) => void
  onEdit?: (item: TripItem, trigger: HTMLButtonElement) => void
  onAdd: (tag: string, kind: TripItemKind) => void
  edge: ReactNode
  day: ReactNode
  editor: ReactNode
  status: ReactNode
  editorOffen: boolean
  unassigned: ReactNode
}
const kinds = [
  { kind: 'stay', title: 'Unterkunft', Icon: BedDouble },
  { kind: 'activity', title: 'Aktivität', Icon: Ticket },
  { kind: 'transfer', title: 'Transport', Icon: BusFront },
  { kind: 'note', title: 'Notiz', Icon: NotebookPen },
] as const
const shortDate = new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'short', timeZone: 'UTC' })
function date(value: string | null) {
  if (!value) return ''
  const day = new Date(value + 'T12:00:00Z')
  return Number.isFinite(day.getTime()) ? shortDate.format(day) : ''
}

/** Nur die bereits eindeutig zugeordnete Verbindung bestimmt Symbol und Bezeichnung. */
function verbindungsDarstellung(kante: Bewegungskante | undefined) {
  if (!kante || kante.status === 'unknown') return { Symbol: Route, text: 'Verbindung' }
  const modus = kante.mobilityItem?.mobilityMode
  if (modus) {
    const symbole = { rail: TrainFront, bus: BusFront, ferry: Ship, transfer: ArrowRightLeft, car: Car }
    const workspaceModus = modus as keyof typeof symbole
    return { Symbol: symbole[workspaceModus] ?? ArrowRightLeft, text: MOBILITY_MODE_BEZEICHNUNG[workspaceModus] ?? 'Verbindung' }
  }
  if (kante.flightItem) return { Symbol: Plane, text: 'Flug' }
  return { Symbol: Route, text: 'Verbindung' }
}
export default function Etappenplan({
  reise,
  quelle,
  route,
  tagId,
  focusRoute,
  onDay,
  onEdge,
  onRoute,
  onItem,
  onEdit,
  verbindung,
  onEtappensuche,
  onSaved,
  onAdd,
  edge,
  day,
  editor,
  status,
  editorOffen,
  unassigned,
}: Props) {
  const [ansicht, setAnsicht] = useState<'plan' | 'karte'>('plan')
  const [tab, setTab] = useState<'uebersicht' | 'tage'>(() => tagId ? 'tage' : 'uebersicht')
  const [stoppForm, setStoppForm] = useState(false)
  const [punkt, setPunkt] = useState<{ lat: number; lng: number } | null>(null)
  const [platzieren, setPlatzieren] = useState(false)
  const [ohneTage, setOhneTage] = useState<string | null>(null)
  const stages = [...reise.stages].sort((a, b) => a.position - b.position)
  const activeDay = !ohneTage && !focusRoute && tagId ? reise.days.find((d) => d.id === tagId) : undefined
  const activeStage = stages.find((s) => s.id === (ohneTage || activeDay?.stageId))
  const activeRun = activeDay && route.find((r) => r.art === 'lauf' && r.tagIds.includes(activeDay.id))
  const days = activeRun?.art === 'lauf'
      ? reise.days.filter((d) => activeRun.tagIds.includes(d.id))
      : activeStage ? reise.days.filter((d) => d.stageId === activeStage.id) : []
  const showDetail = !!(activeDay || activeStage)
  const ohneTag = activeStage ? reise.ohneTag.filter((item) => item.stageId === activeStage.id) : []
  const eintraege = days.reduce((anzahl, tag) => anzahl + tag.items.length, ohneTag.length)
  const head = activeStage?.name || (activeRun?.art === 'lauf' && activeRun.name) || 'Reisetag'
  const country = activeStage?.countryCode ? landName(activeStage.countryCode, 'de') : ''
  const legs = mobilitaetsAbdeckung(reise, reise.ohneTag).kanten
  const outbound = legs.find((l) => l.art === 'outbound')
  const inbound = legs.find((l) => l.art === 'return')
  const hinreise = verbindungsDarstellung(outbound)
  const rueckreise = verbindungsDarstellung(inbound)
  const stageRow = (id: string) => stages.find((s) => s.id === id)
  function choose(id: string, dayId?: string) {
    setStoppForm(false)
    setTab('uebersicht')
    setAnsicht('plan')
    const first = dayId || reise.days.find((d) => d.stageId === id)?.id
    if (first) {
      setOhneTage(null)
      onDay(first)
    } else setOhneTage(id)
  }
  function positionWaehlen(p: { lat: number; lng: number }) {
    setPunkt(p)
    setPlatzieren(false)
    setAnsicht('plan')
  }
  function openStop() {
    setPunkt(null)
    setStoppForm(true)
    setPlatzieren(false)
    setAnsicht('plan')
  }
  function back() {
    setOhneTage(null)
    setStoppForm(false)
    setTab('uebersicht')
    onRoute?.()
  }
  const stageTile = (id: string, dayIds: string[], title: string) => {
    const stage = stageRow(id)
    const index = stages.findIndex((s) => s.id === id)
    const entryDays = reise.days.filter((d) => dayIds.includes(d.id))
    const range =
      etappenZeitraumAnzeigen(entryDays[0]?.dayDate, entryDays.at(-1)?.dayDate) ||
      etappenZeitraumAnzeigen(stage?.arrivalDate, stage?.departureDate)
    const entries =
      entryDays.reduce((n, d) => n + d.items.length, 0) +
      (stage ? reise.ohneTag.filter((p) => p.stageId === id).length : 0)
    return (
      <div className="et-stage-zeile" data-et-stage-zeile>
        <button
          type="button"
          className="et-stage"
          data-u1c-route-lauf
          data-u1c-lauf={id || dayIds[0]}
          data-u1c-tage={dayIds.join(' ')}
          data-u1c-tag-ids={JSON.stringify(dayIds)}
          data-timeline-tag={dayIds[0]}
          onClick={() => choose(id, dayIds[0])}
        >
          <span className={'et-number' + (stage ? '' : ' transit')}>
            {stage ? index + 1 : <MapPin size={15} aria-hidden="true" />}
          </span>
          <span className="et-stage-surface">
            {stage && (
              <StadtbildMiniatur className="et-thumb" ziel={stage} />
            )}
            <span className="et-tiletext">
              <b>{title}</b>
              <small className="et-tile-date">{range || 'Zeitraum offen'}</small>
              <small className="et-tile-meta">
                <span>{entryDays.length ? entryDays.length + (entryDays.length === 1 ? ' Reisetag' : ' Reisetage') : 'Tage noch offen'}</span>
                <span>{entries === 0 ? 'Noch keine Einträge' : entries + (entries === 1 ? ' Eintrag' : ' Einträge')}</span>
              </small>
            </span>
            <ChevronRight size={18} />
          </span>
        </button>
        {stage ? <StadtbildNachweis ziel={stage} ecke="miniatur" richtung="unten" /> : null}
      </div>
    )
  }
  return (
    <div className="et-atlas" data-trip-atlas data-workspace-plan-layout="premium-b">
      <div className="et-mobile-tabs">
        <button type="button" aria-pressed={ansicht === 'plan'} onClick={() => setAnsicht('plan')}>
          <ListTree size={17} /> Reiseplan
        </button>
        <button type="button" aria-pressed={ansicht === 'karte'} onClick={() => setAnsicht('karte')}>
          <MapIcon size={17} /> Karte
        </button>
      </div>
      <div className={'et-board mode-' + ansicht}>
        <section className="et-panel" aria-label="Reiseverlauf" data-u1b-route tabIndex={-1}>
          {stoppForm && onSaved ? (
            <StoppForm
              trip={reise}
              quelle={quelle}
              nach={activeStage?.id || null}
              position={punkt}
              onPosition={setPunkt}
              onKarte={() => {
                setPlatzieren(true)
                setAnsicht('karte')
              }}
              onClose={() => {
                setStoppForm(false)
                setPlatzieren(false)
              }}
              onSaved={(graph) => {
                setStoppForm(false)
                setPlatzieren(false)
                onSaved(graph)
                back()
              }}
            />
          ) : edge ? (
            <>
              <button type="button" className="et-back" data-u1b-zur-route onClick={back}>
                <ArrowLeft size={16} /> Alle Etappen
              </button>
              {edge}
            </>
          ) : showDetail ? (
            <>
              <button type="button" className="et-back" data-u1b-zur-route onClick={back}>
                <ArrowLeft size={16} /> Alle Etappen
              </button>
              <div className="et-detail-title">
                {activeStage && (
                  <StadtbildMiniatur className="et-thumb detail" ziel={activeStage} />
                )}
                <div>
                  <small>{country || 'Reiseplan'}</small>
                  <h2>{head}</h2>
                  <small>
                    {days.length} {days.length === 1 ? 'Tag' : 'Tage'} · {eintraege}{' '}
                    {eintraege === 1 ? 'Eintrag' : 'Einträge'}
                  </small>
                </div>
                {activeStage && <StadtbildNachweis ziel={activeStage} />}
              </div>
              <div className="et-tabs">
                <button
                  type="button"
                  aria-pressed={tab === 'uebersicht'}
                  onClick={() => setTab('uebersicht')}
                >
                  Übersicht
                </button>
                <button type="button" aria-pressed={tab === 'tage'} onClick={() => setTab('tage')}>
                  Tagesplan
                </button>
              </div>
              <div data-u1b-day>
                {tab === 'uebersicht' && !editorOffen ? (
                  <>
                    {activeStage && <AufenthaltTeile reise={reise} stageId={activeStage.id} dayId={activeDay?.id}
                      onItem={onItem} onEdit={onEdit}
                      onAdd={days.length ? kind => {
                        const id = activeDay?.id || days[0]!.id
                        onDay(id)
                        onAdd(id, kind)
                      } : undefined} />}
                    {days.length > 0 && (
                      <div className="et-quick">
                        {kinds.map(({ kind, title, Icon }) => (
                          <button
                            type="button"
                            key={kind}
                            onClick={() => {
                              const id = activeDay?.id || days[0].id
                              setTab('tage')
                              onDay(id)
                              onAdd(id, kind)
                            }}
                          >
                            <Icon size={18} />
                            {title}
                            <Plus size={13} />
                          </button>
                        ))}
                      </div>
                    )}
                    <EtappenTage days={days} reise={reise} onDay={(id) => {
                      setTab('tage')
                      onDay(id)
                    }} />
                    {ohneTag.length > 0 && (
                      <section>
                        <h3>Ohne zugeordneten Tag</h3>
                        {ohneTag.map((item) => (
                          <button type="button" className="et-entry" key={item.id} onClick={() => onItem?.(item.id)}>
                            <span><b>{item.title}</b><small>{ART_BEZEICHNUNG[item.kind]}</small></span>
                            <ChevronRight size={16} />
                          </button>
                        ))}
                      </section>
                    )}
                    {activeStage && onEtappensuche && (
                      <div className="et-angebote" role="group" aria-label={'Angebote in ' + activeStage.name}>
                        <button type="button" onClick={() => onEtappensuche('unterkunft', activeStage.id)}>
                          <BedDouble size={17} /> Unterkünfte suchen <ArrowRight size={14} />
                        </button>
                        {hotelPlanOrte(reise, activeStage).length > 0 ? <label className="et-hotelort">Unterkunft nahe einem Reiseort
                          <select value="" onChange={e => { if (e.target.value) onEtappensuche('unterkunft', activeStage.id, e.target.value) }}>
                            <option value="">Reiseort auswählen</option>
                            {hotelPlanOrte(reise, activeStage).map(ort => <option key={ort.key} value={ort.key}>{ort.name}</option>)}
                          </select>
                        </label> : null}
                        <button type="button" onClick={() => onEtappensuche('aktivitaeten', activeStage.id)}>
                          <Ticket size={17} /> Aktivitäten entdecken <ArrowRight size={14} />
                        </button>
                      </div>
                    )}
                    {onSaved && (
                      <button className="et-secondary" type="button" onClick={openStop}>
                        <Plus size={16} /> Nächsten Stopp hinzufügen
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <div className="et-days" data-plan-tag-streifen role="group" aria-label="Reisetage">
                      {days.map((d) => (
                        <button
                          type="button"
                          key={d.id}
                          data-timeline-tag={d.id}
                          aria-pressed={activeDay?.id === d.id}
                          aria-label={['Tag '+d.dayIndex, date(d.dayDate)].filter(Boolean).join(', ')}
                          aria-current={activeDay?.id === d.id ? 'date' : undefined}
                          onClick={() => onDay(d.id)}
                        >
                          Tag {d.dayIndex}
                          <small>{date(d.dayDate)}</small>
                        </button>
                      ))}
                    </div>
                    {activeDay && days.some((d) => d.id === activeDay.id) && (
                      <>
                        {activeStage && activeDay.dayDate && <Tageswetter ort={activeStage} datum={activeDay.dayDate} aktivitaeten={activeDay.items} />}
                        {day}
                      </>
                    )}
                    {!days.length && <p>Für diese Etappe sind noch keine Tage zugeordnet.</p>}
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="et-row">
                <div>
                  <h2>Deine Route</h2>
                  <p>
                    {stages.length} {stages.length === 1 ? 'Etappe' : 'Etappen'} · {reise.days.length}{' '}
                    {reise.days.length === 1 ? 'Reisetag' : 'Reisetage'}
                  </p>
                </div>
                {onSaved && (
                  <button type="button" className="et-primary" onClick={openStop}>
                    <Plus size={16} /> Stopp hinzufügen
                  </button>
                )}
              </div>
              <div className="et-stages" data-u1c-route>
                {outbound && (
                  <div className="et-end">
                    <MapPin size={15} aria-hidden="true" />
                    <span>
                      <b>{outbound.originName}</b> Abreise{reise.startDate && ' · ' + date(reise.startDate)}
                    </span>
                  </div>
                )}
                {outbound && (
                  <div className="et-leg et-journey">
                    <hinreise.Symbol size={15} aria-hidden="true" />
                    <span>Hinreise · {hinreise.text} · {outbound.originName} → {outbound.destinationName}</span>
                  </div>
                )}
                {route.map((r) => {
                  if (r.art !== 'kante') return (
                    <Fragment key={r.schluessel}>{stageTile(r.stageId || '', r.tagIds, r.name)}</Fragment>
                  )
                  const verbindung = verbindungsDarstellung(r.mehrdeutig ? undefined : legs.find((kante) => kante.id === r.kanteId))
                  return (
                    <button
                      key={r.occurrenceKey}
                      type="button"
                      className="et-leg"
                      data-u1c-kante={r.occurrenceKey}
                      data-u1c-kante-id={r.kanteId}
                      data-u1c-rueck-tag={r.rueckTagId}
                      data-u1c-kante-gesperrt={r.mehrdeutig?'mehrdeutig':!r.waehlbar?'nein':undefined}
                      disabled={!r.waehlbar || !onEdge}
                      onClick={() => onEdge?.(r.kanteId, r.rueckTagId)}
                    >
                      <verbindung.Symbol size={15} aria-hidden="true" />
                      <span>{verbindung.text} · {r.titel}{r.mehrdeutig && ' · Abschnitt mehrfach vorhanden'}</span>
                      <ChevronRight size={14} />
                    </button>
                  )
                })}
                {stages
                  .filter((s) => !route.some((r) => r.art === 'lauf' && r.stageId === s.id))
                  .map((s) => (
                    <Fragment key={s.id}>
                      {stageTile(
                        s.id,
                        reise.days.filter((d) => d.stageId === s.id).map((d) => d.id),
                        gespeicherteEtappeAnzeigen(s),
                      )}
                    </Fragment>
                  ))}
                {inbound && (
                  <div className="et-leg et-journey">
                    <rueckreise.Symbol size={15} aria-hidden="true" />
                    <span>Rückreise · {rueckreise.text} · {inbound.originName} → {inbound.destinationName}</span>
                  </div>
                )}
                {inbound && (
                  <div className="et-end">
                    <MapPin size={15} />
                    <span>
                      <b>{inbound.destinationName}</b> Rückkehr{reise.endDate && ' · ' + date(reise.endDate)}
                    </span>
                  </div>
                )}
                {!route.length && !stages.length && <p>Füge deinen ersten Stopp hinzu.</p>}
              </div>
              {unassigned}
            </>
          )}
          <div hidden={!(editorOffen && showDetail && !stoppForm && !edge)} inert={!(editorOffen && showDetail && !stoppForm && !edge)}>
            {editor}
          </div>
          {status}
        </section>
        <div className="et-map-wrap">
          {platzieren && (
            <button
              className="et-cancel-pick"
              type="button"
              onClick={() => {
                setPlatzieren(false)
                setAnsicht('plan')
              }}
            >
              Ortswahl abbrechen
            </button>
          )}
          <PlanKartenplatz reise={reise} route={route} etappe={activeStage?.id} tag={activeDay?.id}
            verbindung={verbindung} setzen={platzieren} hinreise={!!outbound} rueckreise={!!inbound}
            onAuswahl={choose} onSuche={onEtappensuche} onEdge={onEdge} onPosition={positionWaehlen}>
          <Etappenkarte
            reise={reise}
            auswahl={activeStage?.id || null}
            verbindung={verbindung}
            onAuswahl={(id) => choose(id)}
            setzen={platzieren}
            onPosition={positionWaehlen}
          />
          </PlanKartenplatz>
        </div>
      </div>
    </div>
  )
}
