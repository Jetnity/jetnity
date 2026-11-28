'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { BildnachweisKnopf, type Bildecke } from '@/components/ui/bildnachweis'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import type { UnsplashFoto } from '@/lib/travel-images/foto'
import { fotoVerwendet } from '@/lib/travel-images/verwendung-client'

type Fotozustand = { fehlt: string | null; melden: (adresse: string) => void }

const Gruppe = createContext<Fotozustand | null>(null)

/**
 * Verbindet das Bild einer Reiseidee mit seinem ⓘ, auch wenn beide an verschiedenen Stellen im Baum stehen (das ⓘ liegt
 * als Geschwister neben dem Link, nie darin). Lädt das Foto nicht, zeigt das Bild das neutrale Motiv und das ⓘ
 * verschwindet: Die Nennung gilt immer dem Foto, das tatsächlich zu sehen ist.
 */
export function Ortsbildgruppe({ children }: { children: ReactNode }) {
  const [fehlt, melden] = useState<string | null>(null)
  const wert = useMemo(() => ({ fehlt, melden }), [fehlt])
  return <Gruppe.Provider value={wert}>{children}</Gruppe.Provider>
}

/**
 * Das Bild einer Reiseidee im Container (`position: relative`): das Unsplash-Foto, wenn es eines gibt, sonst das
 * neutrale Jetnity-Motiv (still, ohne Abzeichen und ohne Nennung). Lädt das Foto nicht (Ausfall des Anbieters, Netz),
 * tritt das Motiv an seine Stelle: Das Bild bleibt nie leer oder kaputt. Es gibt keine zweite Bildquelle.
 * Das Foto kommt vom Bild-Netzwerk der Plattform und nicht über den Bildserver von Jetnity (keine Bildkosten).
 */
export function Ortsbild({
  foto,
  groesse = 'klein',
  eager = false,
  prioritaet = false,
  className,
}: {
  foto?: UnsplashFoto | null
  groesse?: 'gross' | 'klein'
  /** Früh laden (erste Karte). */
  eager?: boolean
  /** Das wichtigste Bild der Seite (Hero): sofort und mit hoher Priorität laden. */
  prioritaet?: boolean
  className?: string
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
    if (!adresse || !bild?.complete) return
    if (bild.naturalWidth === 0) melden(adresse)
    else fotoVerwendet(foto)
  }, [adresse, foto, melden])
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
        onLoad={() => fotoVerwendet(foto)}
        onError={() => melden(adresse)}
        className={`absolute inset-0 h-full w-full ${className ?? ''}`}
      />
    )
  }
  return <Ortsmotiv />
}

/** Das ⓘ zum Bild der Gruppe: nennt das Foto, solange es zu sehen ist; beim neutralen Motiv gibt es nichts zu nennen. */
export function OrtsbildNachweis({
  foto,
  ecke,
  richtung,
}: {
  foto: UnsplashFoto | null
  ecke?: Bildecke
  richtung?: 'oben' | 'unten'
}) {
  const gruppe = useContext(Gruppe)
  if (!foto || gruppe?.fehlt) return null
  return <BildnachweisKnopf foto={foto} ecke={ecke} richtung={richtung} />
}
