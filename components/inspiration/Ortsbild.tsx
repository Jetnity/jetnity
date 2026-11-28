'use client'

import Image from 'next/image'
import { useState } from 'react'

import type { UnsplashFoto } from '@/lib/travel-images/foto'

/**
 * Das Bild einer Reiseidee im Container (`position: relative`): das Unsplash-Foto, wenn es eines gibt, sonst der stille
 * Rückfall (Illustration oder neutrales Motiv, ohne sichtbares Abzeichen; der Hinweis steht im ⓘ). Lädt das Foto nicht
 * (Ausfall des Anbieters, Netz), tritt der Rückfall an seine Stelle: Das Bild bleibt nie leer oder kaputt.
 * Das Foto kommt vom Bild-Netzwerk der Plattform und nicht über den Bildserver von Jetnity (keine Bildkosten).
 */
export function Ortsbild({
  foto,
  groesse = 'klein',
  rueckfall,
  sizes,
  eager = false,
  prioritaet = false,
  className,
  onRueckfallFehler,
}: {
  foto?: UnsplashFoto | null
  groesse?: 'gross' | 'klein'
  rueckfall: { src: string; alt: string }
  sizes: string
  /** Früh laden (erste Karte). */
  eager?: boolean
  /** Das wichtigste Bild der Seite (Hero): sofort und mit hoher Priorität laden. */
  prioritaet?: boolean
  className?: string
  onRueckfallFehler?: () => void
}) {
  const [fotoFehlt, setFotoFehlt] = useState<string | null>(null)
  const adresse = foto ? (groesse === 'gross' ? foto.src : foto.srcKlein) : null
  if (foto && adresse && fotoFehlt !== adresse) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={adresse}
        alt={foto.alt}
        decoding="async"
        referrerPolicy="no-referrer"
        loading={eager || prioritaet ? 'eager' : 'lazy'}
        fetchPriority={prioritaet ? 'high' : 'auto'}
        onError={() => setFotoFehlt(adresse)}
        className={`absolute inset-0 h-full w-full ${className ?? ''}`}
      />
    )
  }
  return (
    <Image
      src={rueckfall.src}
      alt={rueckfall.alt}
      fill
      priority={prioritaet}
      loading={prioritaet ? undefined : eager ? 'eager' : 'lazy'}
      sizes={sizes}
      className={className}
      onError={onRueckfallFehler}
    />
  )
}
