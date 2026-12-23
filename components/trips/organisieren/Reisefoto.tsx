'use client'

import { useFotoBild } from '@/components/ui/fotobild'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import { useStadtbild } from './Stadtbild'
import type { Fotogroesse } from '@/lib/travel-images/foto'
import type { Bildziel } from '@/lib/travel-images/ziel'

/** Das Unsplash-Foto der Etappe; ohne Foto (oder wenn es nicht lädt) das neutrale Jetnity-Motiv. Der Container braucht `position: relative`. */
export default function Reisefoto({
  breite,
  hoehe,
  groesse = 'klein',
  sofort = false,
  ziel,
}: {
  breite?: number
  hoehe?: number
  /** «gross» nur für Flächen über die ganze Inhaltsbreite. */
  groesse?: Fotogroesse
  sofort?: boolean
  ziel?: Bildziel
}) {
  const bild = useStadtbild(ziel, { groesse })
  const { knoten, onLoad, onError } = useFotoBild(bild.photo, bild.src)
  if (!bild.src) return <Ortsmotiv />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={knoten}
      src={bild.src}
      alt={bild.alt}
      width={breite}
      height={hoehe}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={onLoad}
      onError={onError}
      loading={sofort ? 'eager' : 'lazy'}
    />
  )
}
