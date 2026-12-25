'use client'

// components/trips/PlanenEinstiegNavigation.tsx
//
// Die zwei Wege auf /planen: «Selbst planen» und «Jetnity Pro». Sichtbar ist immer
// genau einer; der andere bleibt eingehängt (`hidden`), damit Eingaben beim Wechsel
// erhalten bleiben. Nur Navigation: kein Absenden, keine Persistenz, kein Modell- oder
// Provideraufruf. Eine Aktivierung darf nur umschalten, fokussieren und
// scrollen. Reduced Motion kommt aus `scrollVerhalten`. Beim Wechsel von
// «Jetnity Pro» zu «Selbst planen» reicht sie den Text im Speicher
// der Seite weiter (`usePlanenMitnahme`); ob er übernommen wird, entscheidet
// das Formular.

import * as React from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { Check } from 'lucide-react'

import { scrollVerhalten } from '@/lib/formular/sicht'
import { cn } from '@/lib/utils'

export const PLANEN_IDEE_ZIEL_ID = 'reise-beschreiben'
export const PLANEN_MANUELL_ZIEL_ID = 'manuell-planen'

export type PlanenWeg = 'idee' | 'manuell'

export type PlanenManuellZielElement = {
  focus: (options?: FocusOptions) => void
  scrollIntoView: (init?: ScrollIntoViewOptions) => void
}

export type PlanenManuellHistory = {
  replaceState: (data: unknown, unused: string, url?: string | URL | null) => void
  location: { hash: string }
}

/**
 * Fokussiert ein Einstiegsziel und holt es unter den klebenden Kopf.
 * Scrollt nur auf ausdrückliche Aktivierung, nicht bei Formular-Rerenders.
 * `replaceState` legt keinen zusätzlichen History-Eintrag an.
 */
function aktuelleHistory(): PlanenManuellHistory | null {
  if (typeof window === 'undefined') return null
  return {
    replaceState: (data, unused, url) => window.history.replaceState(data, unused, url),
    location: window.location,
  }
}

function zielAnsteuern(
  id: string,
  ziel: PlanenManuellZielElement | null | undefined,
  historyApi: PlanenManuellHistory | null | undefined,
): boolean {
  if (!ziel) return false
  ziel.focus({ preventScroll: true })
  ziel.scrollIntoView({
    block: 'start',
    inline: 'nearest',
    behavior: scrollVerhalten(),
  })
  const hash = `#${id}`
  if (historyApi && historyApi.location.hash !== hash) {
    historyApi.replaceState(null, '', hash)
  }
  return true
}

export function planenIdeeZielAnsteuern(
  ziel: PlanenManuellZielElement | null | undefined,
  historyApi: PlanenManuellHistory | null | undefined = aktuelleHistory(),
): boolean {
  return zielAnsteuern(PLANEN_IDEE_ZIEL_ID, ziel, historyApi)
}

export function planenManuellZielAnsteuern(
  ziel: PlanenManuellZielElement | null | undefined,
  historyApi: PlanenManuellHistory | null | undefined = aktuelleHistory(),
): boolean {
  return zielAnsteuern(PLANEN_MANUELL_ZIEL_ID, ziel, historyApi)
}

function wegAusHash(hash: string): PlanenWeg | null {
  if (hash === `#${PLANEN_MANUELL_ZIEL_ID}`) return 'manuell'
  if (hash === `#${PLANEN_IDEE_ZIEL_ID}`) return 'idee'
  return null
}

type Ansteuerung = 'fokus' | 'scrollen'

export type PlanenMitnahme = { text: string; nr: number }

type WegKontext = {
  weg: PlanenWeg
  waehlen: (weg: PlanenWeg, ansteuerung: Ansteuerung) => void
  ideeMelden: (text: string) => void
  mitnahme: PlanenMitnahme | null
}

const PlanenWegKontext = React.createContext<WegKontext | null>(null)

function useWeg(): WegKontext {
  const kontext = React.useContext(PlanenWegKontext)
  if (!kontext) throw new Error('PlanenWegWahl fehlt')
  return kontext
}

/** Meldet den aktuellen Text aus «Jetnity Pro». Ausserhalb von /planen wirkungslos. */
export function usePlanenIdeeMelden(text: string) {
  const melden = React.useContext(PlanenWegKontext)?.ideeMelden
  React.useEffect(() => {
    melden?.(text)
  }, [melden, text])
}

/** Der beim letzten Wechsel zu «Selbst planen» mitgenommene Text; `nr` zählt die Wechsel. */
export function usePlanenMitnahme(): PlanenMitnahme | null {
  return React.useContext(PlanenWegKontext)?.mitnahme ?? null
}

/**
 * Hält den sichtbaren Weg. `start` kommt vom Server; ein Anker in der Adresse
 * (`#manuell-planen`, `#reise-beschreiben`) hat Vorrang und wird angesteuert.
 */
export function PlanenWegWahl({ start, children }: { start: PlanenWeg; children: ReactNode }) {
  const [weg, setWeg] = React.useState<PlanenWeg>(start)
  // Gilt nur für den Weg, für den es gesetzt wurde: Der erste Effektlauf sieht
  // noch den alten Weg und darf die Ansteuerung nicht verbrauchen.
  const ansteuern = React.useRef<{ weg: PlanenWeg; art: Ansteuerung } | null>(null)
  const ideeText = React.useRef('')
  const aktuellerWeg = React.useRef<PlanenWeg>(start)
  const [mitnahme, setMitnahme] = React.useState<PlanenMitnahme | null>(null)
  const ideeMelden = React.useCallback((text: string) => {
    ideeText.current = text
  }, [])

  const waehlen = React.useCallback((naechster: PlanenWeg, art: Ansteuerung) => {
    ansteuern.current = { weg: naechster, art }
    const text = ideeText.current.trim()
    if (aktuellerWeg.current === 'idee' && naechster === 'manuell' && text) {
      setMitnahme((bisher) => ({ text, nr: (bisher?.nr ?? 0) + 1 }))
    }
    aktuellerWeg.current = naechster
    setWeg(naechster)
  }, [])

  React.useEffect(() => {
    const ausAdresse = () => {
      const ziel = wegAusHash(window.location.hash)
      if (ziel) waehlen(ziel, 'scrollen')
    }
    ausAdresse()
    window.addEventListener('hashchange', ausAdresse)
    return () => window.removeEventListener('hashchange', ausAdresse)
  }, [waehlen])

  React.useEffect(() => {
    const offen = ansteuern.current
    if (!offen || offen.weg !== weg) return
    ansteuern.current = null
    const { art } = offen
    const id = weg === 'manuell' ? PLANEN_MANUELL_ZIEL_ID : PLANEN_IDEE_ZIEL_ID
    const ziel = document.getElementById(id)
    if (!ziel) return
    if (art === 'scrollen') {
      if (weg === 'manuell') planenManuellZielAnsteuern(ziel)
      else planenIdeeZielAnsteuern(ziel)
      return
    }
    // Der Umschalter steht direkt über dem Weg; Scrollen würde ihn wegschieben.
    ziel.focus({ preventScroll: true })
    if (window.location.hash !== `#${id}`) window.history.replaceState(null, '', `#${id}`)
  }, [weg])

  const wert = React.useMemo(() => ({ weg, waehlen, ideeMelden, mitnahme }), [weg, waehlen, ideeMelden, mitnahme])
  return <PlanenWegKontext.Provider value={wert}>{children}</PlanenWegKontext.Provider>
}

function Weg({
  ziel,
  id,
  titel,
  children,
}: {
  ziel: PlanenWeg
  id: string
  titel: string
  children: ReactNode
}) {
  const { weg, waehlen } = useWeg()
  const gewaehlt = weg === ziel
  return (
    <li className="min-w-0">
      <a
        href={`#${id}`}
        aria-current={gewaehlt ? 'true' : undefined}
        onClick={(ereignis: MouseEvent<HTMLAnchorElement>) => {
          ereignis.preventDefault()
          waehlen(ziel, 'fokus')
        }}
        className="flex h-full min-h-11 min-w-0 items-start justify-between gap-4 rounded-card border-2 border-border bg-card p-4 hover:border-input aria-[current=true]:border-foreground sm:p-5"
      >
        <span className="min-w-0">
          <strong className="block text-subtitle text-foreground">{titel}</strong>
          <span className="mt-0.5 block text-body leading-6 text-muted-foreground">{children}</span>
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
            gewaehlt ? 'bg-foreground text-background' : 'border border-input',
          )}
        >
          {gewaehlt ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
        </span>
      </a>
    </li>
  )
}

/** Die beiden Wege nebeneinander. Links mit Anker, damit jeder Weg adressierbar bleibt. */
export function PlanenManuellZeiger({ angemeldet, proVerfuegbar }: { angemeldet: boolean; proVerfuegbar: boolean }) {
  return (
    <nav aria-label="Wege zur neuen Reise" className="min-w-0 max-w-full">
      <ul className="grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4">
        <Weg ziel="manuell" id={PLANEN_MANUELL_ZIEL_ID} titel="Selbst planen">
          {angemeldet ? 'Kostenlos.' : 'Kostenlos und ohne Konto.'} Du trägst Ziele, Daten und Reisende ein.
        </Weg>
        <Weg ziel="idee" id={PLANEN_IDEE_ZIEL_ID} titel="Jetnity Pro">
          {proVerfuegbar
            ? 'Beschreibe deine Reise in eigenen Worten. Jetnity macht dir einen Vorschlag.'
            : 'Gerade nicht möglich. Aus einer Beschreibung wird ein Vorschlag für deine Reise.'}
        </Weg>
      </ul>
    </nav>
  )
}

const zielRahmenClass =
  'planen-weg scroll-mt-[calc(var(--jet-header-h)+env(safe-area-inset-top)+1rem)] min-w-0 max-w-full rounded-card'

/** Der Weg «Jetnity Pro». Ist er nicht verfügbar, sagt er das und führt zu «Selbst planen». */
export function PlanenIdeeZiel({ verfuegbar, children }: { verfuegbar: boolean; children: ReactNode }) {
  const { weg, waehlen } = useWeg()
  return (
    <section
      id={PLANEN_IDEE_ZIEL_ID}
      tabIndex={-1}
      aria-label="Jetnity Pro"
      hidden={weg !== 'idee'}
      className={zielRahmenClass}
    >
      {verfuegbar ? children : (
        <div data-pro-nicht-verfuegbar="" className="rounded-card border border-border bg-card p-5 sm:p-6">
          <h2 className="text-subtitle text-foreground">Jetnity Pro ist gerade nicht möglich</h2>
          <p className="mt-1 text-body text-muted-foreground">Du kannst deine Reise wie gewohnt selbst planen.</p>
          <button
            type="button"
            onClick={() => waehlen('manuell', 'fokus')}
            className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Selbst planen
          </button>
        </div>
      )}
    </section>
  )
}

export function PlanenManuellZiel({ children }: { children: ReactNode }) {
  const { weg } = useWeg()
  return (
    <section
      id={PLANEN_MANUELL_ZIEL_ID}
      tabIndex={-1}
      aria-label="Selbst planen"
      hidden={weg !== 'manuell'}
      className={zielRahmenClass}
    >
      {children}
    </section>
  )
}
