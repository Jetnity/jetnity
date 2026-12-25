'use client'

import { useEffect, useState } from 'react'
import { ArrowUpRight, Bus, Car, ChevronRight, Plane, Ship, TrainFront } from 'lucide-react'
import { Ladeplatzhalter } from '@/components/ui/ladeplatzhalter'
import { lade, type Ladung } from '@/lib/admin/ladezustand'
import { twelveGoKantenFuerReise, type TwelveGoKante } from '@/lib/providers/twelve-go/affiliate/kanten'
import { timetableAnfrageFuerKante, timetableAntwortSchema, timetableVerkehrsmittel, type TimetableAnfrage, type TimetableAntwort } from '@/lib/providers/twelve-go/timetable/schema'
import { Wahlchip, Wahlreihe } from '@/components/ui/wahlchip'
import { ORGANISIEREN_FLAECHE_KLASSE, ORGANISIEREN_SEKUNDAER_KLASSE as BUTTON } from '@/lib/trips/organize-premium-experience-6'
import type { Trip } from '@/types/trips'

const ICONS = { train: TrainFront, bus: Bus, avia: Plane, van: Bus, ferry: Ship, charter: Car }

function TimetableCards({ data }: { data: TimetableAntwort }) {
  if (data.status === 'unmatched') return <p role="status" className="max-w-prose text-body text-foreground">Für genau diese Strecke hat 12Go keine passenden Fahrplaninformationen. Eine Verbindung kann es trotzdem geben.</p>
  return <>
    <div className={`grid min-w-0 gap-4 ${data.options.length > 1 ? 'lg:grid-cols-2' : ''}`}>
      {data.options.map((option) => {
        const Icon = ICONS[option.mode]
        return <article key={option.mode} className="flex min-w-0 flex-col rounded-card border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"><Icon className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0"><h4 className="text-subtitle text-foreground">{timetableVerkehrsmittel[option.mode]}</h4><p className="text-meta text-muted-foreground">Typische Fahrtdauer: {option.duration ?? 'nicht angegeben'}</p></div></div>
          <p className="mt-4 break-words text-subtitle text-foreground">{option.price}</p>
          <p className="text-meta text-muted-foreground">Preisangabe von 12Go in CHF</p>
          <details className="group my-3 text-body text-foreground">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">Klassen und Abfahrtszeiten<ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" /></summary>
            {option.departures.length ? <ul className="divide-y divide-border pb-2">{option.departures.map((departure, index) => <li key={index} className="py-3"><p className="break-words font-medium">{departure.service}</p><p className="mt-0.5 break-words text-muted-foreground">{departure.times ?? 'Keine festen Abfahrtszeiten angegeben'}</p></li>)}</ul> : <p className="pb-3 text-muted-foreground">Keine Abfahrtsangaben hinterlegt.</p>}
          </details>
          <a className={`${BUTTON} mt-auto sm:self-start`} href={option.href} target="_blank" rel="noopener noreferrer sponsored">Bei 12Go prüfen <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">: {timetableVerkehrsmittel[option.mode]}, neues Fenster</span></a>
        </article>
      })}
    </div>
    <p className="mt-3 text-meta text-muted-foreground">Quelle: 12Go · Abgerufen {new Intl.DateTimeFormat('de-CH', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Zurich' }).format(new Date(data.fetchedAt))} (Schweizer Zeit). Angaben können sich ändern.</p>
  </>
}

export function TimetableDetails({ request }: { request: TimetableAnfrage }) {
  const [result, setResult] = useState<Ladung<TimetableAntwort> | null>(null)
  const [retry, setRetry] = useState(0)
  const { from, to, country, fromPlaceId, toPlaceId } = request
  useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    const timer = setTimeout(() => controller.abort(), 12000)
    void lade(() => fetch('/api/mobility/twelve-go-timetable', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ from, to, country, fromPlaceId, toPlaceId }), signal: controller.signal,
    }), (body) => timetableAntwortSchema.parse(body)).then((value) => {
      if (!disposed) setResult(value)
    }).finally(() => clearTimeout(timer))
    return () => { disposed = true; clearTimeout(timer); controller.abort() }
  }, [from, to, country, fromPlaceId, toPlaceId, retry])
  if (!result) return <Ladeplatzhalter sichtbar zeilen={2} status="12Go-Streckeninformationen werden geladen …" />
  if (result.fehler) return <div role="status"><p className="max-w-prose text-body text-foreground">{result.fehler.meldung}</p>{result.fehler.wiederholbar ? <button type="button" className={`${BUTTON} mt-3`} onClick={() => { setResult(null); setRetry((n) => n + 1) }}>Erneut versuchen</button> : null}</div>
  return <TimetableCards data={result.daten} />
}

function RoutePanel({ edge }: { edge: TwelveGoKante }) {
  const request = timetableAnfrageFuerKante(edge)
  return <div className="mt-5" data-twelve-go-kante={edge.id}>
    <h3 className="break-words text-subtitle text-foreground">{edge.vonName} → {edge.nachName}</h3>
    <p className="mb-4 mt-1 max-w-prose text-body text-muted-foreground">Allgemeiner Fahrplan der 12Go-Zielregionen, nicht für einen bestimmten Reisetag. {edge.datumHinweis} Bei privaten Transfers kann der Preis für ein Fahrzeug gelten.</p>
    {request ? <TimetableDetails request={request} /> : <p className="max-w-prose text-body text-foreground">Für diese Strecke gibt es hier keinen Fahrplan. Du kannst sie direkt bei 12Go suchen.</p>}
    <a href={edge.href} target="_blank" rel="noopener noreferrer sponsored" className={`${BUTTON} mt-4`}>Andere Verbindungen bei 12Go suchen <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neues Fenster</span></a>
  </div>
}

export default function TwelveGoTimetable({ reise }: { reise: Trip }) {
  const edges = twelveGoKantenFuerReise(reise)
  const [selected, setSelected] = useState<string | null>(null)
  const edge = edges.find((item) => item.id === selected) ?? edges[0]
  const context = edge ? [reise.id, edge.id, edge.vonName, edge.nachName, edge.vonLand, edge.nachLand, edge.vonPlaceId, edge.nachPlaceId, edge.geplantesDatum].join('|') : ''
  if (!edge) return null
  return <section aria-label="12Go-Streckeninformationen" data-organisieren-flaeche="twelve-go" data-twelve-go-timetable="1" className={ORGANISIEREN_FLAECHE_KLASSE}>
    <h2 className="text-title text-foreground">Verbindungen bei 12Go</h2>
    <p className="mt-1 max-w-prose text-body text-muted-foreground">Du buchst und bezahlst bei 12Go. Bei einer Buchung kann Jetnity eine Provision erhalten.</p>
    {edges.length > 1 ? (
      <Wahlreihe label="Strecke auswählen" className="mt-2.5">
        {edges.map((item) => <Wahlchip key={item.id} gewaehlt={item.id === edge.id} className="jet-wahl jet-wahl-kante" onClick={() => setSelected(item.id)}>{item.vonName} → {item.nachName}</Wahlchip>)}
      </Wahlreihe>
    ) : null}
    <RoutePanel key={context} edge={edge} />
  </section>
}
