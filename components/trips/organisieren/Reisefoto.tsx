'use client'

import { useState } from 'react'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import { useStadtbild } from './Stadtbild'
import type { Bildziel } from '@/lib/travel-images/ziel'

/** Das Unsplash-Foto der Etappe; ohne Foto (oder wenn es nicht lädt) das neutrale Jetnity-Motiv. Der Container braucht `position: relative`. */
export default function Reisefoto({
  breite,
  hoehe,
  sofort = false,
  ziel,
}: {
  breite?: number
  hoehe?: number
  sofort?: boolean
  ziel?: Bildziel
}) {
  const bild = useStadtbild(ziel, { groesse: 'klein' })
  const [failed, setFailed] = useState<string | null>(null)
  if (!bild.src || bild.src === failed) return <Ortsmotiv />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={bild.src}
      alt={bild.alt}
      width={breite}
      height={hoehe}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(bild.src)}
      loading={sofort ? 'eager' : 'lazy'}
    />
  )
}
