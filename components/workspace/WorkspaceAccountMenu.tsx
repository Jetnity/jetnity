'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { CircleUserRound } from 'lucide-react'
import FooterSitzung from '@/components/layout/FooterSitzung'
import useSitzungsstand from '@/components/layout/useSitzungsstand'

/**
 * Kontomenü der gemeinsamen Kopfzeile. Ohne `children` zeigt es den Inhalt des Arbeitsbereichs. Öffentliche Seiten
 * geben ihren eigenen Inhalt mit: Sitzung und Darstellung; Rechtliches und Kontakt stehen dort im Fuss.
 */
export default function WorkspaceAccountMenu({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) ref.current?.removeAttribute('open')
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  return (
    <details ref={ref} className="workspace-account" onKeyDown={(e) => {
      if (e.key === 'Escape') { ref.current?.removeAttribute('open'); ref.current?.querySelector('summary')?.focus() }
    }}>
      <summary className="kopf-profil" aria-label="Kontomenü" title="Konto">
        <CircleUserRound aria-hidden="true" />
      </summary>
      <div className="workspace-account-panel" onClick={(e) => {
        if ((e.target as HTMLElement).closest('a')) ref.current?.removeAttribute('open')
      }}>
        {children ?? <Arbeitsbereichsmenue />}
      </div>
    </details>
  )
}

/** Was ein Konto bringt: für Gäste an der Stelle, an der sonst die Kontoziele stehen. */
export function KontoAngebot() {
  return (
    <div className="workspace-account-gast">
      <p>Mit einem Konto sind deine Reisen auf allen Geräten da.</p>
      <Link href="/register" className="workspace-button workspace-primary">Konto erstellen</Link>
    </div>
  )
}

function Arbeitsbereichsmenue() {
  const gast = useSitzungsstand() === 'gast'
  return (
    <>
      {gast ? <KontoAngebot /> : (
        <ul aria-label="Konto">
          <li><Link href="/account/merkliste">Merkliste</Link></li>
          <li><Link href="/account/bookings">Bestätigte Buchungen</Link></li>
          <li><Link href="/account/settings">Einstellungen</Link></li>
        </ul>
      )}
      <ul className="workspace-session"><FooterSitzung workspace /></ul>
      <ul aria-label="Jetnity" className="workspace-account-klein">
        <li><a href="mailto:info@jetnity.ch">Kontakt</a></li>
        <li><Link href="/privacy">Datenschutz</Link></li>
        <li><Link href="/terms">AGB</Link></li>
        <li><Link href="/impressum">Impressum</Link></li>
        <li><Link href="/datenquellen">Datenquellen</Link></li>
      </ul>
    </>
  )
}
