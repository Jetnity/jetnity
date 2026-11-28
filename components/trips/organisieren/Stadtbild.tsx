'use client'

import { useEffect, useState } from 'react'
import { BildnachweisKnopf, type Bildecke } from '@/components/ui/bildnachweis'
import {
  fotoAusAntwort,
  fotoSrc,
  istUnsplashFoto,
  type FotoAntwort,
  type Fotogroesse,
  type Ortsfoto,
} from '@/lib/travel-images/foto'
import { bildMitNachweis } from '@/lib/trips/organisieren/bildnachweise'
import { ortsillustration, type Ortsillustration } from '@/lib/trips/organisieren/ortsillustration'
import { nenntNurLand, reisebildAusEtappe } from '@/lib/trips/organisieren/reisebilder'
import type { TripSummaryStage } from '@/types/trips'

type Ziel = Pick<TripSummaryStage, 'name' | 'countryCode' | 'placeId'>

const NICHT_VERFUEGBAR: FotoAntwort = { photo: null, grund: 'nicht-verfuegbar' }
const pending = new Map<string, Promise<FotoAntwort>>()

async function antwortLesen(antwort: Response): Promise<FotoAntwort> {
  if (!antwort.ok) return NICHT_VERFUEGBAR
  const roh = (await antwort.json()) as { photo?: unknown; grund?: unknown } | null
  const photo = fotoAusAntwort(roh?.photo)
  if (photo) return { photo }
  return { photo: null, grund: roh?.grund === 'kein-foto' ? 'kein-foto' : 'nicht-verfuegbar' }
}

function request(key: string): Promise<FotoAntwort> {
  const found = pending.get(key)
  if (found) return found
  if (pending.size >= 200) pending.delete(pending.keys().next().value!)
  const value = fetch('/api/travel-images?' + key).then(antwortLesen).catch(() => NICHT_VERFUEGBAR)
  pending.set(key, value)
  // Never pin a network failure or a no-photo response for this whole browser
  // visit. The original Map kept Promise<null> until the tab was closed.
  void value.then(antwort => { if (!antwort.photo && pending.get(key) === value) pending.delete(key) })
  return value
}

export type Stadtbild = {
  src: string
  photo: Ortsfoto | null
  /** Nur mit `illustration: true`, nur nach abgeschlossener Suche ohne Foto und nur für einzeln freigegebene Orte. */
  illustration: Ortsillustration | null
  /** Alt-Text auf Schweizerdeutsch für ein Foto oder eine Illustration; sonst leer (dekoratives Motiv). */
  alt: string
  /** `true`, sobald feststeht, ob es ein Foto gibt (oder gar keine Suche nötig ist). */
  fertig: boolean
}

/**
 * Bild einer Etappe: zuerst das mitgelieferte Bild aus dem Katalog, sonst das belegte Foto zur Orts-Kennung
 * (Unsplash in Preview/Development, sonst Commons), sonst auf Wunsch die gekennzeichnete KI-Illustration, sonst das neutrale Motiv.
 * Die Illustration erscheint erst, wenn die Suche ohne Foto beendet ist: kein Wechsel von Illustration zu Foto beim Laden.
 */
export function useStadtbild(ziel?: Ziel, optionen?: { groesse?: Fotogroesse; illustration?: boolean }): Stadtbild {
  const groesse = optionen?.groesse ?? 'gross'
  const local = reisebildAusEtappe(ziel)
  const ohneKatalogbild = local === reisebildAusEtappe()
  const key = ohneKatalogbild && !nenntNurLand(ziel) && ziel?.placeId?.startsWith('geonames:') && ziel.countryCode
    ? new URLSearchParams({ place: ziel.placeId, country: ziel.countryCode }).toString() : ''
  const [result, setResult] = useState<{ key: string; photo: Ortsfoto | null } | null>(null)
  useEffect(() => {
    if (!key) return
    let active = true
    let retry: ReturnType<typeof setTimeout> | null = null
    void request(key).then(({ photo }) => {
      if (!active) return
      setResult({ key, photo })
      // One bounded retry permits the user to see newly recovered licensed
      // imagery without refreshing the entire travel workspace.
      // No loop, no extra retry for successful requests, no paid provider.
      if (!photo) retry = setTimeout(() => {
        if (!active) return
        void request(key).then(next => { if (active) setResult({ key, photo: next.photo }) })
      }, 75_000)
    })
    return () => { active = false; if (retry !== null) clearTimeout(retry) }
  }, [key])
  const photo = result?.key === key ? result.photo : null
  const fertig = !key || result?.key === key
  const illustration = optionen?.illustration && ohneKatalogbild && fertig && !photo ? ortsillustration(ziel) : null
  return {
    src: photo ? fotoSrc(photo, groesse) : (illustration?.src ?? local),
    photo,
    illustration,
    alt: photo && istUnsplashFoto(photo) ? photo.alt : (illustration?.alt ?? ''),
    fertig,
  }
}

/**
 * Die Bildnennung der Etappe als kleines ⓘ in der Ecke des Bildes (der Container des Bildes braucht `position: relative`).
 * Es gibt keine sichtbare Nennungszeile: Fotograf, Quelle und Lizenz stehen erst beim Antippen oder Darüberfahren im Feld.
 */
export function StadtbildNachweis({ ziel, ecke = 'oben-rechts', richtung = 'unten' }: { ziel?: Ziel; ecke?: Bildecke; richtung?: 'oben' | 'unten' }) {
  const { src, photo } = useStadtbild(ziel, { groesse: 'klein' })
  const bild = bildMitNachweis(src, photo)
  return <BildnachweisKnopf key={bild.src} nachweis={bild.nachweis} ecke={ecke} richtung={richtung} />
}

export function StadtbildMiniatur({ ziel, className }: { ziel?: Ziel; className: string }) {
  const { src } = useStadtbild(ziel, { groesse: 'klein' })
  return <span className={className} style={{ backgroundImage: `url(${JSON.stringify(src)})` }} />
}
