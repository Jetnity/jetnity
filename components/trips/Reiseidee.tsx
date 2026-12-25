'use client'

// components/trips/Reiseidee.tsx
//
// Der Einstieg, den Jetnity V2 eigentlich meint: ein Feld, ein Satz, eine Reise.
//
// ---------------------------------------------------------------------------
// Drei Zustände, nicht mehr
// ---------------------------------------------------------------------------
//
//   · `beschreiben` – das Feld. Hier beginnt es und hierhin führt „Beschreibung
//     ändern“ zurück, mit dem Text von vorher.
//   · `laeuft` – der Aufruf. Das Feld bleibt sichtbar; wer wartet, soll sehen,
//     worauf.
//   · `vorschlag` – die Vorschau. Erst ein Klick auf „Übernehmen“ speichert.
//
// Es gibt keinen Zustand „gespeichert“: Nach dem Übernehmen wechselt die Seite
// in den Arbeitsbereich der Reise. Ein Erfolgshinweis, der stehen bleibt, wäre
// eine zweite Wahrheit über denselben Vorgang.
//
// ---------------------------------------------------------------------------
// Zwei Ausgänge, wie beim Formular
// ---------------------------------------------------------------------------
//
// Ohne Konto legt `gastreiseAblegen()` die Reise im `localStorage` ab, mit Konto
// `vorschlagUebernehmen()` in der Datenbank. Beide Wege sind die bestehenden aus
// Phase 1.5; für Modellreisen entsteht keine zweite Persistenz.
//
// `clientRef` entsteht mit dem Vorschlag und bleibt an ihm hängen. Das ist der
// Grund, warum Doppelklick, Reload und ein erneuter Anlauf nach einem
// Netzwerkabbruch dieselbe Reise ergeben und nicht drei: Im Konto über
// `unique (user_id, client_ref)`, im Browser über die Kennungsprüfung in
// `gastreiseAblegen()`. Ein fehlgeschlagener Übernahmeversuch ersetzt sie nicht.
//
// Ein schon an das Konto gesendeter Aufruf wird nicht als abgebrochen behandelt.
//
// ---------------------------------------------------------------------------
// Ein Fehler löscht keinen Vorschlag
// ---------------------------------------------------------------------------
//
// Scheitert das Speichern – voller Browserspeicher, abgebrochene Verbindung,
// bereits bestehender Gastentwurf –, bleibt die Vorschau stehen und die Meldung
// erscheint darüber. Ein Vorschlag, der mit seinem Fehler verschwindet, ist ein
// verlorener Aufruf, und dieser Aufruf hat Geld gekostet.

import * as React from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Sparkles } from 'lucide-react'

import { usePlanenIdeeMelden } from '@/components/trips/PlanenEinstiegNavigation'
import Planungsfortschritt from '@/components/trips/Planungsfortschritt'
import VorschlagVorschau from '@/components/trips/VorschlagVorschau'
import { vorschlagErzeugen, vorschlagOrteAufloesen, vorschlagUebernehmen } from '@/lib/reisevorschlag/aktionen'
import { vorschlagAlsReise } from '@/lib/reisevorschlag/abbildung'
import { VORSCHLAG_GRENZEN, type Reisevorschlag } from '@/lib/reisevorschlag/schema'
import { usePlanningCreationLifecycle } from '@/components/trips/usePlanningCreationLifecycle'
import { gastCreateGateMeldung, gastCreateJetztPruefen } from '@/lib/trips/create-entry'
import {
  GastreiseBelegtOhneKennungFehler,
  GastreiseBestehtFehler,
  GastreiseUnbrauchbarFehler,
  GastspeicherUnlesbarFehler,
  SpeicherFehler,
  gastreiseAblegen,
  kennungErzeugen,
} from '@/lib/trips/gastspeicher'

type ReiseideeProps = {
  /** Kommt aus der Server-Komponente: `auth.getUser()` auf dem Server, nicht geraten. */
  angemeldet: boolean
  /**
   * Kommt ebenfalls vom Server: Mit Jetnity Pro verlangt ein Entwurf ein Konto.
   * Dann darf hier nicht «Ohne Konto möglich» stehen. Ohne Angabe gilt der bisherige Stand.
   */
  kontoNoetig?: boolean
  initialIdee?: string
}

const ENTWURF_TRANSPORT =
  'Der Entwurf konnte gerade nicht erstellt werden. Deine Beschreibung bleibt hier. Bitte versuche es erneut.'

const UEBERNAHME_TRANSPORT =
  'Dieser Vorschlag konnte gerade nicht übernommen werden. Er bleibt hier. Bitte versuche es erneut.'

const BEISPIELE = [
  '7 Tage Thailand ab Zürich, zwei Personen, maximal CHF 3’000, Strand, gutes Essen und nicht zu stressig.',
  'Zehn Tage Portugal im Mai, Lissabon und Algarve, Kultur und Küche, entspanntes Tempo.',
  'Familienreise nach Südtirol, zwei Erwachsene und zwei Kinder, eine Woche Natur und Wandern.',
]

export default function Reiseidee({ angemeldet, kontoNoetig = false, initialIdee = '' }: ReiseideeProps) {
  const router = useRouter()
  const lifecycle = usePlanningCreationLifecycle()
  const { laeuft } = lifecycle
  const [freitext, setFreitext] = React.useState(initialIdee)
  usePlanenIdeeMelden(freitext)
  const [vorschlag, setVorschlag] = React.useState<Reisevorschlag | null>(null)
  const [warnungen, setWarnungen] = React.useState<string[]>([])
  const [meldung, setMeldung] = React.useState('')
  const [bestehendeReise, setBestehendeReise] = React.useState('')
  const [warteMs, setWarteMs] = React.useState(0)

  // Eine Kennung je Vorschlag. Sie entsteht erst, wenn ein Entwurf da ist,
  // und bleibt für jeden erneuten Übernahmeversuch desselben Vorschlags.
  const clientRef = React.useRef('')

  const plant = laeuft && !vorschlag

  React.useEffect(() => {
    if (!plant) {
      setWarteMs(0)
      return
    }
    const beginn = Date.now()
    const uhr = window.setInterval(() => setWarteMs(Date.now() - beginn), 1000)
    return () => window.clearInterval(uhr)
  }, [plant])

  const erzeugen = async (ereignis: React.FormEvent<HTMLFormElement>) => {
    ereignis.preventDefault()
    if (lifecycle.gesperrt()) return

    const gate = gastCreateJetztPruefen(angemeldet)
    if (!gate.erlaubt) {
      setBestehendeReise(gate.grund === 'besteht' ? gate.bestehendeId : '')
      setMeldung(gastCreateGateMeldung(gate))
      setVorschlag(null)
      setWarnungen([])
      return
    }

    const text = freitext
    setMeldung('')
    setBestehendeReise('')
    setVorschlag(null)
    setWarnungen([])
    const lauf = lifecycle.beginnen()
    if (lauf === null) return

    try {
      const ergebnis = await vorschlagErzeugen(text)
      if (!lifecycle.aktuell(lauf)) return
      lifecycle.beenden(lauf)

      if (!ergebnis.ok) {
        setMeldung(ergebnis.meldung)
        return
      }

      clientRef.current = kennungErzeugen('trip')
      setVorschlag(ergebnis.vorschlag)
      setWarnungen(ergebnis.warnungen)
    } catch {
      if (!lifecycle.aktuell(lauf)) return
      setMeldung(ENTWURF_TRANSPORT)
      lifecycle.beenden(lauf)
    }
  }

  const uebernehmen = async () => {
    if (!vorschlag || lifecycle.gesperrt()) return

    const gate = gastCreateJetztPruefen(angemeldet)
    if (!gate.erlaubt) {
      setBestehendeReise(gate.grund === 'besteht' ? gate.bestehendeId : '')
      setMeldung(gastCreateGateMeldung(gate))
      return
    }

    const snapshot = vorschlag
    const ref = clientRef.current
    setMeldung('')
    setBestehendeReise('')
    const lauf = lifecycle.beginnen()
    if (lauf === null) return

    try {
      if (angemeldet) {
        const ergebnis = await vorschlagUebernehmen({ clientRef: ref, vorschlag: snapshot })
        // Der Konto-Aufruf ist bereits unterwegs und wird hier nicht zurückgenommen.
        if (!lifecycle.aktuell(lauf)) return
        if (!ergebnis.ok) {
          setMeldung(ergebnis.meldung)
          lifecycle.beenden(lauf)
          return
        }
        router.push(`/reisen/${ergebnis.wert}` as Route)
        return
      }

      const orte = await vorschlagOrteAufloesen(snapshot)
      if (!lifecycle.aktuell(lauf)) return
      if (!orte.ok) { setMeldung(orte.meldung); lifecycle.beenden(lauf); return }
      try {
        const reise = gastreiseAblegen(
          vorschlagAlsReise(snapshot, ref, kennungErzeugen, new Date().toISOString(), orte.orte),
        )
        if (!lifecycle.aktuell(lauf)) return
        router.push(`/reisen/${reise.id}` as Route)
      } catch (fehler) {
        if (!lifecycle.aktuell(lauf)) return
        lifecycle.beenden(lauf)

        if (fehler instanceof GastreiseBestehtFehler) {
          setBestehendeReise(fehler.bestehendeId)
          setMeldung(fehler.message)
          return
        }
        if (
          fehler instanceof GastreiseUnbrauchbarFehler ||
          fehler instanceof GastspeicherUnlesbarFehler ||
          fehler instanceof GastreiseBelegtOhneKennungFehler
        ) {
          setBestehendeReise('')
          setMeldung(fehler.message)
          return
        }

        setMeldung(
          fehler instanceof SpeicherFehler
            ? fehler.message
            : 'Dieser Vorschlag konnte auf diesem Gerät nicht gespeichert werden. Bitte prüfe den Browserspeicher.',
        )
      }
    } catch {
      if (!lifecycle.aktuell(lauf)) return
      setMeldung(UEBERNAHME_TRANSPORT)
      lifecycle.beenden(lauf)
    }
  }

  return (
    <div className="grid min-w-0 max-w-full gap-6">
      <form
        onSubmit={erzeugen}
        aria-busy={laeuft}
        className="min-w-0 max-w-full rounded-[28px] border border-black/5 border-t-[3px] border-t-citrus-400 bg-white p-5 shadow-[0_24px_80px_rgba(15,46,42,0.08)] sm:p-8"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-800 px-3 py-1 text-xs font-semibold text-white">
            <Sparkles className="h-3.5 w-3.5 text-citrus-300" aria-hidden="true" />
            Intelligente Planung
          </span>
          <span className="inline-flex max-w-full break-words rounded-full bg-surface-100 px-3 py-1 text-xs font-semibold text-brand-800">
            {angemeldet ? 'Reise in deinem Konto' : kontoNoetig ? 'Jetnity-Konto erforderlich' : 'Ohne Konto möglich'}
          </span>
        </div>

        <h1 className="mt-4 max-w-full break-words text-display text-brand-900">
          Beginnen wir mit deiner Reise.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-900 sm:text-base">
          Beschreibe sie so, wie du sie einem Freund erzählen würdest. Jetnity macht daraus einen
          Entwurf mit Etappen und Tagesstruktur – und zeigt ihn dir, bevor etwas gespeichert wird.
        </p>

        <label className="mt-7 grid min-w-0 gap-2 text-sm font-medium text-brand-800">
          Deine Reise in eigenen Worten
          <textarea
            value={freitext}
            disabled={laeuft}
            onChange={(ereignis) => {
              if (lifecycle.gesperrt()) return
              setFreitext(ereignis.target.value)
            }}
            rows={4}
            maxLength={VORSCHLAG_GRENZEN.freitextMaximum}
            placeholder={`z. B. ${BEISPIELE[0]}`}
            className="w-full min-w-0 max-w-full resize-y rounded-2xl border border-line-200 bg-surface-0 px-4 py-3 text-base leading-6 outline-none transition placeholder:text-ink-600 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/10"
          />
        </label>

        <p className="mt-4 max-w-full break-words text-xs leading-5 text-ink-700">
          Kurzbeispiele. Sie füllen nur das Feld und starten keine Planung.
        </p>
        <div className="mt-2 flex min-w-0 flex-wrap gap-2">
          {BEISPIELE.map((beispiel, stelle) => (
            <button
              key={beispiel}
              type="button"
              disabled={laeuft}
              onClick={() => {
                if (lifecycle.gesperrt()) return
                setFreitext(beispiel)
              }}
              className="inline-flex min-h-11 max-w-full items-center rounded-full border border-line-200 px-4 text-left text-xs font-medium text-ink-900 transition hover:border-line-500 disabled:pointer-events-none disabled:opacity-60"
            >
              <span className="truncate">{['Thailand', 'Portugal', 'Südtirol'][stelle]}</span>
            </button>
          ))}
        </div>

        {plant && (
          <div className="mt-5">
            <Planungsfortschritt laufzeitMs={warteMs} />
          </div>
        )}

        {meldung && !vorschlag && (
          <div
            role="alert"
            className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-700"
          >
            {meldung}
          </div>
        )}

        <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-4 border-t border-line-200 pt-6 sm:flex-row sm:items-center">
          <p className="min-w-0 text-xs leading-5 text-ink-700">
            Der Entwurf wird dir zuerst gezeigt. Gespeichert wird nichts ohne deine Freigabe.
          </p>
          <button
            type="submit"
            disabled={laeuft}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-brand-800 px-6 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(21,58,51,0.18)] transition hover:-translate-y-0.5 hover:bg-brand-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:pointer-events-none disabled:opacity-60"
          >
            {plant ? 'Entwurf entsteht …' : 'Entwurf erstellen'}
            {!plant && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </form>

      {vorschlag && (
        <>
          {meldung && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-700"
            >
              <p>{meldung}</p>
              {bestehendeReise && (
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  <Link
                    href={`/reisen/${bestehendeReise}` as Route}
                    className="font-semibold underline underline-offset-2"
                  >
                    Entwurf öffnen
                  </Link>
                  <Link href="/register" className="font-semibold underline underline-offset-2">
                    Konto erstellen
                  </Link>
                </p>
              )}
            </div>
          )}

          <VorschlagVorschau
            vorschlag={vorschlag}
            warnungen={warnungen}
            laeuft={laeuft}
            angemeldet={angemeldet}
            onUebernehmen={uebernehmen}
            onAendern={() => {
              if (lifecycle.gesperrt()) return
              setVorschlag(null)
              setWarnungen([])
              setMeldung('')
              setBestehendeReise('')
            }}
            onVerwerfen={() => {
              if (lifecycle.gesperrt()) return
              setVorschlag(null)
              setWarnungen([])
              setFreitext('')
              setMeldung('')
              setBestehendeReise('')
            }}
          />
        </>
      )}
    </div>
  )
}
