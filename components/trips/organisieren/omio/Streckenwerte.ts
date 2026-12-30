'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { aktuelleWerte, belegterStand, katalogtag } from '@/lib/providers/omio/preisstand'
import type { Abschnitt, Wahl } from '@/lib/providers/omio/katalog'
type Werte = { date: string; options: Wahl[] }
type Antwort = { key: string; data: Werte | null; fehler: boolean }
// Zürich wechselt den Kalendertag zur vollen UTC-Stunde. Beim Aufwachen
// eines pausierten Tabs wird der Tag zusätzlich sofort neu gelesen.
function tageswechsel(melden: () => void) {
  const stunde = 3_600_000
  let timer: number
  function planen() {
    window.clearTimeout(timer)
    timer = window.setTimeout(pruefen, stunde - Date.now() % stunde)
  }
  function pruefen() {
    melden()
    planen()
  }
  planen()
  window.addEventListener('pageshow', pruefen)
  window.addEventListener('focus', pruefen)
  document.addEventListener('visibilitychange', pruefen)
  return () => {
    window.clearTimeout(timer)
    window.removeEventListener('pageshow', pruefen)
    window.removeEventListener('focus', pruefen)
    document.removeEventListener('visibilitychange', pruefen)
  }
}

export function useStreckenwerte(wahl: Abschnitt | null) {
  const heute = useSyncExternalStore(tageswechsel, katalogtag, () => '')
  const von = wahl?.von.id ?? '',
    nach = wahl?.nach.id ?? '',
    lokal = !/^\d+$/.test(von) || !/^\d+$/.test(nach) || von === nach
  const key = von + '/' + nach
  const [antwort, setAntwort] = useState<Antwort | null>(null),
    [versuch, wiederholen] = useState(0)
  useEffect(() => {
    if (lokal) return
    const request = new AbortController()
    fetch('/api/mobility/omio?' + new URLSearchParams({ von, nach }), { signal: request.signal, cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const data: Werte = await res.json()
        if (!Array.isArray(data.options)) throw Error()
        const date = belegterStand(data.date)
        if (!request.signal.aborted) setAntwort({ key, data: { date, options: aktuelleWerte(data.options, date) }, fehler: false })
      })
      .catch(() => {
        if (!request.signal.aborted) setAntwort({ key, data: null, fehler: true })
      })
    return () => request.abort()
  }, [von, nach, key, lokal, versuch])
  const aktuell = !lokal && antwort?.key === key ? antwort : null
  const stand = belegterStand(aktuell?.data?.date, heute)
  return {
    options: aktuelleWerte(aktuell?.data?.options ?? [], stand, heute),
    stand,
    laedt: !lokal && !aktuell,
    fehler: !!aktuell?.fehler,
    wiederholen: () => {
      setAntwort(null)
      wiederholen((v) => v + 1)
    },
  }
}
