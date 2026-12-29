'use client'

import { useEffect, useRef, useState } from 'react'
import type { FlughafenAuswahl } from '@/lib/airports/auswahl'
import { landName } from '@/lib/country/darstellung'
import { iataLesen } from '@/lib/route/referenz'
import type { FlughafenOption } from '@/lib/airports/suche'
import { hauptflughaefen } from './landesflughaefen'
import type { FlughafenVorschlag } from '@/lib/airports/naechster'

/**
 * Flughafenfeld mit Vorbelegung: Fehlt ein bekannter Flughafen, fragt das Feld
 * einmal nach dem nächsten großen Flughafen zum Katalogort. Eine eigene Wahl
 * des Nutzers wird nie nachträglich überschrieben.
 */
export function useFlughafenVorschlag(
  anfang: FlughafenAuswahl | null,
  ort: { land: string | null; placeId: string | null | undefined; name: string | null | undefined },
): [FlughafenAuswahl | null, (wert: FlughafenAuswahl | null) => void, string | null, FlughafenAuswahl[]] {
  const { land } = ort
  const [optionen, setOptionen] = useState(() => land ? hauptflughaefen(land) : [])
  const [wert, setWert] = useState(anfang)
  const [hinweis, setHinweis] = useState<string | null>(null)
  const beruehrt = useRef(false)
  const placeId = anfang || land ? null : ort.placeId?.trim() || null
  const name = ort.name?.trim() || 'dieses Ziel'

  useEffect(() => {
    if (!land || optionen.length) return
    const abbruch = new AbortController()
    const namen = [landName(land, 'en'), landName(land, 'de')]
    fetch(`/api/search/airports?q=${encodeURIComponent(namen[0])}`, { signal: abbruch.signal })
      .then(res => res.ok ? res.json() as Promise<FlughafenOption[]> : [])
      .then(treffer => {
        if (abbruch.signal.aborted) return
        setOptionen(treffer.flatMap(option => {
          const teile = option.description?.split(', ')
          const iata = iataLesen(option.value)
          if (!iata || !teile || !namen.includes(teile.at(-1)!)) return []
          const ort = teile.length > 1 ? teile[0] : option.label.split(' · ')[0]
          return [{ iata, name: `${ort} (${iata})` }]
        }).slice(0, 3))
      })
      .catch(() => {}) // Die manuelle Suche bleibt verfügbar.
    return () => abbruch.abort()
  }, [land, optionen.length])

  useEffect(() => {
    if (!placeId) return
    const abbruch = new AbortController()
    fetch(`/api/search/airports?naechster=${encodeURIComponent(placeId)}`, { signal: abbruch.signal })
      .then((antwort) => (antwort.ok ? (antwort.json() as Promise<{ vorschlag: FlughafenVorschlag | null }>) : null))
      .then((daten) => {
        if (!daten || beruehrt.current) return
        if (daten.vorschlag) {
          setWert({ iata: daten.vorschlag.iata, name: `${name} (${daten.vorschlag.iata})` })
          setHinweis(`Nächster grosser Flughafen, rund ${daten.vorschlag.km} km von ${name}.`)
        } else {
          setHinweis(`Für ${name} kennt Jetnity keinen grossen Flughafen in der Nähe. Bitte wähle einen.`)
        }
      })
      .catch(() => {})
    return () => abbruch.abort()
  }, [placeId, name])

  const setzen = (neu: FlughafenAuswahl | null) => {
    beruehrt.current = true
    setHinweis(null)
    setWert(neu)
  }
  return [wert, setzen, hinweis, optionen]
}
