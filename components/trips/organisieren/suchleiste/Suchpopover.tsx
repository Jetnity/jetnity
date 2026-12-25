'use client'

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { ChevronDown, Minus, Plus } from 'lucide-react'
import { Wahlchip } from '@/components/ui/wahlchip'
import { useSuchbereichAktiv } from '../SuchbereichKontext'

/**
 * Ein Feld der Suchleiste, hinter dem alle Personen- und Zusatzangaben zusammen liegen.
 * Nicht modal: Escape, ein Klick daneben, der nächste Tab-Schritt nach dem letzten Element
 * und «Übernehmen» schliessen es; die Werte gelten sofort.
 */
export default function Suchpopover({ label, wert, titel = label, name, offen, setOffen, beschrieben, ungueltig = false, className, children }: {
  label: string
  wert: string
  titel?: string
  name?: string
  offen: boolean
  setOffen: (offen: boolean) => void
  beschrieben?: string
  ungueltig?: boolean
  className?: string
  children: ReactNode
}) {
  const id = useId()
  const huelle = useRef<HTMLDivElement>(null)
  const ausloeser = useRef<HTMLButtonElement>(null)
  const flaeche = useRef<HTMLDivElement>(null)
  const fokusNachOeffnen = useRef(false)
  const aktiv = useSuchbereichAktiv()

  useEffect(() => {
    if (offen && !aktiv) setOffen(false)
  }, [offen, aktiv, setOffen])

  useEffect(() => {
    if (!offen) return
    if (fokusNachOeffnen.current) flaeche.current?.focus({ preventScroll: true })
    fokusNachOeffnen.current = false
    flaeche.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    const daneben = (event: PointerEvent) => {
      if (event.target instanceof Node && !huelle.current?.contains(event.target)) setOffen(false)
    }
    document.addEventListener('pointerdown', daneben)
    return () => document.removeEventListener('pointerdown', daneben)
  }, [offen, setOffen])

  const schliessen = () => {
    setOffen(false)
    ausloeser.current?.focus({ preventScroll: true })
  }

  return (
    <div ref={huelle} className={'sl-popover' + (className ? ` ${className}` : '')}
      onKeyDown={event => {
        if (event.key !== 'Escape' || !offen) return
        event.preventDefault()
        event.stopPropagation()
        schliessen()
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOffen(false)
      }}>
      <button ref={ausloeser} type="button" name={name} className="org-field sl-ausloeser" aria-haspopup="dialog"
        aria-expanded={offen} aria-controls={offen ? id : undefined} aria-describedby={beschrieben}
        data-invalid={ungueltig || undefined}
        onClick={() => {
          fokusNachOeffnen.current = !offen
          setOffen(!offen)
        }}>
        <span>{label}</span>
        <strong>{wert}<ChevronDown size={16} aria-hidden="true" /></strong>
      </button>
      {offen ? (
        <div ref={flaeche} id={id} className="sl-flaeche" role="dialog" aria-label={titel} tabIndex={-1}>
          {children}
          <button type="button" className="sl-fertig" onClick={schliessen}>Übernehmen</button>
        </div>
      ) : null}
    </div>
  )
}

/**
 * `null` heisst «noch nicht festgelegt» und erscheint als Strich, nie als angenommene Zahl.
 * Ist 0 erlaubt, setzt Minus aus diesem Zustand die ausdrückliche 0; Plus beginnt bei mindestens 1.
 */
export function Zaehler({ label, hinweis, wert, min, max, setzen }: {
  label: string
  hinweis?: string
  wert: number | null
  min: number
  max: number
  setzen: (wert: number) => void
}) {
  const aktuell = useRef(wert)
  useLayoutEffect(() => { aktuell.current = wert }, [wert])
  const nullWaehlbar = wert === null && min === 0
  const weniger = nullWaehlbar || (wert !== null && wert > min)
  const mehr = wert === null || wert < max
  // Zwei rasche Klicks dürfen nicht denselben alten Stand lesen. Sonst zählt der zweite Klick nicht.
  const schritt = (richtung: 1 | -1) => {
    const jetzt = aktuell.current
    if (richtung < 0) {
      if (!(jetzt === null && min === 0) && !(jetzt !== null && jetzt > min)) return
      const next = jetzt === null ? 0 : jetzt - 1
      aktuell.current = next
      setzen(next)
      return
    }
    if (!(jetzt === null || jetzt < max)) return
    const next = jetzt === null ? Math.max(1, min) : jetzt + 1
    aktuell.current = next
    setzen(next)
  }
  return (
    <div className="sl-zaehler" role="group" aria-label={label}>
      <div>
        <b>{label}</b>
        {nullWaehlbar ? <small>Noch offen. Minus setzt 0.</small> : hinweis ? <small>{hinweis}</small> : null}
      </div>
      {/* aria-disabled statt disabled: An der Grenze behält die Taste den Tastaturfokus. */}
      <div className="sl-zaehler-tasten">
        <button type="button" aria-label={nullWaehlbar ? `${label} auf 0 setzen` : `${label} verringern`} aria-disabled={!weniger}
          onClick={() => schritt(-1)}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <output aria-live="polite" aria-label={label}>{wert ?? '–'}</output>
        <button type="button" aria-label={`${label} hinzufügen`} aria-disabled={!mehr}
          onClick={() => schritt(1)}>
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function Auswahlreihe<T extends string>({ label, wert, optionen, setzen }: {
  label: string
  wert: T
  optionen: readonly { wert: T; text: string }[]
  setzen: (wert: T) => void
}) {
  return (
    <div className="sl-reihe" role="group" aria-label={label}>
      <b aria-hidden="true">{label}</b>
      <div>
        {optionen.map(option => (
          <Wahlchip key={option.wert} gewaehlt={wert === option.wert} onClick={() => setzen(option.wert)}>{option.text}</Wahlchip>
        ))}
      </div>
    </div>
  )
}

/** Verbindungen kennen nur eine Kopfzahl, keine Altersgruppen. */
export function ReisendePopover({ wert, setzen, offen, setOffen }: {
  wert: number
  setzen: (wert: number) => void
  offen: boolean
  setOffen: (offen: boolean) => void
}) {
  return (
    <Suchpopover label="Reisende" wert={personenText(wert)} offen={offen} setOffen={setOffen}>
      <Zaehler label="Reisende" hinweis="Bis zu 9 Personen" wert={wert} min={1} max={9} setzen={setzen} />
    </Suchpopover>
  )
}

export function personenText(anzahl: number) {
  return `${anzahl} ${anzahl === 1 ? 'Person' : 'Personen'}`
}
