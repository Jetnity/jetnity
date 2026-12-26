'use client'

import * as React from 'react'
import Link from 'next/link'
import { RefreshCw } from 'lucide-react'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { oeffentlicheFehlerId } from '@/lib/next/oeffentliche-fehler-id'

/**
 * Fehlergrenze für Routen unter /account.
 * Fängt Renderfehler im Konto-Teilbaum ab. Keine Aussage über Datenintegrität
 * und keine Behauptung, die Fehler-ID sei operatorseitig nachverfolgbar.
 */
export default function AccountError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  React.useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[AccountRouteError]', error)
    }
  }, [error])

  // Digest zuerst. Fallback ist useId(): render-rein, je Mount stabil,
  // ohne unreine Zeit- oder Zufallswerte und ohne gemeinsame Konstante.
  const id = oeffentlicheFehlerId(error?.digest, React.useId())

  return (
    <main className={`${SEITENBREITE} py-12 sm:py-20`}>
      <div className="mx-auto w-full max-w-2xl rounded-panel border border-border bg-card p-6 text-center sm:p-10">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-foreground">
          <RefreshCw className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-display text-foreground [overflow-wrap:anywhere]">Dieser Bereich lädt gerade nicht</h1>
        <p className="mx-auto mt-3 max-w-md text-body text-muted-foreground">Oft hilft ein zweiter Versuch. Du kannst den Kontobereich auch verlassen und zu deinen Reisen gehen.</p>

        {process.env.NODE_ENV !== 'production' && (
          <pre className="mt-5 max-h-48 overflow-auto rounded-control bg-muted p-4 text-left text-xs leading-5 text-foreground">
            {String(error?.message ?? 'Unbekannter Fehler')}
          </pre>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center sm:[&>*]:min-w-48">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Erneut versuchen
          </button>
          <Link
            href="/reisen"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Meine Reisen
          </Link>
        </div>

        <p className="mx-auto mt-8 max-w-md break-words text-meta text-muted-foreground">
          Hilft das nicht? Du kannst uns unter{' '}
          <a href="mailto:info@jetnity.ch" className="font-semibold text-foreground underline decoration-border decoration-2 underline-offset-2">
            info@jetnity.ch
          </a>{' '}
          schreiben und die angezeigte Fehler-ID angeben. Fehler-ID: <span className="font-mono">{id}</span>
        </p>
      </div>
    </main>
  )
}
