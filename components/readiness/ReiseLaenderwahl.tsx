'use client'

import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Plus, X } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { DestinationChipBar } from '@/components/trips/TripControls'
import { landName } from '@/lib/country/darstellung'
import { landFeldOptionen } from '@/lib/country/land-feld'
import { EINREISE_PRUEFER_MAX_PAESSE, type EinreisePrueferVorbelegung } from '@/lib/readiness/einreise-pruefer-vorbelegung'

/** Der Fokus bleibt beim Tippen im Suchfeld. */
function LandHinzufuegen({ label, suche, belegt, waehlen, trigger }: {
  trigger: RefObject<HTMLButtonElement | null>
  label: string
  suche: string
  belegt: readonly string[]
  waehlen: (code: string) => void
}) {
  const id = useId()
  const [offen, setOffen] = useState(false)
  const [text, setText] = useState('')
  const [index, setIndex] = useState(0)
  const eingabe = useRef<HTMLInputElement>(null)
  const liste = useRef<HTMLDivElement>(null)
  const optionen = offen ? landFeldOptionen({ suche: text }).katalog.filter(land => !belegt.includes(land.code)) : []

  function auswahl(code: string) {
    // Wie bei Escape vor dem Abbau zurückgeben. Sonst schliesst die verspätete
    // Radix-Fokusrückgabe das inzwischen per Enter erneut geöffnete Suchfeld.
    trigger.current?.focus({ preventScroll: true })
    setOffen(false)
    waehlen(code)
  }
  return (
    <DropdownMenu.Root modal={false} open={offen} onOpenChange={next => { setOffen(next); setText(''); setIndex(0) }}>
      <DropdownMenu.Trigger ref={trigger} type="button" aria-haspopup="dialog"
        className="inline-flex min-h-11 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-sm font-semibold text-foreground hover:bg-muted focus-visible:-outline-offset-2">
        <Plus size={16} aria-hidden="true" /> {label}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          onEscapeKeyDown={event => {
            // Vor dem Abbau fokussieren. Radix erkennt den Fokus ausserhalb des nichtmodalen
            // Menüs und zieht ihn beim späteren Schliessen nicht erneut zum Auslöser.
            if (!event.defaultPrevented) trigger.current?.focus({ preventScroll: true })
          }}
          onFocus={event => {
            if (event.target === event.currentTarget) eingabe.current?.focus({ preventScroll: true })
          }} role="dialog" aria-label={label} align="start" sideOffset={6} collisionPadding={12}
          className="z-[100] flex max-h-[var(--radix-dropdown-menu-content-available-height)] w-80 max-w-[calc(100vw-24px)] flex-col rounded-2xl border border-border bg-card p-2 text-foreground shadow-raised">
          <input ref={eingabe} role="combobox" aria-label={suche} aria-expanded="true" aria-controls={id} aria-autocomplete="list"
            aria-activedescendant={optionen[index] ? id + '-' + index : undefined}
            placeholder="Land suchen" autoComplete="off" value={text}
            className="min-h-11 w-full shrink-0 rounded-xl border border-input bg-card px-3 text-base"
            onChange={event => { setText(event.target.value); setIndex(0); liste.current?.scrollTo(0, 0) }}
            onKeyDown={event => {
              if (event.key === 'Escape') return
              event.stopPropagation()
              if (event.key === 'Tab') { setOffen(false); return }
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Enter') {
                event.preventDefault()
                if (optionen[index]) auswahl(optionen[index].code)
              }
              if (!optionen.length || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
              event.preventDefault()
              const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + optionen.length) % optionen.length
              setIndex(next)
              liste.current?.children[next]?.scrollIntoView({ block: 'nearest' })
            }} />
          <div role="listbox" aria-label={suche} id={id} ref={liste} className="mt-1 max-h-56 overflow-y-auto overscroll-contain">
            {optionen.map((land, i) => (
              <button type="button" key={land.code} id={id + '-' + i} role="option" aria-selected={i === index} tabIndex={-1}
                className="block min-h-11 w-full rounded-lg px-3 text-left text-sm hover:bg-muted aria-selected:bg-muted"
                onMouseDown={event => event.preventDefault()} onClick={() => auswahl(land.code)}>{land.label}</button>
            ))}
          </div>
          {!optionen.length && <p className="p-3 text-meta text-muted-foreground" role="status">Kein weiteres Land gefunden.</p>}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export default function ReiseLaenderwahl({ vorbelegung, ziel, paesse, zielSetzen, paesseSetzen, onAngabenErgaenzen }: {
  vorbelegung: EinreisePrueferVorbelegung | null
  ziel: string
  paesse: string[]
  zielSetzen: (code: string) => void
  paesseSetzen: (codes: string[]) => void
  onAngabenErgaenzen?: () => void
}) {
  const [weitere, setWeitere] = useState<string[]>([])
  const zielTrigger = useRef<HTMLButtonElement>(null)
  const passTrigger = useRef<HTMLButtonElement>(null)
  const letztesEntfernen = useRef<HTMLButtonElement>(null)
  const rueckgabe = useRef<'ziel' | 'pass' | null>(null)
  useLayoutEffect(() => {
    if (rueckgabe.current === 'ziel') zielTrigger.current?.focus()
    if (rueckgabe.current === 'pass') (passTrigger.current ?? letztesEntfernen.current)?.focus()
    rueckgabe.current = null
  }, [ziel, paesse])
  const reiseziele = vorbelegung?.ziele ?? []
  const ziele = [...reiseziele, ...weitere]
  const personen = vorbelegung?.personen ?? []
  const fehlend = personen.filter(person => !person.paesse.length)
  const ausgelassen = vorbelegung?.nichtUebernommen.filter(code => !paesse.includes(code)) ?? []
  const name = (code: string) => landName(code, 'de')
  return <>
    <div className="wde-ziel grid gap-2" data-einreise-reiseziele>
      <h3 className="text-subtitle">Zielland</h3>
      <DestinationChipBar label="Länder dieser Reise" value={ziel} onChange={zielSetzen}
        options={ziele.map(code => ({ id: code, label: name(code) }))}>
        <LandHinzufuegen trigger={zielTrigger} label="Anderes Land" suche="Zielland suchen" belegt={ziele}
          waehlen={code => { setWeitere([...weitere, code]); zielSetzen(code) }} />
      </DestinationChipBar>
      {weitere.includes(ziel) && (
        <button type="button" className="inline-flex min-h-11 w-fit items-center gap-1 text-meta text-muted-foreground"
          onClick={() => {
            rueckgabe.current = 'ziel'
            const rest = weitere.filter(code => code !== ziel)
            setWeitere(rest)
            zielSetzen(reiseziele[0] ?? rest[0] ?? '')
          }}><X size={16} aria-hidden="true" /> {name(ziel)} entfernen</button>
      )}
    </div>
    <fieldset className="wde-paesse grid gap-2">
      <legend className="wde-legende">Pässe der Reisenden</legend>
      <ul className="divide-y divide-black/[0.06]">
        {paesse.map(pass => {
          const namen = personen.filter(person => person.paesse.some(code => code === pass)).map(person => person.label)
          return (
            <li key={pass} className="flex min-w-0 items-center justify-between gap-3 text-sm" data-pass={pass}>
              <span><strong className="font-semibold">{name(pass)}</strong>
                <span className="text-muted-foreground"> · {namen.length ? namen.join(', ') : 'Nur für diese Prüfung · keiner Person zugeordnet'}</span>
              </span>
              <button type="button" ref={pass === paesse.at(-1) ? letztesEntfernen : undefined} aria-label={`Pass ${name(pass)} entfernen`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-muted"
                onClick={() => {
                  rueckgabe.current = 'pass'
                  paesseSetzen(paesse.filter(code => code !== pass))
                }}><X size={16} aria-hidden="true" /></button>
            </li>
          )
        })}
      </ul>
      {paesse.length < EINREISE_PRUEFER_MAX_PAESSE && (
        <LandHinzufuegen trigger={passTrigger} label={paesse.length ? 'Weiteren Pass hinzufügen' : 'Pass hinzufügen'} suche="Passland suchen"
          belegt={paesse} waehlen={code => {
            if (paesse.length + 1 === EINREISE_PRUEFER_MAX_PAESSE) rueckgabe.current = 'pass'
            paesseSetzen([...paesse, code])
          }} />
      )}
      {ausgelassen.length > 0 && <p className="text-meta text-muted-foreground">
        Höchstens {EINREISE_PRUEFER_MAX_PAESSE} Pässe pro Prüfung. Nicht übernommen wurden {ausgelassen.map(name).join(', ')}.
      </p>}
      {fehlend.length > 0 && <div className="text-meta text-muted-foreground">
        <p>{fehlend.map(person => person.label).join(', ')} · Staatsangehörigkeit noch nicht angegeben</p>
        {onAngabenErgaenzen
          ? <button type="button" onClick={onAngabenErgaenzen} className="min-h-11 font-semibold underline">Staatsangehörigkeit ergänzen</button>
          : <p>Ergänze fehlende Staatsangehörigkeiten unter «Reisende &amp; Dokumente».</p>}
      </div>}
    </fieldset>
  </>
}
