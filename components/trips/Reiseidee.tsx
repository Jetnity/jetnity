'use client'

// components/trips/Reiseidee.tsx
//
// «Jetnity Pro»: ein Feld, ein Satz, ein Vorschlag.
//
// ---------------------------------------------------------------------------
// Drei Zustände, nicht mehr
// ---------------------------------------------------------------------------
//
//   · `beschreiben` – das Feld. Hier beginnt es und hierhin führt „Beschreibung
//     ändern“ zurück, mit dem Text von vorher.
//   · `laeuft` – der Aufruf. Das Feld bleibt sichtbar; wer wartet, soll sehen,
//     worauf.
//   · `vorschlag` – die Vorschau anstelle des Felds. Erst ein Klick auf
//     „Übernehmen“ speichert.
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
import { ArrowRight } from 'lucide-react'

import { usePlanenIdeeMelden } from '@/components/trips/PlanenEinstiegNavigation'
import Planungsfortschritt from '@/components/trips/Planungsfortschritt'
import VorschlagVorschau from '@/components/trips/VorschlagVorschau'
import { vorschlagErzeugen, vorschlagOrteAufloesen, vorschlagUebernehmen } from '@/lib/reisevorschlag/aktionen'
import { vorschlagAlsReise } from '@/lib/reisevorschlag/abbildung'
import { VORSCHLAG_GRENZEN, type Reisevorschlag } from '@/lib/reisevorschlag/schema'
import { usePlanningCreationLifecycle } from '@/components/trips/usePlanningCreationLifecycle'
import { feldInSichtNehmen } from '@/lib/formular/sicht'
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
  'Der Vorschlag konnte gerade nicht erstellt werden. Deine Beschreibung bleibt hier. Bitte versuche es erneut.'

const UEBERNAHME_TRANSPORT =
  'Dieser Vorschlag konnte gerade nicht übernommen werden. Er bleibt hier. Bitte versuche es erneut.'

const BEISPIELE = [
  '7 Tage Thailand ab Zürich, zwei Personen, maximal CHF 3’000, Strand, gutes Essen und nicht zu stressig.',
  'Zehn Tage Portugal im Mai, Lissabon und Algarve, Kultur und Küche, entspanntes Tempo.',
  'Familienreise nach Südtirol, zwei Erwachsene und zwei Kinder, eine Woche Natur und Wandern.',
]

const KNOPF_NEBEN =
  'inline-flex min-h-11 items-center justify-center rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-60'
const MELDUNG_LINK = 'inline-flex min-h-11 items-center font-semibold underline decoration-border decoration-2 underline-offset-4'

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
  const feld = React.useRef<HTMLTextAreaElement>(null)
  const vorschau = React.useRef<HTMLHeadingElement>(null)

  // Eine Kennung je Vorschlag. Sie entsteht erst, wenn ein Entwurf da ist,
  // und bleibt für jeden erneuten Übernahmeversuch desselben Vorschlags.
  const clientRef = React.useRef('')

  const plant = laeuft && !vorschlag

  // Feld und Vorschau lösen sich ab; der Fokus geht mit, sonst fiele er auf die Seite zurück.
  const zeigtVorschlag = vorschlag !== null
  const zeigte = React.useRef(zeigtVorschlag)
  React.useEffect(() => {
    if (zeigte.current === zeigtVorschlag) return
    zeigte.current = zeigtVorschlag
    feldInSichtNehmen(zeigtVorschlag ? vorschau.current : feld.current)
  }, [zeigtVorschlag])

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

  const meldungsfeld = meldung ? (
    <div role="alert" className="grid gap-1 rounded-control bg-muted px-4 py-3 text-sm leading-6 text-foreground">
      <p>{meldung}</p>
      {bestehendeReise ? (
        <p className="flex flex-wrap gap-x-5">
          <Link href={`/reisen/${bestehendeReise}` as Route} className={MELDUNG_LINK}>Reise öffnen</Link>
          <Link href="/register" className={MELDUNG_LINK}>Konto erstellen</Link>
        </p>
      ) : null}
    </div>
  ) : null

  if (vorschlag) {
    return (
      <VorschlagVorschau
        vorschlag={vorschlag}
        warnungen={warnungen}
        laeuft={laeuft}
        angemeldet={angemeldet}
        meldung={meldungsfeld}
        titelRef={vorschau}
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
    )
  }

  const kontoFehlt = kontoNoetig && !angemeldet

  return (
    <form onSubmit={erzeugen} aria-busy={laeuft} className="grid min-w-0 max-w-full gap-5 rounded-card border border-border bg-card p-5 sm:p-6">
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="reiseidee-titel" className="text-subtitle text-foreground">Beschreibe deine Reise</h2>
          <p className="text-meta text-muted-foreground">
            {angemeldet ? 'Reise in deinem Konto' : kontoNoetig ? 'Jetnity-Konto erforderlich' : 'Ohne Konto möglich'}
          </p>
        </div>
        <p id="reiseidee-hinweis" className="mt-1 text-body text-muted-foreground">
          {kontoFehlt
            ? 'Für Jetnity Pro brauchst du ein Jetnity-Konto. Selbst planen kannst du weiterhin ohne Konto.'
            : 'Wohin, wie lange, mit wem und was dir wichtig ist. Jetnity macht daraus einen Vorschlag mit Zielen und Tagesplan.'}
        </p>
      </div>

      {kontoFehlt ? (
        <div className="flex flex-wrap gap-3">
          <Link href="/register" className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Konto erstellen</Link>
          <Link href="/login" className={KNOPF_NEBEN}>Anmelden</Link>
        </div>
      ) : (
        <>
          <div className="grid min-w-0 gap-3">
            <textarea
              ref={feld}
              aria-labelledby="reiseidee-titel"
              aria-describedby="reiseidee-hinweis"
              value={freitext}
              disabled={laeuft}
              onChange={(ereignis) => {
                if (lifecycle.gesperrt()) return
                setFreitext(ereignis.target.value)
              }}
              rows={5}
              maxLength={VORSCHLAG_GRENZEN.freitextMaximum}
              placeholder={`Zum Beispiel: ${BEISPIELE[0]}`}
              className="block w-full min-w-0 max-w-full resize-y rounded-control border border-input bg-card px-3.5 py-3 text-base leading-6 text-foreground placeholder:text-muted-foreground disabled:opacity-60"
            />
            <div role="group" aria-label="Beispiel einsetzen" className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              <span className="text-meta text-muted-foreground">Beispiele</span>
              {BEISPIELE.map((beispiel, stelle) => (
                <button
                  key={beispiel}
                  type="button"
                  disabled={laeuft}
                  onClick={() => {
                    if (lifecycle.gesperrt()) return
                    setFreitext(beispiel)
                  }}
                  className="inline-flex min-h-11 items-center rounded-full border border-input bg-card px-4 text-meta font-medium text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-60"
                >
                  {['Thailand', 'Portugal', 'Südtirol'][stelle]}
                </button>
              ))}
            </div>
          </div>

          {plant ? <Planungsfortschritt /> : null}
          {meldungsfeld}

          <div className="flex min-w-0 flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 text-meta text-muted-foreground">
              Du siehst den Vorschlag zuerst. Gespeichert wird erst, wenn du ihn übernimmst.
            </p>
            <button
              type="submit"
              disabled={laeuft}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-60"
            >
              {plant ? 'Vorschlag entsteht …' : 'Vorschlag erstellen'}
              {!plant && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </>
      )}
    </form>
  )
}
