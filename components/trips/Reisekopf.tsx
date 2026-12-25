'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { CalendarDays, ChevronDown, ShieldCheck, Users } from 'lucide-react'

import { useGeraetekalendertag } from '@/components/account/account-home-export-1/useGeraetekalendertag'
import { useStadtbild } from '@/components/trips/organisieren/Stadtbild'
import { BildnachweisKnopf } from '@/components/ui/bildnachweis'
import { useFotoBild } from '@/components/ui/fotobild'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { kopfbildEtappe, reisephaseAbleiten } from '@/lib/trips/reisephase'
import { ortKurz, reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import type { UebersichtAbleitung } from '@/lib/trips/uebersicht'
import type { WorkspaceAnsicht } from '@/lib/trips/workspace-mode'
import type { Trip, TripSource } from '@/types/trips'

/** «Zürich → Panama → Kolumbien → Peru». Nur, wenn der Weg mehr sagt als der Titel. */
function wegAus(reise: Trip): string | null {
  const orte = [...reise.stages].sort((a, b) => a.position - b.position).map((etappe) => gespeicherteEtappeAnzeigen(etappe)).filter(Boolean)
  const weg = [...(reise.origin ? [ortKurz(reise.origin, reise.originPlaceId)] : []), ...orte]
  return weg.length > 1 ? weg.join(' → ') : null
}

/**
 * Gemeinsamer Reisekopf für Übersicht, Reiseplan, Organisieren, Vorbereitung und Einreise.
 * Alles hier ist aus echten Reisedaten abgeleitet; es gibt keine gespeicherte Phase,
 * kein erfundenes Wetter und kein Budget. Das Bild ist das Unsplash-Foto der belegten Etappe
 * von «Heute laut Plan», nur mit seinem Nachweis im ⓘ; bei unklarer Zuordnung, ohne Foto oder
 * bei einem Ausfall von Unsplash bleibt es das neutrale Jetnity-Motiv.
 */
export default function Reisekopf({
  reise,
  quelle,
  uebersicht,
  ansicht,
  uebersichtAktiv,
  aktion,
  kopfzeile,
  reiseoptionen,
}: {
  reise: Trip
  quelle: TripSource
  uebersicht: UebersichtAbleitung
  ansicht: WorkspaceAnsicht
  uebersichtAktiv: boolean
  /** «Reise ändern»: öffnet und schliesst den bestehenden Änderungsweg. */
  aktion?: ReactNode
  /** Speicherfehler. Solange einer ansteht, steht er anstelle der Speichernotiz. */
  kopfzeile?: ReactNode
  reiseoptionen?: ReactNode
}) {
  const gast = quelle === 'guest'
  const heute = useGeraetekalendertag()
  const phase = reisephaseAbleiten(reise, heute)
  const stadtbild = useStadtbild(kopfbildEtappe(reise, phase))
  const foto = stadtbild.photo
  const { knoten, onLoad, onError } = useFotoBild(foto, stadtbild.src)

  const uebersichtKopf = ansicht === 'uebersicht'
  const weg = uebersichtKopf ? wegAus(reise) : null

  return (
    <section
      data-workspace-identity
      data-workspace-kopf={ansicht}
      data-kopf-dichte={uebersichtKopf ? 'voll' : 'kompakt'}
      data-reisephase={phase.art}
      data-save-truth={gast ? 'device' : 'account'}
      className="reisekopf"
    >
      <span className="reisekopf-grund" aria-hidden={foto ? undefined : 'true'}>
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={knoten}
            src={stadtbild.src!}
            alt={stadtbild.alt}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={onLoad}
            onError={onError}
          />
        ) : <Ortsmotiv />}
      </span>
      <div className="reisekopf-zeile">
        <div className="reisekopf-inhalt">
          <p className="reisekopf-phase" data-reisephase-text={phase.art}>{phase.kopfzeile}</p>
          <h1
            tabIndex={-1}
            data-workspace-modus-heading={uebersichtAktiv ? '' : undefined}
            className="text-display outline-none"
          >
            {reiseTitelAnzeigen(reise)}
          </h1>
          {phase.heute ? <p className="reisekopf-heute">{phase.heute}</p> : null}
          {weg ? <p className="reisekopf-route">{weg}</p> : null}
          <dl className="reisekopf-meta text-meta">
            <div><CalendarDays aria-hidden="true" /><dt className="sr-only">Zeitraum</dt><dd>{reisezeitraumAnzeigen(reise.startDate, reise.endDate) ?? 'Zeitraum noch offen'}</dd></div>
            <div>
              <Users aria-hidden="true" />
              <dt className="sr-only">Reisende</dt>
              <dd>{uebersicht.personen.anzahl === null ? uebersicht.personen.text : uebersicht.personen.anzahl === 1 ? '1 Person' : `${uebersicht.personen.anzahl} Personen`}</dd>
            </div>
          </dl>
          {kopfzeile ? (
            <div className="reisekopf-meldung">{kopfzeile}</div>
          ) : (
            <p className={uebersichtKopf ? 'reisekopf-speicher text-meta' : 'sr-only'} data-reisekopf-speicher>
              <ShieldCheck aria-hidden="true" />
              {gast ? 'Nur auf diesem Gerät gespeichert' : 'Im Konto gespeichert'}
            </p>
          )}
        </div>
        {aktion || (uebersichtKopf && reiseoptionen) ? (
          <div className="reisekopf-aktionen">
            {aktion}
            {uebersichtKopf && reiseoptionen ? <Reiseoptionen>{reiseoptionen}</Reiseoptionen> : null}
          </div>
        ) : null}
      </div>
      {foto ? <BildnachweisKnopf key={foto.src} foto={foto} ecke="oben-rechts" /> : null}
    </section>
  )
}

/** Klappt auf und schliesst mit Escape oder einem Tipp daneben, wie jedes andere Menü. */
function Reiseoptionen({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const daneben = (ereignis: PointerEvent) => {
      const feld = ref.current
      if (feld?.open && ereignis.target instanceof Node && !feld.contains(ereignis.target) && !document.querySelector('dialog[open]')) feld.open = false
    }
    document.addEventListener('pointerdown', daneben)
    return () => document.removeEventListener('pointerdown', daneben)
  }, [])
  return (
    <details
      ref={ref}
      data-reiseoptionen
      className="reiseoptionen"
      onKeyDown={(ereignis) => {
        if (ereignis.key !== 'Escape' || !ref.current?.open) return
        ereignis.stopPropagation()
        ref.current.open = false
        ref.current.querySelector('summary')?.focus()
      }}
    >
      <summary className="reiseoptionen-knopf">Reiseoptionen<ChevronDown aria-hidden="true" /></summary>
      <div className="reiseoptionen-feld">{children}</div>
    </details>
  )
}
