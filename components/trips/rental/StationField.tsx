'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { Check, MapPin } from 'lucide-react'
import type { RentalStation } from '@/lib/providers/discovercars/search/contract'
import { rentalRequest } from './client'

/** Mietstation mit Vorschlägen. Gesucht wird erst, wenn jemand das Feld benutzt. */
export default function StationField({ label, value, query, suchbegriff, onQuery, onSelect, onUnavailable }: {
  label: string; value: RentalStation | null; query: string
  /** Suchwort für den Anbieter, falls das Feld den hiesigen Ortsnamen zeigt («Panama-Stadt»). */
  suchbegriff: string
  onUnavailable: () => void
  onQuery: (value: string) => void; onSelect: (value: RentalStation) => void
}) {
  const id = useId()
  const [options, setOptions] = useState<RentalStation[]>([])
  const [message, setMessage] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (value || suchbegriff.trim().length < 2 || !open) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setMessage('Orte werden gesucht …')
      try {
        const data = await rentalRequest({ action: 'locations', term: suchbegriff }, controller.signal)
        if (controller.signal.aborted) return
        if (data.status === 'ok' && data.kind === 'locations') {
          setOptions(data.locations); setMessage(data.locations.length ? '' : 'Keine Mietstation gefunden. Versuche eine nahe Stadt oder einen Flughafen.')
        } else if (data.status !== 'ok') {
          setMessage(data.message)
          if (data.status === 'unavailable') onUnavailable()
        }
      } catch { if (!controller.signal.aborted) setMessage('Orte konnten nicht geladen werden. Bitte gib den Ort erneut ein.') }
    }, 350)
    return () => { clearTimeout(timer); controller.abort() }
  }, [suchbegriff, value, open, onUnavailable])
  const select = (station: RentalStation) => { onSelect(station); setOptions([]); setOpen(false); setMessage(''); setActive(-1); input.current?.focus() }
  return <div className="org-station" data-offen={open || undefined} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
    <label htmlFor={id}>{label}</label>
    <input ref={input} id={id} value={query} placeholder="Stadt oder Flughafen" maxLength={100} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={open && options.length > 0} aria-controls={`${id}-list`} aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined} aria-describedby={`${id}-message`}
      onFocus={() => setOpen(true)} onChange={e => { setOptions([]); setMessage(''); setActive(-1); setOpen(true); onQuery(e.target.value) }}
      onKeyDown={e => {
        if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); setActive(-1) }
        if (['ArrowDown', 'ArrowUp'].includes(e.key) && options.length) { e.preventDefault(); setOpen(true); setActive(i => e.key === 'ArrowDown' ? (i + 1) % options.length : (i - 1 + options.length) % options.length) }
        if (e.key === 'Enter' && !value) { e.preventDefault(); if (open && active >= 0 && options[active]) select(options[active]) }
      }} />
    {value ? <Check aria-hidden="true" className="org-station-symbol" /> : <MapPin aria-hidden="true" className="org-station-symbol" />}
    {open && options.length > 0 && !value ? <ul id={`${id}-list`} role="listbox" aria-label={label} className="org-liste">
      {options.map((o, i) => <li key={o.id} id={`${id}-${i}`} role="option" aria-selected={active === i} onMouseDown={e => e.preventDefault()} onClick={() => select(o)}>
        <span>{o.name}</span><small>{[o.region, o.country].filter(Boolean).join(' · ')}</small>
      </li>)}
    </ul> : null}
    <p id={`${id}-message`} role="status">{message || (value ? `${value.country} · Station ausgewählt` : 'Bitte einen Vorschlag auswählen.')}</p>
  </div>
}
