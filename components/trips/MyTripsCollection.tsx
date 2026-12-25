'use client'

// components/trips/MyTripsCollection.tsx
//
// Eine montierte Sammlung für /reisen. Suche, Auswahl und Blätterung
// wechseln die Adresse. Sie tauschen diese Instanz nicht aus.
//
// Zuerst steht, was noch zählt: laufende, kommende und undatierte Reisen als
// Karten. Vergangenes und Archiviertes folgt als ruhige Zeilen. Jede Reise
// erscheint genau einmal.

import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'

import { useGeraetekalendertag } from '@/components/account/account-home-export-1/useGeraetekalendertag'
import KontoReiseArchivAktion from '@/components/trips/KontoReiseArchivAktion'
import Reisekarte from '@/components/trips/Reisekarte'
import ReisenLeer from '@/components/trips/ReisenLeer'
import ReisenMeldung, { MELDUNG_KNOPF } from '@/components/trips/ReisenMeldung'
import Reisezeile from '@/components/trips/Reisezeile'
import { useMyTripsCollectionNavigation } from '@/components/trips/useMyTripsCollectionNavigation'
import { useTripArchiveWorkflow, type ArchivSteuerung } from '@/components/trips/useTripArchiveWorkflow'
import { Ladeflaeche } from '@/components/ui/ladeplatzhalter'
import { kontoReisenSichten, offeneReisenAus } from '@/lib/account/reise-archiv'
import { anstehendeReisen, kartenRasterKlasse, sucheHilft, type KartenLage } from '@/lib/trips/my-trips-premium-hub-ux-1'
import {
  ansichtAusAdresse,
  ansichtPhrase,
  sammlungHref,
  type ArchivAuswahl,
  type SammlungErgebnis,
} from '@/lib/trips/reisen-sammlung-abfrage'
import { archivHinweis } from '@/lib/trips/trip-archive-workflow'
import { cn } from '@/lib/utils'
import type { TripSummary } from '@/types/trips'

const LEERE_ZEILEN: TripSummary[] = []
const ZEILEN_ZUERST = 4

const AUSWAHL: { wert: ArchivAuswahl; text: string }[] = [
  { wert: 'alle', text: 'Alle' },
  { wert: 'offen', text: 'Offen' },
  { wert: 'archiv', text: 'Archiv' },
]

const LISTE = 'mt-4 divide-y divide-border rounded-card border border-border bg-card [&>li:first-child]:rounded-t-card [&>li:last-child]:rounded-b-card'

function anzahlText(anzahl: number): string {
  return anzahl === 1 ? '1 Reise' : `${anzahl} Reisen`
}

export default function MyTripsCollection({ ergebnis }: { ergebnis: SammlungErgebnis }) {
  const navigation = useMyTripsCollectionNavigation(ergebnis)
  const angenommen = navigation.angenommen
  const zeilen = angenommen?.zeilen ?? LEERE_ZEILEN
  const problem = angenommen?.problem ?? null
  const lesung = angenommen && !angenommen.ungueltig && problem === null ? 'gelesen' : 'nicht-gelesen'
  const archiv = useTripArchiveWorkflow(zeilen, problem, undefined, lesung)
  const [entwurf, setEntwurf] = useState<string | null>(null)
  const [gesuchterText, setGesuchterText] = useState<string | null>(null)
  const heute = useGeraetekalendertag()

  const q = angenommen?.q ?? ''
  const auswahl = angenommen?.archiv ?? 'alle'
  const cursor = angenommen?.cursor ?? null
  const einig = navigation.einig
  const gelesen = Boolean(angenommen && !angenommen.ungueltig && !problem)
  const leer = gelesen && zeilen.length === 0
  const leerKonto = leer && q === '' && auswahl === 'alle' && cursor === null
  if (gesuchterText !== null && gesuchterText === q) {
    setGesuchterText(null)
    if (entwurf?.trim() === q) setEntwurf(null)
  }
  const suchfeld = entwurf ?? q
  const mitSuche = !leerKonto && sucheHilft({ reisen: zeilen.length, hatWeiter: Boolean(angenommen?.hatWeiter), q, archiv: auswahl, cursor })
  const ziel = ansichtAusAdresse(navigation.live)
  const besitz = !angenommen
    ? ''
    : angenommen.ungueltig
      ? 'Diese Adresse zeigt keine Reisen.'
      : `${ansichtPhrase({ q, archiv: auswahl, fortsetzung: cursor !== null })}: ${problem ? 'nicht geladen' : anzahlText(zeilen.length)}.`
  const vorgang = archiv.vorgaenge.at(-1)
  const sicht = heute && gelesen ? kontoReisenSichten(zeilen, '', heute) : null

  // Archiviert verlässt eine Reise ihren Platz, und mit ihr verschwindet der Knopf, der den Fokus hatte.
  const rueckmeldung = useRef<HTMLParagraphElement>(null)
  const geschrieben = vorgang?.write
  useEffect(() => {
    if (geschrieben === 'acknowledged' && document.activeElement === document.body) rueckmeldung.current?.focus({ preventScroll: true })
  }, [geschrieben, zeilen])

  function absenden(ereignis: { preventDefault: () => void }) {
    ereignis.preventDefault()
    setGesuchterText(suchfeld.trim())
    navigation.abschicken('commit', sammlungHref({ q: suchfeld.trim(), archiv: auswahl, cursor: null }))
  }

  return (
    <div
      data-sammlung-wurzel
      data-sammlung-id={archiv.collectionId}
      data-sammlung-laden={navigation.laden ? '1' : '0'}
      data-sammlung-art={navigation.art ?? ''}
      data-sammlung-live={navigation.live}
      data-sammlung-uebernommen={angenommen?.adresse ?? ''}
      data-sammlung-einig={einig ? '1' : '0'}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8 sm:gap-10"
    >
      {vorgang ? (
        <p
          key={vorgang.operationId}
          ref={rueckmeldung}
          tabIndex={-1}
          role={archivHinweis(vorgang).alarm ? 'alert' : 'status'}
          data-archiv-vorgang={vorgang.operationId}
          data-archiv-schreiben={vorgang.write}
          data-archiv-sehen={vorgang.observation}
          data-archiv-liste={vorgang.listenlieferung}
          className="rounded-control bg-muted px-4 py-3 text-sm font-medium leading-6 text-foreground [overflow-wrap:anywhere]"
        >
          {archivHinweis(vorgang).text}
        </p>
      ) : null}

      {mitSuche ? (
        <form onSubmit={absenden} role="search" className="flex min-w-0 flex-wrap items-center gap-3">
          <div className="flex min-w-[min(100%,20rem)] flex-1 flex-wrap items-center gap-2">
            <label className="relative min-w-[min(100%,11rem)] flex-1">
              <span className="sr-only">Nach Reisetitel, Reiseziel oder Abreiseort suchen</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={suchfeld}
                onChange={(ereignis) => setEntwurf(ereignis.target.value)}
                placeholder="Reise suchen"
                autoComplete="off"
                data-sammlung-suche
                className="h-11 w-full min-w-0 rounded-full border border-input bg-card pl-11 pr-4 text-base text-foreground placeholder:text-muted-foreground"
              />
            </label>
            <button type="submit" className={MELDUNG_KNOPF}>Suchen</button>
          </div>
          <div role="group" aria-label="Welche Reisen" className="inline-flex max-w-full flex-wrap gap-1 rounded-control bg-muted p-1 sm:rounded-full">
            {AUSWAHL.map((eintrag) => (
              <button key={eintrag.wert} type="button" data-sammlung-archiv={eintrag.wert} aria-pressed={auswahl === eintrag.wert}
                onClick={() => navigation.abschicken('selection', sammlungHref({ q, archiv: eintrag.wert, cursor: null }))}
                className="jet-wahl min-h-11 px-4 text-sm font-semibold">
                {eintrag.text}
              </button>
            ))}
          </div>
          {q || suchfeld ? (
            <button type="button" data-sammlung-leeren onClick={() => {
              setEntwurf('')
              setGesuchterText('')
              navigation.abschicken('clear', sammlungHref({ archiv: auswahl, cursor: null }))
            }} className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4">Suche löschen</button>
          ) : null}
        </form>
      ) : null}

      <p role="status" aria-live="polite" aria-atomic="true" data-sammlung-besitz className="sr-only">{besitz}</p>
      {navigation.laden || !einig ? (
        <p role="status" data-sammlung-ziel className="sr-only">
          {ziel ? `Wird geladen: ${ansichtPhrase(ziel)}.` : 'Diese Adresse zeigt keine Reisen.'}
        </p>
      ) : null}

      {angenommen?.ungueltig ? (
        <ReisenMeldung titel="Diese Adresse zeigt keine Reisen" text="Vielleicht ist der Link unvollständig.">
          <button type="button" data-sammlung-neu className={MELDUNG_KNOPF} onClick={() => { setEntwurf(null); navigation.abschicken('restart', '/reisen') }}>Alle Reisen anzeigen</button>
        </ReisenMeldung>
      ) : null}

      {problem ? (
        <ReisenMeldung
          titel="Deine Reisen konnten nicht geladen werden"
          text={problem.status === 503
            ? 'Jetnity erreicht die Datenbank gerade nicht. Deine Reisen sind weiterhin gespeichert.'
            : 'Das ist ein Fehler bei Jetnity, nicht in deinen Reisen.'}
        >
          <button type="button" data-sammlung-erneut disabled={!einig} onClick={() => navigation.erneut()} className={MELDUNG_KNOPF}>Erneut versuchen</button>
        </ReisenMeldung>
      ) : null}

      {leerKonto ? (
        <ReisenLeer data-sammlung-leer="konto">Wähle ein Ziel und deine Daten. Flüge, Unterkünfte und Erlebnisse ergänzt du danach.</ReisenLeer>
      ) : leer ? (
        <p data-sammlung-leer="ansicht" className="rounded-card border border-dashed border-input px-5 py-8 text-center text-body text-muted-foreground">
          {cursor !== null
            ? 'Hier gibt es keine weiteren Reisen.'
            : q !== ''
              ? `Keine Reise passt zu «${q}».`
              : auswahl === 'archiv' ? 'Dein Archiv ist leer.' : 'Keine offene Reise.'}
        </p>
      ) : null}

      {gelesen && zeilen.length > 0 ? (
        <div aria-busy={navigation.laden || undefined} className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10 sm:gap-12', navigation.laden && 'opacity-60')}>
          {sicht ? (
            <Abschnitte
              key={`${q}|${auswahl}|${cursor ?? ''}`}
              anstehend={anstehendeReisen(sicht.gruppen)}
              vergangen={sicht.gruppen.vergangen}
              archiviert={sicht.archiv}
              archivOffen={auswahl === 'archiv' || q !== ''}
              vollstaendig={cursor === null && !angenommen?.hatWeiter}
              heute={heute}
              workflow={archiv}
            />
          ) : (
            <KartenWarten anzahl={offeneReisenAus(zeilen).length} />
          )}
        </div>
      ) : null}

      {cursor !== null || (angenommen?.hatWeiter && angenommen.naechsterCursor) ? (
        <div className="flex flex-wrap justify-center gap-3">
          {cursor !== null ? (
            <button type="button" data-sammlung-anfang className={MELDUNG_KNOPF} onClick={() => navigation.abschicken('selection', sammlungHref({ q, archiv: auswahl, cursor: null }))}>Zurück zum Anfang</button>
          ) : null}
          {angenommen?.hatWeiter && angenommen.naechsterCursor ? (
            <button type="button" data-sammlung-weiter disabled={!einig} className={MELDUNG_KNOPF} onClick={() => {
              navigation.abschicken('continue', sammlungHref({ q, archiv: auswahl, cursor: angenommen.naechsterCursor }))
            }}>Weitere Reisen</button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** Ohne Kalendertag des Geräts ist offen, was vergangen ist. Bis dahin steht die Form da, keine Einteilung. */
function KartenWarten({ anzahl }: { anzahl: number }) {
  const karten = Math.min(Math.max(anzahl, 1), 3)
  return (
    <div data-reisen-kalender="wartet" role="status" aria-busy="true">
      <span className="sr-only">Deine Reisen werden geladen.</span>
      <div aria-hidden="true" className={kartenRasterKlasse(karten)}>
        {Array.from({ length: karten }, (_, stelle) => (
          <Ladeflaeche key={stelle} className="h-72 rounded-card" />
        ))}
      </div>
    </div>
  )
}

function Abschnitte({
  anstehend,
  vergangen,
  archiviert,
  archivOffen,
  vollstaendig,
  heute,
  workflow,
}: {
  anstehend: readonly { reise: TripSummary; lage: KartenLage }[]
  vergangen: readonly TripSummary[]
  archiviert: readonly TripSummary[]
  archivOffen: boolean
  /** Alle Reisen dieser Ansicht sind geladen. Nur dann ist eine Zahl im Titel die ganze Wahrheit. */
  vollstaendig: boolean
  heute: string | null
  workflow: ArchivSteuerung
}) {
  const [alle, setAlle] = useState(false)
  const weitere = vergangen.length - ZEILEN_ZUERST
  const allein = vergangen.length === 0 && archiviert.length === 0
  return (
    <>
      {anstehend.length > 0 ? (
        <section aria-labelledby="sammlung-anstehend" className="min-w-0">
          <h2 id="sammlung-anstehend" className={allein ? 'sr-only' : 'text-title text-foreground'}>Aktuell und geplant</h2>
          <ul className={cn(kartenRasterKlasse(anstehend.length), !allein && 'mt-4')}>
            {anstehend.map(({ reise, lage }) => (
              <li key={reise.id} data-reise-id={reise.id} data-reisen-karte={lage} className="min-w-0">
                <Reisekarte reise={reise} heute={heute} breit={anstehend.length === 1} optionen={<KontoReiseArchivAktion reise={reise} workflow={workflow} aufBild />} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {vergangen.length > 0 ? (
        <section aria-labelledby="sammlung-vergangen" className="min-w-0">
          <h2 id="sammlung-vergangen" className="text-title text-foreground">Vergangene Reisen</h2>
          <ul className={LISTE}>
            {(alle ? vergangen : vergangen.slice(0, ZEILEN_ZUERST)).map((reise) => (
              <Reisezeile key={reise.id} reise={reise} archiviert={false} optionen={<KontoReiseArchivAktion reise={reise} workflow={workflow} />} />
            ))}
          </ul>
          {weitere > 0 ? (
            <button type="button" aria-expanded={alle} onClick={() => setAlle((bisher) => !bisher)} className={cn(MELDUNG_KNOPF, 'mt-4')}>
              {alle ? 'Weniger anzeigen' : weitere === 1 ? '1 weitere Reise anzeigen' : `${weitere} weitere Reisen anzeigen`}
            </button>
          ) : null}
        </section>
      ) : null}

      {archiviert.length > 0 ? (
        <section aria-labelledby="sammlung-archiv" className="min-w-0">
          <details open={archivOffen} className="group">
            <summary className="-mx-2 flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-control px-2 [&::-webkit-details-marker]:hidden">
              <h2 id="sammlung-archiv" className="text-title text-foreground">Archiv</h2>
              {vollstaendig ? <span className="text-meta text-muted-foreground">{anzahlText(archiviert.length)}</span> : null}
              <ChevronRight className="h-5 w-5 text-muted-foreground group-open:rotate-90 motion-safe:transition-transform" aria-hidden="true" />
            </summary>
            <ul className={LISTE}>
              {archiviert.map((reise) => (
                <Reisezeile key={reise.id} reise={reise} archiviert optionen={<KontoReiseArchivAktion reise={reise} workflow={workflow} />} />
              ))}
            </ul>
          </details>
        </section>
      ) : null}
    </>
  )
}
