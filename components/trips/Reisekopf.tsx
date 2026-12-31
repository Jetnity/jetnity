'use client'

import type { ReactNode } from 'react'
import { CalendarDays, ShieldCheck, Users } from 'lucide-react'

import { useGeraetekalendertag } from '@/components/account/account-home-export-1/useGeraetekalendertag'
import { useStadtbild } from '@/components/trips/organisieren/Stadtbild'
import { BildnachweisKnopf } from '@/components/ui/bildnachweis'
import { useFotoBild } from '@/components/ui/fotobild'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { kopfbildEtappe, reisephaseAbleiten } from '@/lib/trips/reisephase'
import { reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import type { UebersichtAbleitung } from '@/lib/trips/uebersicht'
import type { WorkspaceAnsicht } from '@/lib/trips/workspace-mode'
import type { Trip, TripSource } from '@/types/trips'

/**
 * Reisekopf von «Organisieren». Übersicht und Reiseplan haben die `ReiseTitelflaeche`.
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
  aktion,
  kopfzeile,
}: {
  reise: Trip
  quelle: TripSource
  uebersicht: UebersichtAbleitung
  ansicht: WorkspaceAnsicht
  /** «Reise ändern»: öffnet und schliesst den bestehenden Änderungsweg. */
  aktion?: ReactNode
  /** Speicherfehler. Solange einer ansteht, steht er anstelle der Speichernotiz. */
  kopfzeile?: ReactNode
}) {
  const gast = quelle === 'guest'
  const heute = useGeraetekalendertag()
  const phase = reisephaseAbleiten(reise, heute)
  const stadtbild = useStadtbild(kopfbildEtappe(reise, phase))
  const foto = stadtbild.photo
  const { knoten, onLoad, onError } = useFotoBild(foto, stadtbild.src)

  return (
    <section
      data-workspace-identity
      data-workspace-kopf={ansicht}
      data-kopf-dichte="kompakt"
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
          <h1 tabIndex={-1} className="text-display outline-none">{reiseTitelAnzeigen(reise)}</h1>
          {phase.heute ? <p className="reisekopf-heute">{phase.heute}</p> : null}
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
            <p className="sr-only" data-reisekopf-speicher>
              <ShieldCheck aria-hidden="true" />
              {gast ? 'Nur auf diesem Gerät gespeichert' : 'Im Konto gespeichert'}
            </p>
          )}
        </div>
        {aktion ? <div className="reisekopf-aktionen">{aktion}</div> : null}
      </div>
      {foto ? <BildnachweisKnopf key={foto.src} foto={foto} ecke="oben-rechts" /> : null}
    </section>
  )
}
