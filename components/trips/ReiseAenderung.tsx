'use client'

// components/trips/ReiseAenderung.tsx
//
// Der Einstieg für Phase 2.2 im bestehenden Arbeitsbereich.
//
// Drei Zustände, wie beim Reisevorschlag:
//
//   · `beschreiben` – das Feld
//   · `laeuft` – der Aufruf, das Feld bleibt sichtbar
//   · `vorschlag` – Vorher/Nachher, Speichern erst nach „Änderung übernehmen“
//
// Ein Speicherfehler löscht die Vorschau nicht. Der Aufruf hat Geld gekostet.

import * as React from 'react'
import { useWorkspaceEditSurface } from './TripWorkspaceEditSurface'
import dynamic from 'next/dynamic'
const Manuell = dynamic(() => import('@/components/trips/ReiseAenderungManuell'))
import { Sparkles } from 'lucide-react'

import Aenderungsfortschritt from '@/components/trips/Aenderungsfortschritt'
import AenderungVorschau from '@/components/trips/AenderungVorschau'
import ReiseAenderungBuchungshinweise from '@/components/trips/ReiseAenderungBuchungshinweise'
import ReiseAenderungRuecknahme from '@/components/trips/ReiseAenderungRuecknahme'
import {
  aenderungErzeugen,
  aenderungErzeugenGast,
  aenderungOrteAufloesen,
  aenderungUebernehmen,
} from '@/lib/reiseaenderung/aktionen'
import { mutationskennung, UNGEWISS } from '@/lib/reiseaenderung/direct/bestaetigung'
import { operationenAnwenden } from '@/lib/reiseaenderung/anwenden'
import type { Aenderungsvorschau } from '@/lib/reiseaenderung/erzeugen'
import { AENDERUNG_GRENZEN } from '@/lib/reiseaenderung/schema'
import {
  SpeicherFehler,
  VeralteteFassungFehler,
  gastreiseAendern,
  kennungErzeugen,
} from '@/lib/trips/gastspeicher'
import type { Trip, TripSource } from '@/types/trips'

type ReiseAenderungProps = {
  reise: Trip
  quelle: TripSource
  onGespeichert: (reise?: Trip) => void
}

const BEISPIELE = [
  { kurz: 'Zwei Tage länger', text: 'Mach die Reise zwei Tage länger.' },
  { kurz: 'Ort entfernen', text: 'Entferne Los Angeles.' },
  { kurz: 'Zu dritt', text: 'Wir reisen jetzt zu dritt.' },
  { kurz: 'Entspannter', text: 'Mach die Reise entspannter.' },
  { kurz: 'Tage am Meer', text: 'Füge nach Florenz noch zwei Tage am Meer hinzu.' },
]

function FreitextAenderung({ reise, quelle, onGespeichert, onSperre }: ReiseAenderungProps & { onSperre: (busy: boolean) => void }) {
  const [freitext, setFreitext] = React.useState('')
  const [vorschau, setVorschau] = React.useState<Aenderungsvorschau | null>(null)
  const [meldung, setMeldung] = React.useState('')
  const [laeuft, setLaeuft] = React.useState(false)
  const [undoKontext, setUndoKontext] = React.useState<{ vorher: Trip; nachher: Trip } | null>(null)
  const [undoBusy, setUndoBusy] = React.useState(false)
  const [warteMs, setWarteMs] = React.useState(0)

  const anlauf = React.useRef(0)
  const alive = React.useRef(true)
  React.useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  React.useLayoutEffect(() => { onSperre(laeuft || undoBusy); return () => onSperre(false) }, [laeuft, undoBusy, onSperre])
  const flight = React.useRef(false)
  const identity = React.useRef({ id: reise.id, revision: reise.revision, quelle })
  React.useEffect(() => { identity.current = { id: reise.id, revision: reise.revision, quelle } }, [reise.id, reise.revision, quelle])
  const current = () => alive.current && identity.current.id === reise.id && identity.current.revision === reise.revision && identity.current.quelle === quelle
  const plant = laeuft && !vorschau
  const gast = quelle === 'guest'

  React.useEffect(() => {
    if (!plant) return
    const beginn = Date.now()
    const uhr = window.setInterval(() => setWarteMs(Date.now() - beginn), 1000)
    return () => window.clearInterval(uhr)
  }, [plant])

  const erzeugen = async (ereignis: React.FormEvent<HTMLFormElement>) => {
    ereignis.preventDefault()
    if (flight.current || undoBusy) return
    flight.current = true
    setUndoKontext(null)
    setMeldung(''); setVorschau(null); setLaeuft(true); setWarteMs(0)
    const eigener = ++anlauf.current
    try {
      const ergebnis = gast
        ? await aenderungErzeugenGast({ reise, text: freitext })
        : await aenderungErzeugen({ tripId: reise.id, text: freitext })
      if (!current() || eigener !== anlauf.current) return
      if (!ergebnis.ok) setMeldung(ergebnis.meldung)
      else setVorschau(ergebnis.vorschau)
    } catch { if (current()) setMeldung('Der Vorschlag ist gerade nicht verfügbar. Dein Text bleibt erhalten.') }
    finally { flight.current = false; if (alive.current) setLaeuft(false) }
  }

  const uebernehmen = async () => {
    if (!vorschau || flight.current || undoBusy) return
    flight.current = true; setMeldung(''); setLaeuft(true)
    try {
      let gespeichert: Trip
      if (gast) {
        const mutationId = await mutationskennung(vorschau.mutationId, reise.id, vorschau.basisRevision, vorschau.aenderung)
        const angewandt = operationenAnwenden(reise, vorschau.aenderung.operationen, kennungErzeugen)
        const orte = angewandt.ok ? await aenderungOrteAufloesen(angewandt.reise) : undefined
        if (!current()) return
        if (orte && !orte.ok) { setMeldung(orte.meldung); return }
        gespeichert = gastreiseAendern({ tripId: reise.id, mutationId, basisRevision: vorschau.basisRevision,
          operationen: vorschau.aenderung.operationen, orte: orte?.orte })
      } else {
        const ergebnis = await aenderungUebernehmen({ tripId: reise.id, mutationId: vorschau.mutationId,
          basisRevision: vorschau.basisRevision, aenderung: vorschau.aenderung })
        if (!current()) return
        if (!ergebnis.ok) { setMeldung(ergebnis.meldung); return }
        gespeichert = ergebnis.wert.reise
      }
      if (!current()) return
      setVorschau(null)
      setFreitext('')
      setUndoKontext({ vorher: reise, nachher: gespeichert })
      onGespeichert(gespeichert)
    } catch (fehler) {
      if (current()) setMeldung(fehler instanceof VeralteteFassungFehler || fehler instanceof SpeicherFehler ? fehler.message : UNGEWISS)
    } finally { flight.current = false; if (alive.current) setLaeuft(false) }
  }

  return (
    <div data-aenderung-sperre={laeuft ? 'true' : 'false'} className="mt-6 grid gap-6">
      <form
        onSubmit={erzeugen}
        className="rounded-card border border-border bg-card p-4 sm:p-5"
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Änderung in eigenen Worten
        </span>

        <h2 className="mt-4 text-lg font-semibold text-foreground sm:text-xl">
          Was möchtest du an deiner Reise ändern?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground">
          Beschreibe den Wunsch. Jetnity zeigt dir zuerst, was sich ändern würde – gespeichert wird
          erst, wenn du übernimmst.
        </p>

        <label className="mt-6 grid min-w-0 gap-2 text-sm font-medium text-foreground">
          Dein Änderungswunsch
          <textarea
            disabled={laeuft || undoBusy}
            value={freitext}
            onChange={(ereignis) => { setFreitext(ereignis.target.value); setVorschau(null); setUndoKontext(null) }}
            rows={3}
            maxLength={AENDERUNG_GRENZEN.freitextMaximum}
            placeholder={BEISPIELE[0].text}
            className="w-full min-w-0 resize-y rounded-control border border-input bg-card px-4 py-3 text-base leading-6 outline-none transition placeholder:text-muted-foreground focus:border-brand-600 focus:ring-4 focus:ring-brand-600/10"
          />
        </label>

        <div className="mt-4 flex flex-wrap gap-2">
          {BEISPIELE.map((beispiel) => (
            <button
              disabled={laeuft || undoBusy}
              key={beispiel.kurz}
              type="button"
              onClick={() => { setFreitext(beispiel.text); setVorschau(null); setUndoKontext(null) }}
              className="inline-flex min-h-11 max-w-full items-center rounded-full border border-border px-4 text-left text-xs font-medium text-foreground transition hover:border-input"
            >
              <span className="truncate">{beispiel.kurz}</span>
            </button>
          ))}
        </div>

        {plant && (
          <div className="mt-5">
            <Aenderungsfortschritt laufzeitMs={warteMs} />
          </div>
        )}

        {meldung && !vorschau && (
          <div
            role="alert"
            className="mt-5 rounded-card bg-status-achtung-soft px-4 py-3 text-sm leading-6 text-destructive"
          >
            {meldung}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
          <p className="min-w-0 text-xs leading-5 text-muted-foreground">
            Preise, Anbieter und Buchungslinks bleiben unangetastet.
          </p>
          <button
            type="submit"
            disabled={laeuft || undoBusy}
            className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-60"
          >
            {plant ? 'Änderung entsteht …' : 'Änderung vorschlagen'}
          </button>
        </div>
      </form>

      {undoKontext && <div className="rounded-card bg-card p-4">
        <p role="status" className="font-semibold text-foreground">Die letzte Änderung wurde gespeichert und bestätigt.</p>
        <ReiseAenderungRuecknahme
          vorher={undoKontext.vorher} nachher={undoKontext.nachher} quelle={quelle}
          onBeschaeftigt={setUndoBusy} onGespeichert={onGespeichert}
        />
      </div>}
      {vorschau && vorschau.basisRevision !== reise.revision && <p role="alert">Die Reise hat sich inzwischen geändert. Bitte erstelle den Vorschlag am aktuellen Stand erneut.</p>}
      {vorschau && vorschau.basisRevision === reise.revision && (
        <>
          {meldung && (
            <div
              role="alert"
              className="rounded-card bg-status-achtung-soft px-4 py-3 text-sm leading-6 text-destructive"
            >
              {meldung}
            </div>
          )}
          <AenderungVorschau
            vorschau={vorschau}
            laeuft={laeuft}
            onUebernehmen={uebernehmen}
            onVerwerfen={() => {
              setVorschau(null)
              setMeldung('')
            }}
          />
          <ReiseAenderungBuchungshinweise vorher={vorschau.vorher} nachher={vorschau.nachher} />
        </>
      )}
    </div>
  )
}

const MODUS_KNOPF = 'min-h-11 min-w-0 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:opacity-50 aria-pressed:bg-primary aria-pressed:text-primary-foreground'

export default function ReiseAenderung(props: ReiseAenderungProps) {
  return <AenderungsSitzung key={`${props.quelle}:${props.reise.id}`} {...props} />
}
function AenderungsSitzung(props: ReiseAenderungProps) {
  const surface = useWorkspaceEditSurface()
  const [modus, setModus] = React.useState<'direkt' | 'simulation' | 'text'>('direkt')
  const [generation, setGeneration] = React.useState(0)
  const [sperre, setSperre] = React.useState(false)
  React.useLayoutEffect(() => { surface?.setBusy(sperre); return () => surface?.setBusy(false) }, [sperre, surface])
  return <section aria-label="Reise ändern" data-aenderung-sperre={sperre ? 'true' : 'false'}>
    <div role="group" className="flex flex-wrap gap-1 rounded-card border border-border bg-card p-1 sm:inline-flex" aria-label="Bearbeitungsart">
      <button data-aenderung-start type="button" disabled={sperre} aria-pressed={modus === 'direkt'} className={MODUS_KNOPF} onClick={() => setModus('direkt')}>Direkt bearbeiten</button>
      <button type="button" disabled={sperre} aria-pressed={modus === 'simulation'} className={MODUS_KNOPF} onClick={() => setModus('simulation')}>Änderung ausprobieren</button>
      <button type="button" disabled={sperre} aria-pressed={modus === 'text'} className={MODUS_KNOPF} onClick={() => setModus('text')}>In eigenen Worten</button>
    </div>
    {modus !== 'text' ? <Manuell key={modus + generation} simulation={modus === 'simulation'} {...props} onSperre={setSperre} onNeu={() => setGeneration(n => n + 1)} /> : <FreitextAenderung {...props} onSperre={setSperre} />}
  </section>
}
