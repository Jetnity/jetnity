'use client'

import * as React from 'react'
import { oeffentlicheFehlerId } from '@/lib/next/oeffentliche-fehler-id'
import { FEHLERSEITE_STIL } from '@/lib/ui/fehlerseite-stil'
import { WORKSPACE_THEME_BOOT, WORKSPACE_THEME_KEY } from '@/lib/ui/workspace-theme-boot'

/**
 * Root-Fehlergrenze des App Routers.
 * Ersetzt das Root-Layout und darf deshalb keine Secrets, Stacks oder
 * internen Diagnosedetails anzeigen. Schweizer Schreibweise: ss.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  React.useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[GlobalRouteError]', error)
    }
  }, [error])

  // Beim Einsetzen im Browser verliert `html` seine Attribute und das Boot-Skript läuft nicht erneut.
  React.useLayoutEffect(() => {
    try {
      if (localStorage.getItem(WORKSPACE_THEME_KEY) === 'dark') document.documentElement.setAttribute('data-workspace-theme', 'dark')
    } catch { /* Ohne Speicherzugriff bleibt die helle Darstellung. */ }
  }, [])

  const id = oeffentlicheFehlerId(error?.digest, React.useId())

  return (
    <html lang="de" suppressHydrationWarning>
      <head>
        <title>Fehler – Jetnity</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style dangerouslySetInnerHTML={{ __html: FEHLERSEITE_STIL }} />
        <script dangerouslySetInnerHTML={{ __html: WORKSPACE_THEME_BOOT }} />
      </head>
      <body>
        <main>
          <div className="karte">
            <h1>Das hat gerade nicht funktioniert</h1>
            <p>Jetnity konnte nicht geladen werden. Oft hilft ein zweiter Versuch.</p>
            {process.env.NODE_ENV !== 'production' ? (
              <pre>{String(error?.message ?? 'Unbekannter Fehler')}</pre>
            ) : null}
            <div className="wege">
              <button
                type="button"
                className="weg haupt"
                onClick={() => {
                  // Root-Layout-SSR-Fehler bleiben nach React-reset() allein stehen:
                  // die fehlgeschlagene Root-RSC-Payload wird nicht neu angefordert.
                  // Ein voller Dokumentneustart macht Retry bedienbar und stellt die
                  // App wieder her, sobald die Ursache weg ist.
                  reset()
                  window.location.reload()
                }}
              >
                Erneut versuchen
              </button>
              {/* Global-Error ersetzt das Root-Layout; next/link braucht den App-Router-Kontext. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- harter Dokumentneustart ohne Root-Layout */}
              <a href="/reisen" className="weg">Meine Reisen</a>
            </div>
            <p className="hilfe">
              Hilft das nicht? Du kannst uns unter <a href="mailto:info@jetnity.ch">info@jetnity.ch</a> schreiben und
              die angezeigte Fehler-ID angeben. Fehler-ID: <span style={{ fontFamily: 'ui-monospace, monospace' }}>{id}</span>
            </p>
          </div>
        </main>
      </body>
    </html>
  )
}
