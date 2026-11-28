'use client'

import { useEffect, useState } from 'react'
import { BildnachweisKnopf, type Bildecke } from '@/components/ui/bildnachweis'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import {
  fotoAusAntwort,
  fotoSrc,
  type FotoAntwort,
  type Fotogroesse,
  type UnsplashFoto,
} from '@/lib/travel-images/foto'
import { fotoSuche, type Bildziel } from '@/lib/travel-images/ziel'

type Ziel = Bildziel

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
  /** Das Unsplash-Foto der Etappe; `null` heisst: das neutrale Jetnity-Motiv zeigen. */
  photo: UnsplashFoto | null
  /** Adresse des Fotos in der gewünschten Grösse, sonst `null`. */
  src: string | null
  /** Alt-Text auf Schweizerdeutsch für das Foto; leer beim neutralen Motiv (dekorativ). */
  alt: string
  /** `true`, sobald feststeht, ob es ein Foto gibt (oder gar keine Suche nötig ist). */
  fertig: boolean
}

/**
 * Bild einer Etappe: das belegte Unsplash-Foto zur Orts-Kennung, sonst das neutrale Jetnity-Motiv. Es gibt keine
 * zweite Bildquelle: kein Katalogbild, kein Commons-Foto, keine Illustration.
 */
export function useStadtbild(ziel?: Ziel, optionen?: { groesse?: Fotogroesse }): Stadtbild {
  const groesse = optionen?.groesse ?? 'gross'
  const key = fotoSuche(ziel)
  const [result, setResult] = useState<{ key: string; photo: UnsplashFoto | null } | null>(null)
  useEffect(() => {
    if (!key) return
    let active = true
    let retry: ReturnType<typeof setTimeout> | null = null
    void request(key).then(({ photo }) => {
      if (!active) return
      setResult({ key, photo })
      // One bounded retry permits the user to see a newly recovered photo
      // without refreshing the entire travel workspace.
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
  return { photo, src: photo ? fotoSrc(photo, groesse) : null, alt: photo?.alt ?? '', fertig }
}

/**
 * Die Bildnennung der Etappe als kleines ⓘ in der Ecke des Bildes (der Container des Bildes braucht `position: relative`).
 * Es gibt keine sichtbare Nennungszeile: Fotograf, Quelle und Lizenz stehen erst beim Antippen oder Darüberfahren im Feld.
 * Beim neutralen Motiv gibt es nichts zu nennen.
 */
export function StadtbildNachweis({ ziel, ecke = 'oben-rechts', richtung = 'unten' }: { ziel?: Ziel; ecke?: Bildecke; richtung?: 'oben' | 'unten' }) {
  const { photo } = useStadtbild(ziel, { groesse: 'klein' })
  return photo ? <BildnachweisKnopf key={photo.src} foto={photo} ecke={ecke} richtung={richtung} /> : null
}

export function StadtbildMiniatur({ ziel, className }: { ziel?: Ziel; className: string }) {
  const { src } = useStadtbild(ziel, { groesse: 'klein' })
  return src
    ? <span className={className} style={{ backgroundImage: `url(${JSON.stringify(src)})` }} />
    : <Ortsmotiv fuellen={false} className={className} />
}
