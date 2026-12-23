'use client'

import { useId, useRef, useState } from 'react'
import {
  ABSCHNITTSUNTERLAGEN_GESPERRT,
  abschnittsunterlagenAktiv,
  dateigroesseVorLesenPruefen,
  dokumentAuswahlLesen,
  type Abschnittsdokument,
  type AbschnittsunterlagenVertrag,
  type DokumentAuswahl,
} from '@/lib/trips/abschnittsunterlagen'

const knopf = 'min-h-11 min-w-11 max-w-full whitespace-normal [overflow-wrap:anywhere] rounded-full border border-line-300 px-4 py-2 text-sm font-semibold text-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 disabled:opacity-50'
const dateiFeld = 'sr-only'

export type UnterlagenAktion =
  | { art: 'speichern'; auswahl: DokumentAuswahl }
  | { art: 'abbrechen' }
  | { art: 'oeffnen'; documentId: string }
  | { art: 'entfernen'; documentId: string }

export type UnterlagenErgebnis =
  | { ok: true }
  | { ok: false; fehler: string }

export default function AbschnittsunterlagenBereich({
  originalItemId,
  dokumente,
  vertrag,
  status,
  onAktion,
}: {
  originalItemId: string
  dokumente: readonly Abschnittsdokument[]
  vertrag?: AbschnittsunterlagenVertrag
  status?: string | null
  onAktion: (aktion: UnterlagenAktion) => Promise<UnterlagenErgebnis>
}) {
  const aktiv = abschnittsunterlagenAktiv(vertrag)
  const eingabeId = useId()
  const statusId = useId()
  const dateiRef = useRef<HTMLInputElement>(null)
  const auswahlKnopfRef = useRef<HTMLButtonElement>(null)
  const sperre = useRef(false)
  const [auswahl, setAuswahl] = useState<DokumentAuswahl | null>(null)
  const [meldung, setMeldung] = useState<string | null>(status ?? null)
  const [laeuft, setLaeuft] = useState(false)

  if (!aktiv) return null

  async function dateiGewaehlt(datei: File | undefined) {
    if (!datei || sperre.current) return
    sperre.current = true
    setLaeuft(true)
    try {
      dateigroesseVorLesenPruefen(datei.size)
      const bytes = new Uint8Array(await datei.arrayBuffer())
      const gelesen = dokumentAuswahlLesen({ fileName: datei.name, mimeType: datei.type, bytes })
      setAuswahl(gelesen)
      setMeldung('Unterlage ausgewählt.')
    } catch (fehler) {
      setAuswahl(null)
      setMeldung(fehler instanceof Error ? fehler.message : 'Die Auswahl ist ungültig.')
    } finally {
      sperre.current = false
      setLaeuft(false)
    }
  }

  async function ausfuehren(aktion: UnterlagenAktion) {
    if (sperre.current) return
    sperre.current = true
    setLaeuft(true)
    try {
      const ergebnis = await onAktion(aktion)
      if (!ergebnis.ok) {
        setMeldung(ergebnis.fehler)
        return
      }
      if (aktion.art === 'speichern') {
        setAuswahl(null)
        setMeldung('Unterlage verfügbar.')
      } else if (aktion.art === 'entfernen') {
        setMeldung('Unterlage entfernt.')
      } else if (aktion.art === 'abbrechen') {
        setAuswahl(null)
        setMeldung('Auswahl abgebrochen.')
      } else if (aktion.art === 'oeffnen') {
        setMeldung('Unterlage geöffnet.')
      }
    } catch (fehler) {
      setMeldung(fehler instanceof Error ? fehler.message : 'Vorgang fehlgeschlagen.')
    } finally {
      sperre.current = false
      setLaeuft(false)
      if (aktion.art === 'abbrechen' || aktion.art === 'speichern') {
        auswahlKnopfRef.current?.focus()
      }
    }
  }

  const sichtbar = dokumente.filter((dokument) => dokument.originalItemId === originalItemId)

  return (
    <section
      data-abschnittsunterlagen={originalItemId}
      className="mt-3 min-w-0 max-w-full rounded-2xl border border-line-200 bg-card p-3 text-card-foreground"
      aria-labelledby={`${eingabeId}-titel`}
    >
      <h3 id={`${eingabeId}-titel`} className="text-sm font-semibold text-ink-900">Unterlagen</h3>
      <p className="mt-1 max-w-prose break-words text-sm text-ink-800 [overflow-wrap:anywhere]">
        Eigene Dateien zu diesem Reiseabschnitt. Keine Buchungsbestätigung und keine Preisangabe.
      </p>
      {sichtbar.length === 0 && !auswahl ? (
        <p className="mt-2 text-sm text-ink-800" data-unterlagen-leer="">Keine Unterlagen.</p>
      ) : null}
      <ul className="mt-2 grid min-w-0 gap-2">
        {sichtbar.map((dokument) => (
          <li key={dokument.documentId} className="flex min-w-0 flex-wrap items-center gap-2" data-unterlage={dokument.documentId}>
            <span className="min-w-0 flex-1 break-words text-sm text-ink-900 [overflow-wrap:anywhere]">{dokument.displayName}</span>
            <button type="button" className={knopf} disabled={laeuft} onClick={() => { void ausfuehren({ art: 'oeffnen', documentId: dokument.documentId }) }}>
              Öffnen
            </button>
            <button type="button" className={knopf} disabled={laeuft} onClick={() => { void ausfuehren({ art: 'entfernen', documentId: dokument.documentId }) }}>
              Entfernen
            </button>
          </li>
        ))}
      </ul>
      {auswahl ? (
        <p className="mt-2 min-w-0 break-words text-sm text-ink-800 [overflow-wrap:anywhere]" data-unterlagen-auswahl="">
          Ausgewählt: {auswahl.displayName}
        </p>
      ) : null}
      <div className="mt-3 flex min-w-0 flex-wrap gap-2">
        <input
          id={eingabeId}
          ref={dateiRef}
          className={dateiFeld}
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          aria-label="Unterlagendatei wählen"
          onChange={(event) => {
            const datei = event.target.files?.[0]
            event.target.value = ''
            void dateiGewaehlt(datei)
          }}
        />
        <button
          ref={auswahlKnopfRef}
          type="button"
          className={knopf}
          disabled={laeuft}
          onClick={() => dateiRef.current?.click()}
        >
          Unterlage auswählen
        </button>
        {auswahl ? (
          <>
            <button type="button" className={knopf} disabled={laeuft} onClick={() => { void ausfuehren({ art: 'speichern', auswahl }) }}>
              Speichern
            </button>
            <button type="button" className={knopf} disabled={laeuft} onClick={() => { void ausfuehren({ art: 'abbrechen' }) }}>
              Auswahl abbrechen
            </button>
          </>
        ) : null}
      </div>
      <p id={statusId} role="status" aria-live="polite" className="mt-2 min-w-0 break-words text-sm text-ink-800 [overflow-wrap:anywhere]">
        {meldung ?? (sichtbar.length > 0 ? 'Unterlage verfügbar.' : '')}
      </p>
      {!aktiv ? <p className="sr-only">{ABSCHNITTSUNTERLAGEN_GESPERRT}</p> : null}
    </section>
  )
}
