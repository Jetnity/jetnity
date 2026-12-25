'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { CircleUserRound } from 'lucide-react'
import FooterSitzung from '@/components/layout/FooterSitzung'
import useSitzungsstand from '@/components/layout/useSitzungsstand'
import DarstellungWahl from './DarstellungWahl'
import useWorkspaceTheme from './useWorkspaceTheme'

function DarstellungImMenue() {
  const { theme, setTheme } = useWorkspaceTheme()
  return <DarstellungWahl theme={theme} onWahl={setTheme} />
}

/**
 * Kontomenü der gemeinsamen Kopfzeile. Auf öffentlichen Seiten gibt es keine Seitenleiste, in der die
 * Darstellung wohnt; dort steht die Wahl hier (`darstellung`). Im Arbeitsbereich bleibt sie in der Seitenleiste.
 */
export default function WorkspaceAccountMenu({ darstellung = false }: { darstellung?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null)
  const gast = useSitzungsstand() === 'gast'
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
        {gast ? (
          <div className="workspace-account-gast">
            <p>Mit einem Konto sind deine Reisen auf allen Geräten da.</p>
            <Link href="/register" className="workspace-button workspace-primary">Konto erstellen</Link>
          </div>
        ) : (
          <ul aria-label="Konto">
            <li><Link href="/account/merkliste">Merkliste</Link></li>
            <li><Link href="/account/bookings">Bestätigte Buchungen</Link></li>
            <li><Link href="/account/settings">Einstellungen</Link></li>
          </ul>
        )}
        <ul className="workspace-session"><FooterSitzung workspace /></ul>
        {darstellung && <DarstellungImMenue />}
        <ul aria-label="Jetnity" className="workspace-account-klein">
          <li><a href="mailto:info@jetnity.ch">Kontakt</a></li>
          <li><Link href="/privacy">Datenschutz</Link></li>
          <li><Link href="/terms">AGB</Link></li>
          <li><Link href="/impressum">Impressum</Link></li>
          <li><Link href="/datenquellen">Datenquellen</Link></li>
        </ul>
      </div>
    </details>
  )
}
