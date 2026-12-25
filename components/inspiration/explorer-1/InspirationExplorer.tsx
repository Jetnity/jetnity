'use client'

import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import {
  ENTDECKEN_ZIELE, THEMEN, SUCHLAENGE, entdeckerHref, entdeckerParams, entdeckerTreffer,
  type EntdeckenZustand, type EntdeckenZiel,
} from '@/lib/inspiration/explorer-1/katalog'
import type { PublicInspiration } from '@/lib/inspiration/cms-public'
import type { UnsplashFoto } from '@/lib/travel-images/foto'
import Inspirationskarte from './Inspirationskarte'

const NEBENKNOPF =
  'inline-flex min-h-11 items-center justify-center rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted'

export default function InspirationExplorer({ initial, ziele = ENTDECKEN_ZIELE, status = 'static', fotos = {} }: {
  initial: EntdeckenZustand; ziele?: readonly EntdeckenZiel[]; status?: PublicInspiration['status']
  /** Unsplash-Fotos je Ziel-Kennung (`zielId`); ein Ziel ohne Foto zeigt still das neutrale Motiv. */
  fotos?: Readonly<Record<string, UnsplashFoto>>
}) {
  const [zustand, setZustand] = useState(initial)
  const schreibt = useRef(false)
  const suche = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const lesen = () => {
      const params = new URLSearchParams(window.location.search)
      setZustand(entdeckerParams({ q: params.getAll('q'), thema: params.getAll('thema') }))
      schreibt.current = false
    }
    // Gleiche Bereinigung wie beim Server; keine Navigation/Netzwerk-Anfrage.
    window.history.replaceState(null, '', entdeckerHref(initial))
    window.addEventListener('popstate', lesen)
    return () => window.removeEventListener('popstate', lesen)
  }, [initial])

  function aendern(neu: EntdeckenZustand, ersetzen = false) {
    setZustand(neu)
    const href = entdeckerHref(neu)
    if (href !== `${window.location.pathname}${window.location.search}`) {
      window.history[ersetzen ? 'replaceState' : 'pushState'](null, '', href)
    }
  }

  const treffer = entdeckerTreffer(zustand, ziele)
  const gefiltert = Boolean(zustand.q || zustand.thema !== 'alle')
  const reset = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    schreibt.current = false
    aendern({ q: '', thema: 'alle' })
    suche.current?.focus()
  }

  if (status === 'unavailable' || (status === 'published' && ziele.length === 0)) {
    return <div lang="de" role="status" className="rounded-card border border-border bg-card p-6 text-center sm:p-10">
      <h2 className="text-title text-foreground">{status === 'unavailable' ? 'Reiseideen derzeit nicht verfügbar.' : 'Derzeit sind keine Reiseideen veröffentlicht.'}</h2>
      <a href="/entdecken" className={`mt-5 ${NEBENKNOPF}`}>Erneut laden</a>
    </div>
  }

  return (
    <div lang="de">
      {status === 'fallback' && <p role="status" className="mb-6 text-body text-muted-foreground">
        Weitere Reiseideen sind vorübergehend nicht verfügbar. Entdecke inzwischen diese Auswahl.{' '}
        <a href="/entdecken" className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4">Erneut laden</a>
      </p>}
      <form action="/entdecken" method="get" role="search" aria-label="Reiseideen durchsuchen"
        className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:gap-6"
        onSubmit={(event) => {
          event.preventDefault()
          schreibt.current = false
          aendern(entdeckerParams(zustand), true)
        }}>
        <div className="relative min-w-0 lg:w-80 lg:shrink-0">
          <label htmlFor="entdecken-suche" className="sr-only">Reiseidee suchen</label>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input ref={suche} id="entdecken-suche" name="q" type="search" value={zustand.q} maxLength={SUCHLAENGE}
            autoComplete="off" placeholder="Ziel, Land oder Idee"
            className="min-h-12 w-full min-w-0 rounded-full border border-input bg-card py-3 pl-12 pr-5 text-base text-foreground placeholder:text-muted-foreground"
            onChange={(event) => {
              aendern({ ...zustand, q: event.target.value.slice(0, SUCHLAENGE) }, schreibt.current)
              schreibt.current = true
            }} onBlur={() => { schreibt.current = false }} />
        </div>
        <fieldset className="min-w-0">
          <legend className="sr-only">Thema</legend>
          <div className="flex flex-wrap gap-2">
            {THEMEN.map((thema) => (
              <label key={thema.id} className="relative cursor-pointer">
                <input type="radio" name="thema" value={thema.id} checked={zustand.thema === thema.id}
                  className="peer sr-only" onChange={() => { schreibt.current = false; aendern({ ...zustand, thema: thema.id }) }} />
                <span className="flex min-h-11 items-center rounded-full border border-input bg-card px-4 text-sm font-medium text-foreground hover:bg-muted peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-foreground">{thema.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {/* Mit JavaScript filtert die Eingabe sofort. */}
        <noscript><button type="submit" className={NEBENKNOPF}>Suchen</button></noscript>
      </form>

      <section aria-labelledby="entdecken-ergebnisse" className="mt-6">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
          <h2 id="entdecken-ergebnisse" className="text-subtitle text-foreground" aria-live="polite" aria-atomic="true">
            {gefiltert ? `${treffer.length} von ${ziele.length} Reiseideen` : ziele.length === 1 ? '1 Reiseidee' : `${ziele.length} Reiseideen`}
          </h2>
          {gefiltert && <a href="/entdecken" onClick={reset} className="inline-flex min-h-11 items-center text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4">Alle anzeigen</a>}
        </div>
        {treffer.length ? (
          <ul className="mt-3 grid gap-4 lg:grid-cols-2 lg:gap-6">
            {treffer.map((ziel, index) => <li key={ziel.placeId} className="min-w-0 lg:last:odd:col-span-2"><Inspirationskarte ziel={ziel} zuerst={index === 0} foto={fotos[ziel.zielId] ?? null} /></li>)}
          </ul>
        ) : (
          <div className="mt-3 rounded-card border border-dashed border-input px-6 py-12 text-center">
            <h3 className="text-title text-foreground">Noch keine passende Idee dabei</h3>
            <p className="mx-auto mt-2 max-w-md text-body text-muted-foreground">Versuche einen anderen Begriff oder plane dein Ziel direkt.</p>
            <a href="/planen" className={`mt-5 ${NEBENKNOPF}`}>Reise planen</a>
          </div>
        )}
      </section>
    </div>
  )
}
