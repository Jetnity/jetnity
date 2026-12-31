'use client'
import { zweckErfuellt } from '@/lib/privacy/privacybee-cmp/dienste'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { providerCmpApi, subscribeBannerSignals } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { CMP_BANNER_RELEASE_AUTHORIZED, CMP_RELEASE_AUTHORIZED } from '@/lib/privacy/privacybee-cmp/vertrag'
import { readCmpApi } from '@/lib/privacy/privacybee-cmp/schnappschuss'
import type { Ort } from '@/lib/providers/omio/katalog'

function erlaubt() {
  try {
    if (!CMP_BANNER_RELEASE_AUTHORIZED || !CMP_RELEASE_AUTHORIZED) return false
    const s = readCmpApi(providerCmpApi())
    return zweckErfuellt('openStreetMap', s)
  } catch {
    return false
  }
}
function punkt(o: Ort): o is Ort & { lat: number; lng: number } {
  return (
    o.lat !== null &&
    o.lng !== null &&
    Number.isFinite(o.lat) &&
    Number.isFinite(o.lng) &&
    Math.abs(o.lat) <= 90 &&
    Math.abs(o.lng) <= 180
  )
}
function Kartenausschnitt({ a, b, namen }: { a: Ort; b: Ort; namen: readonly [string, string] }) {
  const node = useRef<HTMLDivElement>(null),
    [fehler, setFehler] = useState(false)
  const [vonName, nachName] = namen
  useEffect(() => {
    const el = node.current
    if (!el || !punkt(a) || !punkt(b)) return
    let beendet = false,
      abbau: (() => void) | undefined
    void import('leaflet')
      .then((L) => {
        if (beendet || !erlaubt()) return
        const map = L.map(el, {
          scrollWheelZoom: false,
          attributionControl: true,
          zoomControl: true,
          zoomSnap: 0.25,
          fadeAnimation: false,
        })
        let geladen = 0
        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
        tiles
          .on('tileload', () => {
            geladen++
            setFehler(false)
          })
          .on('load', () => setFehler(geladen === 0))
          .addTo(map)
        const lng2 = b.lng + 360 * Math.round((a.lng - b.lng) / 360)
        const coords: [number, number][] = [
          [a.lat, a.lng],
          [b.lat, lng2],
        ]
        L.polyline(coords, { className: 'ov-linie', weight: 2.4, dashArray: '5 7', interactive: false }).addTo(map)
        coords.forEach((loc, i) => {
          const name = i ? nachName : vonName
          const marker = L.marker(loc, {
            alt: (i ? 'Ziel ' : 'Start ') + name,
            title: name,
            icon: L.divIcon({ className: 'ov-pin', html: i ? 'B' : 'A', iconSize: [29, 29], iconAnchor: [15, 15] }),
          }).addTo(map)
          const tip = document.createElement('span')
          tip.textContent = name
          marker.bindTooltip(tip, {
            permanent: name.length < 25,
            direction: i ? 'left' : 'right',
            offset: [i ? -12 : 12, 0],
            className: 'ov-tooltip',
          })
        })
        const bounds = L.latLngBounds(coords)
        const fit = () => {
          map.invalidateSize()
          map.fitBounds(bounds, { padding: [48, 48], maxZoom: 12, animate: false })
        }
        fit()
        const obs = new ResizeObserver(fit)
        obs.observe(el)
        abbau = () => {
          obs.disconnect()
          map.remove()
        }
      })
      .catch(() => {
        if (!beendet) setFehler(true)
      })
    return () => {
      beendet = true
      abbau?.()
    }
  }, [a, b, vonName, nachName])
  return (
    <>
      <div ref={node} className="ov-canvas" aria-label={'Karte von ' + vonName + ' nach ' + nachName} />
      {fehler && <p className="px-4 pt-3 text-body text-muted-foreground sm:px-6" role="status">Kartenausschnitte sind gerade nicht erreichbar.</p>}
    </>
  )
}

/** Übersichtskarte einer Strecke. Lädt erst, wenn jemand sie öffnet. */
export default function Streckenkarte({ von, nach, anzeige }: { von: Ort; nach: Ort; anzeige: (o: Ort) => string }) {
  const anzeigen = useSyncExternalStore(subscribeBannerSignals, erlaubt, () => false)
  const route = new URL('https://www.google.com/maps/dir/')
  route.search = new URLSearchParams({
    api: '1',
    origin: punkt(von) ? von.lat + ',' + von.lng : von.name,
    destination: punkt(nach) ? nach.lat + ',' + nach.lng : nach.name,
  }).toString()
  const mitKarte = anzeigen && punkt(von) && punkt(nach)
  return (
    <aside className="ov-map mt-2 min-w-0 overflow-hidden rounded-card border border-border bg-card" aria-label="Streckenkarte">
      {mitKarte ? <Kartenausschnitt a={von} b={nach} namen={[anzeige(von), anzeige(nach)]} /> : null}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 px-4 py-2 sm:px-6">
        <p className="min-w-0 py-2 text-meta text-muted-foreground">
          {mitKarte ? 'Die gestrichelte Linie zeigt die Luftlinie.'
            : anzeigen ? 'Für diese Strecke fehlen die Kartendaten.' : 'Die externe Streckenkarte ist derzeit nicht verfügbar.'}
        </p>
        <a href={route.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground">
          Route in Google Maps <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neuer Tab</span>
        </a>
      </div>
    </aside>
  )
}
