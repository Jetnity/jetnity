'use client'

// Gemeinsame Ortssuche für Startseite und /planen.
// Speichert niemals den freien Text als kanonischen Ort.

import * as React from 'react'
import { Loader2 } from 'lucide-react'

import Suchliste from '@/components/suche/Suchliste'
import { ariaBeschrieben } from '@/lib/formular/feldfehler'
import type { OrtAuswahl } from '@/lib/places/auswahl'
import type { OrtOption, OrtRolle } from '@/lib/places/domain'
import { ORT_MELDUNG } from '@/lib/places/pruefen'
import { sucheAnfrageDarfSchreiben, sucheAnfrageStarten } from '@/lib/suche/anfrage'
import { sucheLage, sucheListeSichtbar } from '@/lib/suche/lage'
import {
  sucheAktiveOption,
  sucheListeIndex,
  sucheListeSchliesst,
  sucheListeWaehlt,
} from '@/lib/suche/tastatur'
import { cn } from '@/lib/utils'

const DEBOUNCE_MS = 280

type OrtSucheProps = {
  rolle: OrtRolle
  variante: 'hero' | 'field'
  value: OrtAuswahl | null
  onChange: (wert: OrtAuswahl | null, text: string) => void
  /**
   * Externer Samen. Weglassen bedeutet: kein Parent-Reset.
   * `""` ist ein bewusstes Leeren. Nicht mit Tipptext verwechseln.
   */
  initialText?: string
  placeholder?: string
  inputId?: string
  inputClassName?: string
  disabled?: boolean
  ungueltig?: boolean
  describedBy?: string
  inputRef?: React.Ref<HTMLInputElement>
}

function sichtbarerOptionsname(option: OrtOption): string {
  return option.anzeige?.trim() || option.label
}

function sichtbareAuswahl(value: OrtAuswahl | null): string | undefined {
  if (!value) return undefined
  return value.anzeige?.trim() || value.name
}

function typText(typ: OrtOption['typ']): string {
  if (typ === 'country') return 'Land'
  if (typ === 'region') return 'Region'
  if (typ === 'island') return 'Insel'
  if (typ === 'airport') return 'Flughafen'
  return 'Stadt'
}

/**
 * Trennt Parent-Samen von Auswahl-Invalidierung.
 * Ein fehlender Samen nach bestätigter Auswahl ist kein Reset.
 */
export function ortSucheAnzeigetextAbstimmen(eingabe: {
  valueName?: string
  initialText: string | undefined
  letzterSamen: string | undefined
}): { uebernehmen: string | null; samen: string | undefined } {
  if (eingabe.valueName) {
    return { uebernehmen: eingabe.valueName, samen: eingabe.initialText }
  }
  if (eingabe.initialText === undefined) {
    return { uebernehmen: null, samen: undefined }
  }
  if (eingabe.initialText !== eingabe.letzterSamen) {
    return { uebernehmen: eingabe.initialText, samen: eingabe.initialText }
  }
  return { uebernehmen: null, samen: eingabe.letzterSamen }
}

export default function OrtSuche({
  rolle,
  variante,
  value,
  onChange,
  initialText,
  placeholder,
  inputId,
  inputClassName,
  disabled = false,
  ungueltig = false,
  describedBy,
  inputRef,
}: OrtSucheProps) {
  const [text, setText] = React.useState(sichtbareAuswahl(value) ?? initialText ?? '')
  const [treffer, setTreffer] = React.useState<OrtOption[]>([])
  const [trefferSchluessel, setTrefferSchluessel] = React.useState('')
  const suchSchluessel = `${rolle}\0${text.trim()}`
  const aktuelleTreffer = trefferSchluessel === suchSchluessel ? treffer : []
  const [offen, setOffen] = React.useState(false)
  const [laedt, setLaedt] = React.useState(false)
  const [fehlerArt, setFehlerArt] = React.useState<'error' | 'unavailable' | null>(null)
  const [aktiv, setAktiv] = React.useState(-1)
  const wurzel = React.useRef<HTMLDivElement>(null)
  const anfrage = React.useRef({ aktuell: 0 })
  const listeId = React.useId()
  const auswahlKontextId = React.useId()
  const letzterSamen = React.useRef(initialText)
  const zeigerWahl = React.useRef(false)
  const wertSchluessel = value ? `${value.id}\0${value.name}\0${value.anzeige ?? ''}` : ''
  const [gesehenerSamen, setGesehenerSamen] = React.useState(initialText)
  const [gesehenerWert, setGesehenerWert] = React.useState(wertSchluessel)
  if (initialText !== gesehenerSamen || wertSchluessel !== gesehenerWert) {
    const uebernahme = ortSucheAnzeigetextAbstimmen({
      valueName: sichtbareAuswahl(value),
      initialText,
      letzterSamen: gesehenerSamen,
    })
    const wertWechsel = wertSchluessel !== gesehenerWert
    setGesehenerSamen(initialText)
    setGesehenerWert(wertSchluessel)
    // Gleicher sichtbarer Text ist bei einem neuen oder entfernten kanonischen
    // Wert trotzdem eine neue Navigation. Ein unveränderter Samen nicht.
    if (
      aktiv !== -1 &&
      (wertWechsel || (uebernahme.uebernehmen !== null && uebernahme.uebernehmen !== text))
    ) {
      setAktiv(-1)
    }
  }

  React.useEffect(() => {
    const abgleich = ortSucheAnzeigetextAbstimmen({
      valueName: sichtbareAuswahl(value),
      initialText,
      letzterSamen: letzterSamen.current,
    })
    letzterSamen.current = abgleich.samen
    if (abgleich.uebernehmen !== null) {
      setText(abgleich.uebernehmen)
    }
  }, [value?.id, value?.name, value?.anzeige, initialText])

  React.useEffect(() => {
    const suche = text.trim()
    if (value && suche === (sichtbareAuswahl(value) ?? '')) {
      setTreffer([])
      setLaedt(false)
      setFehlerArt(null)
      return
    }
    if (disabled || suche.length < 2) {
      setTreffer([])
      setLaedt(false)
      setFehlerArt(null)
      return
    }

    const id = sucheAnfrageStarten(anfrage.current)
    const steuer = new AbortController()
    setLaedt(true)
    setFehlerArt(null)
    const timer = window.setTimeout(async () => {
      const darf = () => sucheAnfrageDarfSchreiben(anfrage.current, id, steuer.signal)
      try {
        const res = await fetch(
          `/api/search/places?q=${encodeURIComponent(suche)}&rolle=${rolle}`,
          { signal: steuer.signal },
        )
        if (!darf()) return
        if (res.status === 503) {
          setFehlerArt('unavailable')
          setTreffer([])
          return
        }
        if (!res.ok) {
          setFehlerArt('error')
          setTreffer([])
          return
        }
        const json = (await res.json()) as OrtOption[]
        if (!darf()) return
        if (!Array.isArray(json)) {
          setFehlerArt('error')
          setTreffer([])
          return
        }
        setTrefferSchluessel(`${rolle}\0${suche}`)
        setTreffer(json)
      } catch (err) {
        if (!darf()) return
        if ((err as { name?: string }).name === 'AbortError') return
        setFehlerArt('error')
        setTreffer([])
      } finally {
        if (darf()) setLaedt(false)
      }
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      steuer.abort()
    }
  }, [text, rolle, value, disabled])

  React.useEffect(() => {
    const schliessen = (ereignis: MouseEvent) => {
      if (!wurzel.current?.contains(ereignis.target as Node)) {
        setOffen(false)
        setAktiv(-1)
      }
    }
    document.addEventListener('mousedown', schliessen)
    return () => document.removeEventListener('mousedown', schliessen)
  }, [])

  React.useEffect(() => {
    const knoten = wurzel.current
    if (!knoten) return
    let timer = 0
    const starten = (ereignis: PointerEvent) => {
      const ziel = ereignis.target
      if (ziel instanceof Element && ziel.closest('[role="option"]')) zeigerWahl.current = true
    }
    const loesen = () => {
      if (!zeigerWahl.current) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        zeigerWahl.current = false
        const fokus = document.activeElement
        if (fokus instanceof Node && knoten.contains(fokus)) return
        setOffen(false)
        setAktiv(-1)
      }, 0)
    }
    knoten.addEventListener('pointerdown', starten)
    window.addEventListener('pointerup', loesen)
    window.addEventListener('pointercancel', loesen)
    return () => {
      window.clearTimeout(timer)
      knoten.removeEventListener('pointerdown', starten)
      window.removeEventListener('pointerup', loesen)
      window.removeEventListener('pointercancel', loesen)
    }
  }, [])

  const waehlen = (option: OrtOption) => {
    if (trefferSchluessel !== suchSchluessel) return
    const sichtbar = sichtbarerOptionsname(option)
    onChange({ id: option.id, name: option.label, description: option.description, ...(option.anzeige ? { anzeige: option.anzeige } : {}) }, sichtbar)
    setText(sichtbar)
    setOffen(false)
    setTreffer([])
    setAktiv(-1)
  }

  const tippen = (wert: string) => {
    setText(wert)
    setTreffer([])
    setTrefferSchluessel('')
    setOffen(true)
    setAktiv(-1)
    if (!value || wert.trim() !== value.name) onChange(null, wert)
  }

  const fokusVerlassen = (ereignis: React.FocusEvent<HTMLInputElement>) => {
    const ziel = ereignis.relatedTarget
    if (zeigerWahl.current) return
    if (ziel instanceof Node && wurzel.current?.contains(ziel)) return
    setOffen(false)
    setAktiv(-1)
  }

  const lage = sucheLage({
    offen,
    laedt,
    treffer: aktuelleTreffer.length,
    queryLen: text.trim().length,
    minQueryLen: 2,
    hatAuswahl: Boolean(value),
    fehlerArt,
    ungueltig,
  })
  const listeSichtbar = sucheListeSichtbar(lage)
  const optionAnzahl = lage === 'results' ? aktuelleTreffer.length : 0
  const aktiverIndex = sucheAktiveOption(aktiv, optionAnzahl)

  const taste = (ereignis: React.KeyboardEvent<HTMLInputElement>) => {
    if (sucheListeSchliesst(ereignis.key)) {
      setOffen(false)
      setAktiv(-1)
      return
    }
    if (!offen || optionAnzahl === 0) return
    if (ereignis.key === 'ArrowDown' || ereignis.key === 'ArrowUp') {
      ereignis.preventDefault()
      const pfeil = ereignis.key
      setAktiv(sucheListeIndex(aktiverIndex, optionAnzahl, pfeil))
    }
    if (sucheListeWaehlt(ereignis.key, aktiverIndex) && aktuelleTreffer[aktiverIndex]) {
      ereignis.preventDefault()
      waehlen(aktuelleTreffer[aktiverIndex]!)
    }
  }

  return (
    <div ref={wurzel} className="relative min-w-0">
      <input
        id={inputId}
        ref={inputRef}
        value={text}
        onChange={(ereignis) => tippen(ereignis.target.value)}
        onFocus={() => setOffen(true)}
        onBlur={fokusVerlassen}
        onKeyDown={taste}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={Boolean(listeSichtbar)}
        aria-controls={listeId}
        aria-autocomplete="list"
        aria-activedescendant={aktiverIndex >= 0 ? `${listeId}-${aktiverIndex}` : undefined}
        aria-invalid={ungueltig || undefined}
        aria-describedby={ariaBeschrieben(describedBy, value?.description ? auswahlKontextId : undefined)}
        disabled={disabled}
        className={inputClassName}
      />
      {value?.description && (
        <p id={auswahlKontextId} className="mt-1.5 break-words text-xs leading-5 text-ink-700">
          {value.description}
        </p>
      )}
      {laedt && (
        <Loader2
          className={cn(
            'pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-ink-700',
            variante === 'hero' ? 'right-3' : 'right-3.5',
          )}
          aria-hidden="true"
        />
      )}
      {listeSichtbar && (
        <Suchliste
          id={listeId}
          lage={lage}
          eintraege={aktuelleTreffer.map((option) => {
            const sichtbar = sichtbarerOptionsname(option)
            return {
            id: option.id,
            primaer: sichtbar,
            sekundaer: option.description,
            extra: typText(option.typ),
            ariaLabel: option.ariaLabel ?? `${sichtbar}, ${typText(option.typ)}`,
            betont: option.landAliasMatch === true,
            }
          })}
          aktiv={aktiverIndex}
          onWaehlen={(index) => {
            const option = aktuelleTreffer[index]
            if (option) waehlen(option)
          }}
          leerText={rolle === 'ziel' ? ORT_MELDUNG.zielUnbekannt : ORT_MELDUNG.abreiseUnbekannt}
          fehlerText={
            lage === 'unavailable'
              ? 'Die Ortssuche ist gerade nicht erreichbar.'
              : 'Die Ortssuche ist fehlgeschlagen.'
          }
          className={variante === 'hero' ? 'left-0 right-0' : undefined}
        />
      )}
    </div>
  )
}
