'use client'

import { useState } from 'react'
import Link from 'next/link'

type RouteZielHandoffFehlerProps = {
  meldung: string
  wiederholen?: boolean
}

export default function RouteZielHandoffFehler({ meldung, wiederholen = false }: RouteZielHandoffFehlerProps) {
  const [laedt, setLaedt] = useState(false)
  return (
    <section role="alert" className="min-w-0 max-w-full rounded-card border border-border bg-card p-5 sm:p-6">
      <h2 className="text-subtitle text-foreground">Die Ziele wurden nicht übernommen</h2>
      <p className="mt-1 max-w-prose text-body text-muted-foreground">{meldung}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          href="/planen"
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Ziele selbst eintragen
        </Link>
        {wiederholen && (
          <button
            type="button"
            disabled={laedt}
            onClick={() => { setLaedt(true); window.location.reload() }}
            className="inline-flex min-h-11 items-center rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            {laedt ? 'Wird geprüft …' : 'Erneut versuchen'}
          </button>
        )}
      </div>
    </section>
  )
}
