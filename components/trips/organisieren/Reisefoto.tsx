'use client'

import { useFotoBild } from '@/components/ui/fotobild'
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
  const ereignisse = useFotoBild(bild.photo, bild.src)
  if (!bild.src) return <Ortsmotiv />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ereignisse.ref}
      src={bild.src}
      alt={bild.alt}
      width={breite}
      height={hoehe}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={ereignisse.onLoad}
      onError={ereignisse.onError}
      loading={sofort ? 'eager' : 'lazy'}
    />
  )
}
