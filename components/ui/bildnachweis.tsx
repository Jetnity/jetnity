'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Info } from 'lucide-react'

import { feldRichtungWaehlen, type FeldRichtung } from '@/components/ui/bildnachweis-lage'
import { UNSPLASH_LIZENZ_URL, type UnsplashFoto } from '@/lib/travel-images/foto'

function ExternerLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span className="sr-only"> (öffnet in neuem Tab)</span>
    </a>
  )
}

/**
 * Eine Ecke des Bildes, in der das ⓘ sitzt. Das Bild gehört in einen Container mit `position: relative`.
 * `miniatur`: das ⓘ liegt als Geschwister über der Ecke einer kleinen Miniatur in einer Kachel (der Container ist die
 * ganze Zeile, die Lage steht in `etappen.css`); das Feld öffnet sich unter der Zeile in deren voller Breite.
 */
export type Bildecke = 'oben-rechts' | 'unten-rechts' | 'miniatur'

const SCHLIESSEN_NACH_MS = 220

/**
 * Das einzige sichtbare Zeichen der Bildnennung: ein kleines, dezentes ⓘ in einer Bildecke. Erst beim Antippen,
 * Klicken, Tastendruck oder Darüberfahren (Maus) öffnet sich die Nennung: Fotografin oder Fotograf und Unsplash
 * mit Links, dazu die Unsplash-Lizenz. Unsplash ist die einzige Fotoquelle; das neutrale Motiv hat kein ⓘ.
 * Ein Klick während des Darüberfahrens hält das Feld offen (Links lassen sich erreichen, auch per Tastatur);
 * ein zweiter Klick, Escape oder ein Tipp daneben schliesst. Escape gibt den Fokus an das ⓘ zurück.
 *
 * `richtung` ist die Seite, auf der das Feld aufgeht: `unten` unter dem ⓘ, `oben` darüber (Ecke unten, damit das Feld
 * im Bild bleibt).
 */
export function BildnachweisKnopf({
  foto,
  ecke = 'unten-rechts',
  richtung = 'unten',
}: {
  foto: UnsplashFoto
  ecke?: Bildecke
  richtung?: FeldRichtung
}) {
  const [offen, setOffen] = useState(false)
  const [fest, setFest] = useState(false)
  const [gewendet, setGewendet] = useState<FeldRichtung | null>(null)
  const feldId = useId()
  const huelleRef = useRef<HTMLSpanElement>(null)
  const knopfRef = useRef<HTMLButtonElement>(null)
  const feldRef = useRef<HTMLDivElement>(null)
  const schliessenRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const abbrechen = useCallback(() => {
    if (schliessenRef.current !== null) clearTimeout(schliessenRef.current)
    schliessenRef.current = null
  }, [])
  const schliessen = useCallback(() => {
    abbrechen()
    setOffen(false)
    setFest(false)
    setGewendet(null)
  }, [abbrechen])
  useEffect(() => abbrechen, [abbrechen])

  // Öffnet sich das Feld über den Fensterrand hinaus, geht es auf der anderen Seite auf, wenn dort Platz ist.
  useLayoutEffect(() => {
    const feld = feldRef.current
    const huelle = huelleRef.current
    if (!offen || !feld || !huelle) {
      if (feld) feld.style.transform = ''
      return
    }
    const h = huelle.getBoundingClientRect()
    setGewendet(
      feldRichtungWaehlen(richtung, {
        huelleOben: h.top,
        huelleUnten: h.bottom,
        feldHoehe: feld.getBoundingClientRect().height,
        fensterHoehe: window.innerHeight,
      }),
    )
    // Auf der Reisekarte darf das Feld das Optionsmenü nicht verdecken.
    const menue = huelle.closest('.reisekarte')?.querySelector('[data-reisen-menue] summary')
    feld.style.transform = ''
    if (menue instanceof HTMLElement) {
      const feldKasten = feld.getBoundingClientRect()
      const menueKasten = menue.getBoundingClientRect()
      const deckt = feldKasten.top < menueKasten.bottom + 4 && feldKasten.bottom > menueKasten.top && feldKasten.left < menueKasten.right && feldKasten.right > menueKasten.left
      if (deckt) feld.style.transform = `translateY(${Math.ceil(menueKasten.bottom + 4 - feldKasten.top)}px)`
    }
  }, [offen, richtung, gewendet])

  useEffect(() => {
    if (!offen) return
    const aussen = (ereignis: PointerEvent) => {
      if (ereignis.target instanceof Node && !huelleRef.current?.contains(ereignis.target)) schliessen()
    }
    document.addEventListener('pointerdown', aussen)
    return () => document.removeEventListener('pointerdown', aussen)
  }, [offen, schliessen])

  return (
    <span
      ref={huelleRef}
      data-bildnachweis
      data-ecke={ecke}
      data-richtung={gewendet ?? richtung}
      className="bildnachweis"
      onPointerEnter={(ereignis) => {
        if (ereignis.pointerType !== 'mouse') return
        abbrechen()
        setOffen(true)
      }}
      onPointerLeave={(ereignis) => {
        if (ereignis.pointerType !== 'mouse' || fest) return
        abbrechen()
        schliessenRef.current = setTimeout(schliessen, SCHLIESSEN_NACH_MS)
      }}
      onKeyDown={(ereignis) => {
        if (ereignis.key !== 'Escape' || !offen) return
        ereignis.stopPropagation()
        schliessen()
        knopfRef.current?.focus()
      }}
      onBlur={(ereignis) => {
        const ziel = ereignis.relatedTarget
        if (offen && ziel instanceof Node && !ereignis.currentTarget.contains(ziel)) schliessen()
      }}
    >
      <button
        ref={knopfRef}
        type="button"
        className="bildnachweis-knopf"
        aria-label="Bildnachweis zum Foto"
        aria-expanded={offen}
        aria-controls={feldId}
        onClick={() => {
          abbrechen()
          if (offen && fest) return schliessen()
          setOffen(true)
          setFest(true)
        }}
      >
        <Info aria-hidden="true" />
      </button>
      <div ref={feldRef} id={feldId} role="group" aria-label="Bildnachweis" hidden={!offen} className="bildnachweis-feld">
        <div className="bildnachweis-unsplash">
          <p>
            Foto von <ExternerLink href={foto.fotografUrl}>{foto.fotograf}</ExternerLink> auf{' '}
            <ExternerLink href={foto.plattformUrl}>Unsplash</ExternerLink>
          </p>
          <p>
            <ExternerLink href={UNSPLASH_LIZENZ_URL}>Unsplash-Lizenz</ExternerLink>
            {'. Bildausschnitt je nach Darstellung.'}
          </p>
        </div>
      </div>
    </span>
  )
}
