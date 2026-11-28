'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Info } from 'lucide-react'

import { datumDeutsch, ILLUSTRATIONSHINWEIS, type Bildnachweis } from '@/lib/trips/organisieren/bildnachweise'

function hostname(adresse: string): string {
  try {
    return new URL(adresse).hostname
  } catch {
    return adresse
  }
}

function ExternerLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span className="sr-only"> (öffnet in neuem Tab)</span>
    </a>
  )
}

/** Eine Ecke des Bildes, in der das ⓘ sitzt. Das Bild gehört in einen Container mit `position: relative`. */
export type Bildecke = 'oben-rechts' | 'unten-rechts'

const SCHLIESSEN_NACH_MS = 220

/**
 * Das einzige sichtbare Zeichen der Bildnennung: ein kleines, dezentes ⓘ in einer Bildecke. Erst beim Antippen,
 * Klicken, Tastendruck oder Darüberfahren (Maus) öffnet sich die Nennung: bei Unsplash-Fotos Fotografin oder Fotograf
 * und Unsplash mit Links, sonst Urheber, Quelle, Lizenz und Bearbeitung bzw. die Herkunft der KI-Illustration.
 * Ein Klick während des Darüberfahrens hält das Feld offen (Links lassen sich erreichen, auch per Tastatur);
 * ein zweiter Klick, Escape oder ein Tipp daneben schliesst. Escape gibt den Fokus an das ⓘ zurück.
 *
 * `richtung` ist die Seite, auf der das Feld aufgeht: `unten` unter dem ⓘ, `oben` darüber (Ecke unten, damit das Feld
 * im Bild bleibt).
 */
export function BildnachweisKnopf({
  nachweis,
  ecke = 'unten-rechts',
  richtung = 'unten',
}: {
  nachweis: Bildnachweis
  ecke?: Bildecke
  richtung?: 'oben' | 'unten'
}) {
  const [offen, setOffen] = useState(false)
  const [fest, setFest] = useState(false)
  const feldId = useId()
  const huelleRef = useRef<HTMLSpanElement>(null)
  const knopfRef = useRef<HTMLButtonElement>(null)
  const schliessenRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const abbrechen = useCallback(() => {
    if (schliessenRef.current !== null) clearTimeout(schliessenRef.current)
    schliessenRef.current = null
  }, [])
  const schliessen = useCallback(() => {
    abbrechen()
    setOffen(false)
    setFest(false)
  }, [abbrechen])
  useEffect(() => abbrechen, [abbrechen])

  useEffect(() => {
    if (!offen) return
    const aussen = (ereignis: PointerEvent) => {
      if (ereignis.target instanceof Node && !huelleRef.current?.contains(ereignis.target)) schliessen()
    }
    document.addEventListener('pointerdown', aussen)
    return () => document.removeEventListener('pointerdown', aussen)
  }, [offen, schliessen])

  const unsplash = nachweis.medium === 'foto' && nachweis.plattform === 'Unsplash' && nachweis.urheberUrl && nachweis.plattformUrl

  return (
    <span
      ref={huelleRef}
      data-bildnachweis
      data-ecke={ecke}
      data-richtung={richtung}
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
        aria-label={nachweis.medium === 'ki-illustration' ? 'Bildnachweis zur Illustration' : 'Bildnachweis zum Foto'}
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
      <div id={feldId} role="group" aria-label="Bildnachweis" hidden={!offen} className="bildnachweis-feld">
        {nachweis.medium === 'ki-illustration' ? (
          <dl>
            <div><dt>Illustration</dt><dd>{ILLUSTRATIONSHINWEIS}, kein Foto: {nachweis.bildtitel}</dd></div>
            <div><dt>Herkunft</dt><dd>{nachweis.urheber}</dd></div>
            <div><dt>Bedingungen</dt><dd><ExternerLink href={nachweis.herkunft.bedingungen.aktuell}>OpenAI-Bedingungen</ExternerLink></dd></div>
            <div><dt>Ersteintrag</dt><dd>{datumDeutsch(nachweis.herkunft.ersteintrag.datum)} im Repository</dd></div>
          </dl>
        ) : unsplash ? (
          <div className="bildnachweis-unsplash">
            <p>
              Foto von <ExternerLink href={nachweis.urheberUrl!}>{nachweis.urheber}</ExternerLink> auf{' '}
              <ExternerLink href={nachweis.plattformUrl!}>Unsplash</ExternerLink>
            </p>
            <p>
              {nachweis.lizenzUrl ? <ExternerLink href={nachweis.lizenzUrl}>{nachweis.lizenz}</ExternerLink> : nachweis.lizenz}
              {'. Bildausschnitt je nach Darstellung.'}
            </p>
          </div>
        ) : (
          <dl>
            <div><dt>Foto</dt><dd>«{nachweis.bildtitel}»</dd></div>
            <div>
              <dt>Urheber</dt>
              <dd>{nachweis.urheberUrl && nachweis.urheber ? <ExternerLink href={nachweis.urheberUrl}>{nachweis.urheber}</ExternerLink> : (nachweis.urheber ?? 'Nicht angegeben')}</dd>
            </div>
            <div><dt>Quelle</dt><dd><ExternerLink href={nachweis.quelleUrl}>{nachweis.plattform ?? hostname(nachweis.quelleUrl)}</ExternerLink></dd></div>
            <div>
              <dt>Lizenz</dt>
              <dd>{nachweis.lizenzUrl ? <ExternerLink href={nachweis.lizenzUrl}>{nachweis.lizenz}</ExternerLink> : nachweis.lizenz}</dd>
            </div>
            <div><dt>Bearbeitung</dt><dd>{nachweis.bearbeitung}</dd></div>
          </dl>
        )}
      </div>
    </span>
  )
}
