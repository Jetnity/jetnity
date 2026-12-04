import type { ReactElement } from 'react'

/** Das Select bleibt die einzige bedienbare Fläche. Im Workspace kann der
 * sichtbare Wert umbrechen, auch wenn das native Menü nur eine Zeile darstellt. */
export default function AuswahlMitUmbruch({ text, children }: { text?: string; children: ReactElement }) {
  if (text === undefined) return children
  return (
    <span className="wdp-select-frame">
      {children}
      <span className="wdp-select-value" aria-hidden="true" hidden suppressHydrationWarning>{text}</span>
    </span>
  )
}
