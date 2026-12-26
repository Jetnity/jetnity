'use client'

// components/trips/GastReiseLesefehler.tsx
//
// Shared presentation for a guest read that is not yet known, failed, or
// belongs to a different stored draft. No create link and no raw bytes.

import * as React from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { Luggage, TriangleAlert } from 'lucide-react'

import ReisenMeldung, { MELDUNG_KNOPF } from '@/components/trips/ReisenMeldung'
import { Statuskarte, statusAktionHaupt, statusAktionNeben, statusFussLink } from '@/components/ui/statuskarte'
import { GAST_CREATE_ERHALTUNG_TEXTE } from '@/lib/trips/create-entry'
import { reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import type { Trip } from '@/types/trips'

type FehlerArt = 'speicher_unlesbar' | 'ungueltig' | 'abweichend' | 'belegt_ohne_kennung'

const FEHLER: Record<FehlerArt, { titel: string; text: string }> = {
  ungueltig: {
    titel: GAST_CREATE_ERHALTUNG_TEXTE.ungueltigHaupt,
    text: 'Die Angaben auf diesem Gerät sind unvollständig oder beschädigt. Jetnity hat nichts daran verändert.',
  },
  speicher_unlesbar: {
    titel: GAST_CREATE_ERHALTUNG_TEXTE.unlesbarHaupt,
    text: 'Dieser Browser gibt seinen Speicher nicht frei. Ob hier eine Reise liegt, ist deshalb unklar.',
  },
  // Der Loader hat die ältere Fassung gelesen, konnte sie aber nicht in der heutigen Form ablegen.
  belegt_ohne_kennung: {
    titel: 'Diese Reise lässt sich noch nicht öffnen',
    text: 'Sie stammt aus einer früheren Fassung, und dieser Browser speichert sie gerade nicht neu.',
  },
  abweichend: {
    titel: 'Bitte sieh noch einmal nach',
    text: 'Während des Lesens hat sich auf diesem Gerät etwas geändert, vielleicht in einem anderen Tab.',
  },
}

/**
 * Remember a keyboard recheck, then restore focus after the fresh observation.
 *
 * Loading unmounts the button. Focus returns to the settled recheck control,
 * or to the recovered primary control, only while it would otherwise sit on
 * the document body. A move the user made in between is left alone.
 */
export function useGastLeseFokus(beobachtet: boolean) {
  const merken = React.useRef(false)

  const vormerken = React.useCallback(() => {
    const aktiv = document.activeElement
    merken.current = aktiv instanceof HTMLElement && aktiv.getAttribute('data-gast-fokus') === 'erneut'
  }, [])

  React.useEffect(() => {
    if (!beobachtet || !merken.current) return
    merken.current = false
    const aktiv = document.activeElement
    if (aktiv instanceof HTMLElement && aktiv !== document.body && aktiv !== document.documentElement) return
    const ziel = document.querySelector<HTMLElement>('[data-gast-fokus="erneut"], [data-gast-fokus="weiter"]')
    if (!ziel) return
    const setzen = ziel.focus as (optionen?: { focusVisible?: boolean }) => void
    setzen.call(ziel, { focusVisible: true })
  }, [beobachtet])

  return vormerken
}

/** Solange nicht feststeht, was auf dem Gerät liegt: die Form der einen Karte, kein Leerzustand. */
export function GastReiseLeseWarte({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      data-gast-leseart="nicht_beobachtet"
      className={className ?? 'min-w-0 max-w-full'}
    >
      <span className="sr-only">{GAST_CREATE_ERHALTUNG_TEXTE.wartetHaupt}</span>
      <div data-gast-lese-platzhalter aria-hidden="true" className="h-72 rounded-card border border-border motion-safe:animate-pulse" />
    </div>
  )
}

export function GastReiseWarteschlange({ reisen }: { reisen: Trip[] }) {
  if (reisen.length === 0) return null
  return (
    <section aria-labelledby="gast-weitere-reisen" className="min-w-0 max-w-full">
      <h2 id="gast-weitere-reisen" className="text-title text-foreground">Weitere Reisen auf diesem Gerät</h2>
      <p className="mt-1 max-w-prose text-body text-muted-foreground">
        Ohne Konto kannst du eine Reise bearbeiten. Mit einem Konto kommen alle mit.
      </p>
      <ul className="mt-4 divide-y divide-border rounded-card border border-border bg-card">
        {reisen.map((reise) => (
          <li key={reise.id} className="flex min-w-0 items-baseline justify-between gap-4 px-5 py-4">
            <span className="min-w-0 text-body font-semibold text-foreground [overflow-wrap:anywhere]">{reiseTitelAnzeigen(reise)}</span>
            <span className="shrink-0 text-meta text-muted-foreground">
              {reise.days.length} {reise.days.length === 1 ? 'Tag' : 'Tage'}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/register" className={MELDUNG_KNOPF}>Konto erstellen</Link>
        <Link href="/login" className={MELDUNG_KNOPF}>Anmelden</Link>
      </div>
    </section>
  )
}

export function GastReiseLesefehler({
  art,
  onPruefen,
  warteschlange = [],
  alsSeite = false,
}: {
  art: FehlerArt
  onPruefen: () => void
  warteschlange?: Trip[]
  /** In der Reise selbst ist die Meldung die ganze Seite, in der Liste ein Hinweis unter dem Seitentitel. */
  alsSeite?: boolean
}) {
  const { titel, text } = FEHLER[art]

  if (alsSeite) {
    return (
      <div className="grid min-w-0 gap-10">
        <div role="alert">
          <Statuskarte
            data-gast-leseart={art}
            symbol={TriangleAlert}
            ton="fehler"
            titel={titel}
            aktionen={
              <>
                <button type="button" data-gast-fokus="erneut" onClick={onPruefen} className={statusAktionHaupt}>
                  {GAST_CREATE_ERHALTUNG_TEXTE.erneut}
                </button>
                <Link href="/reisen" className={statusAktionNeben}>Meine Reisen</Link>
              </>
            }
          >
            <p>{text}</p>
          </Statuskarte>
        </div>
        <GastReiseWarteschlange reisen={warteschlange} />
      </div>
    )
  }

  return (
    <div className="grid min-w-0 gap-10">
      <ReisenMeldung data-gast-leseart={art} titel={titel} text={text}>
        <button type="button" data-gast-fokus="erneut" onClick={onPruefen} className={MELDUNG_KNOPF}>
          {GAST_CREATE_ERHALTUNG_TEXTE.erneut}
        </button>
      </ReisenMeldung>
      <GastReiseWarteschlange reisen={warteschlange} />
    </div>
  )
}

export function GastReiseAndere({ id, titelText }: { id: string; titelText: string }) {
  return (
    <div role="status">
      <Statuskarte
        data-gast-leseart="andere_reise"
        symbol={Luggage}
        titel="Diese Reise liegt nicht auf diesem Gerät"
        aktionen={
          <Link href={`/reisen/${id}` as Route} data-gast-fokus="weiter" className={statusAktionHaupt}>
            {titelText ? `«${titelText}» öffnen` : 'Vorhandene Reise öffnen'}
          </Link>
        }
        fuss={
          <>
            <Link href="/reisen" className={statusFussLink}>Meine Reisen</Link>
            <Link href="/login" className={statusFussLink}>Anmelden</Link>
          </>
        }
      >
        <p>{titelText ? `Hier liegt «${titelText}».` : 'Hier liegt eine andere Reise.'} Ohne Konto ist eine Reise nur dort, wo sie entstanden ist.</p>
      </Statuskarte>
    </div>
  )
}
