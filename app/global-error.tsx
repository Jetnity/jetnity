'use client'

import * as React from 'react'
import { oeffentlicheFehlerId } from '@/lib/next/oeffentliche-fehler-id'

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

  const id = oeffentlicheFehlerId(error?.digest, React.useId())

  return (
    <html lang="de">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#F2F7F4', color: '#14241C' }}>
        <main style={{ minHeight: '70dvh', padding: '3.5rem 1rem' }}>
          <div style={{ maxWidth: '42rem', margin: '0 auto', border: '1px solid #D5E0D9', borderRadius: '1.5rem', background: '#fff', padding: '1.5rem' }}>
            <h1 style={{ margin: 0, fontSize: '1.75rem', lineHeight: 1.2 }}>
              Das hat gerade nicht funktioniert.
            </h1>
            <p style={{ marginTop: '1rem', lineHeight: 1.6, maxWidth: '36rem' }}>
              Die Anwendung konnte nicht geladen werden. Das kann an einer instabilen Verbindung oder an
              einem kurzfristigen Serverproblem liegen.
            </p>
            {process.env.NODE_ENV !== 'production' ? (
              <pre style={{ marginTop: '1.25rem', maxHeight: '12rem', overflow: 'auto', borderRadius: '0.75rem', background: '#E8F0EB', padding: '1rem', fontSize: '0.75rem', whiteSpace: 'pre-wrap' }}>
                {String(error?.message ?? 'Unbekannter Fehler')}
              </pre>
            ) : null}
            <div style={{ marginTop: '2rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => {
                  // Root-Layout-SSR-Fehler bleiben nach React-reset() allein stehen:
                  // die fehlgeschlagene Root-RSC-Payload wird nicht neu angefordert.
                  // Ein voller Dokumentneustart macht Retry bedienbar und stellt die
                  // App wieder her, sobald die Ursache weg ist.
                  reset()
                  window.location.reload()
                }}
                style={{ minHeight: '2.75rem', borderRadius: '999px', border: 0, background: '#0F3D2E', color: '#fff', padding: '0 1.25rem', fontWeight: 600 }}
              >
                Erneut versuchen
              </button>
              {/* Global-Error ersetzt das Root-Layout; next/link braucht den App-Router-Kontext. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- harter Dokumentneustart ohne Root-Layout */}
              <a
                href="/reisen"
                style={{ minHeight: '2.75rem', display: 'inline-flex', alignItems: 'center', borderRadius: '999px', border: '1px solid #D5E0D9', background: '#fff', padding: '0 1.25rem', fontWeight: 600, textDecoration: 'none', color: 'inherit' }}
              >
                Meine Reisen
              </a>
            </div>
            <p style={{ marginTop: '1.5rem', fontSize: '0.875rem', wordBreak: 'break-word' }}>
              Fehler-ID: <span style={{ fontFamily: 'ui-monospace, monospace' }}>{id}</span>
            </p>
            <p style={{ marginTop: '0.75rem', fontSize: '0.875rem' }}>
              Du kannst uns unter{' '}
              <a href="mailto:info@jetnity.ch" style={{ fontWeight: 600, color: 'inherit' }}>
                info@jetnity.ch
              </a>{' '}
              schreiben und die angezeigte Fehler-ID angeben.
            </p>
          </div>
        </main>
      </body>
    </html>
  )
}
