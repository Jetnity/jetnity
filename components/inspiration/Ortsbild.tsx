'use client'

import Image from 'next/image'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { BildnachweisKnopf, type Bildecke } from '@/components/ui/bildnachweis'
import type { UnsplashFoto } from '@/lib/travel-images/foto'
import type { Bildnachweis } from '@/lib/trips/organisieren/bildnachweise'

type Fotozustand = { fehlt: string | null; melden: (adresse: string) => void }

const Gruppe = createContext<Fotozustand | null>(null)

/**
 * Verbindet das Bild einer Reiseidee mit seinem ⓘ, auch wenn beide an verschiedenen Stellen im Baum stehen (das ⓘ liegt
 * als Geschwister neben dem Link, nie darin). Lädt das Foto nicht, zeigt das Bild den Rückfall und das ⓘ nennt dann
 * ebenfalls den Rückfall: Die Nennung gilt immer dem Bild, das tatsächlich zu sehen ist.
 */
export function Ortsbildgruppe({ children }: { children: ReactNode }) {
  const [fehlt, melden] = useState<string | null>(null)
  const wert = useMemo(() => ({ fehlt, melden }), [fehlt])
  return <Gruppe.Provider value={wert}>{children}</Gruppe.Provider>
}

/**
 * Das Bild einer Reiseidee im Container (`position: relative`): das Unsplash-Foto, wenn es eines gibt, sonst der stille
 * Rückfall (Illustration oder neutrales Motiv, ohne sichtbares Abzeichen; der Hinweis steht im ⓘ). Lädt das Foto nicht
 * (Ausfall des Anbieters, Netz), tritt der Rückfall an seine Stelle: Das Bild bleibt nie leer oder kaputt.
 * Das Foto kommt vom Bild-Netzwerk der Plattform und nicht über den Bildserver von Jetnity (keine Bildkosten).
 * `rueckfall` ist immer das Bild ohne Foto, nie das Foto selbst.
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
  const gruppe = useContext(Gruppe)
  const [lokalFehlt, setLokalFehlt] = useState<string | null>(null)
  const fehlt = gruppe ? gruppe.fehlt : lokalFehlt
  const melden = gruppe ? gruppe.melden : setLokalFehlt
  const adresse = foto ? (groesse === 'gross' ? foto.src : foto.srcKlein) : null
  const bildRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    // Ein Foto, das vor der Hydration fehlschlug, hat sein `error`-Ereignis schon hinter sich.
    const bild = bildRef.current
    if (adresse && bild?.complete && bild.naturalWidth === 0) melden(adresse)
  }, [adresse, melden])
  if (foto && adresse && fehlt !== adresse) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={bildRef}
        src={adresse}
        alt={foto.alt}
        decoding="async"
        referrerPolicy="no-referrer"
        loading={eager || prioritaet ? 'eager' : 'lazy'}
        fetchPriority={prioritaet ? 'high' : 'auto'}
        onError={() => melden(adresse)}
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

/** Das ⓘ zum Bild der Gruppe: nennt das Foto, solange es zu sehen ist, sonst den Rückfall. */
export function OrtsbildNachweis({
  foto,
  rueckfall,
  ecke,
  richtung,
}: {
  foto: Bildnachweis | null
  rueckfall: Bildnachweis | null
  ecke?: Bildecke
  richtung?: 'oben' | 'unten'
}) {
  const gruppe = useContext(Gruppe)
  const nachweis = foto && !gruppe?.fehlt ? foto : rueckfall
  if (!nachweis) return null
  return <BildnachweisKnopf nachweis={nachweis} ecke={ecke} richtung={richtung} />
}
