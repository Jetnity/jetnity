import type { ReactNode } from 'react'
import { ArrowLeftRight } from 'lucide-react'

/**
 * Horizontale Suchleiste aller fünf Kategorien: erst die Orte, dann Daten, Auswahl und Suche.
 * Die Anordnung folgt der verfügbaren Breite (`suchleiste.css`), nicht dem Gerät.
 */
export default function Suchleiste({ orte, anzahlOrte, tausch, zweizeilig = false, children }: {
  orte: ReactNode
  anzahlOrte: 1 | 2 | 3
  tausch?: { label: string; onClick: () => void; disabled?: boolean }
  /** Drei Orte oder eine lange Aktion passen auch auf dem Desktop nicht in eine Zeile. */
  zweizeilig?: boolean
  children: ReactNode
}) {
  return (
    <div className="sl-rahmen">
      <div className="sl" data-zweizeilig={zweizeilig || anzahlOrte === 3 || undefined}>
        <div className="sl-orte" data-orte={anzahlOrte}>
          {orte}
          {tausch ? (
            <button type="button" className="sl-tausch" aria-label={tausch.label} title={tausch.label}
              disabled={tausch.disabled} onClick={tausch.onClick}>
              <ArrowLeftRight size={17} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div className="sl-rest">{children}</div>
      </div>
    </div>
  )
}
