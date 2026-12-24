/**
 * Das neutrale Jetnity-Motiv (`.jet-motiv` in `styles/globals.css`): der einzige Rückfall für ein Ortsbild, wenn es
 * kein Unsplash-Foto gibt. Dekorativ, ohne Alt-Text und ohne Nennung, weil es weder Ort noch Foto behauptet.
 * `data-motiv` an einem Vorfahren wählt die Spielart (`lib/ui/motiv-variante.ts`).
 * Der Container braucht `position: relative`, wenn `fuellen` gesetzt ist.
 */
export function Ortsmotiv({ fuellen = true, className = '' }: { fuellen?: boolean; className?: string }) {
  return <span aria-hidden="true" data-ortsmotiv="" className={`jet-motiv${fuellen ? ' jet-motiv-fuellen' : ''}${className ? ` ${className}` : ''}`} />
}
