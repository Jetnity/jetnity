'use client'

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

import type { UnsplashFoto } from '@/lib/travel-images/foto'
import { bildFehlgeschlagen, bildIstFehlgeschlagen, bildZustandAbonnieren } from '@/lib/travel-images/bild-zustand'
import { fotoVerwendet } from '@/lib/travel-images/verwendung-client'

/** `true`, wenn diese Bilddatei im Browser nicht geladen werden konnte (an irgendeiner Stelle der Seite). */
export function useBildFehlt(src: string | null): boolean {
  return useSyncExternalStore(
    bildZustandAbonnieren,
    () => bildIstFehlgeschlagen(src),
    () => false,
  )
}

/**
 * Ereignisse eines Foto-`<img>`: Ein geladenes Bild meldet die Verwendung des Fotos an Unsplash (einmal je Foto und
 * Sitzung), ein fehlerhaftes macht aus dem Foto an allen Stellen das neutrale Motiv und nimmt das ⓘ weg. Ein Bild, das vor der
 * Hydration fertig geladen (oder fehlgeschlagen) ist, hat seine Ereignisse schon hinter sich; der Effekt holt sie nach.
 */
export function useFotoBild(foto: UnsplashFoto | null, src: string | null) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const bild = ref.current
    if (!src || !bild?.complete) return
    if (bild.naturalWidth === 0) bildFehlgeschlagen(src)
    else fotoVerwendet(foto)
  }, [src, foto])
  const onLoad = useCallback(() => fotoVerwendet(foto), [foto])
  const onError = useCallback(() => {
    if (src) bildFehlgeschlagen(src)
  }, [src])
  return { ref, onLoad, onError }
}
