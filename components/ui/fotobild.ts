'use client'

import { useCallback, useSyncExternalStore } from 'react'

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
 * Hydration fertig geladen (oder fehlgeschlagen) ist, hat `onLoad`/`onError` verpasst; der Rückruf am Knoten holt das nach.
 * Der Rückruf ist eine Funktion, kein `useRef`: ein Ref im Rückgabeobjekt gilt beim Rendern als gelesen (`react-hooks/refs`).
 */
export function useFotoBild(foto: UnsplashFoto | null, src: string | null) {
  const onLoad = useCallback(() => fotoVerwendet(foto), [foto])
  const onError = useCallback(() => {
    if (src) bildFehlgeschlagen(src)
  }, [src])
  const knoten = useCallback((bild: HTMLImageElement | null) => {
    if (!src || bild == null || !bild.complete) return
    if (bild.naturalWidth === 0) bildFehlgeschlagen(src)
    else fotoVerwendet(foto)
  }, [src, foto])
  return { knoten, onLoad, onError }
}
