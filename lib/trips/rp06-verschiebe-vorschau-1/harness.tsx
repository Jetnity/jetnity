import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { EintragAktionen } from '@/components/trips/TripWorkspaceDetail'
import TripWorkspacePlan, { type PlanAktionen } from '@/components/trips/TripWorkspacePlan'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { allePlanpunkte, punktAendern, type PlanAenderung } from '@/lib/trips/trip-plan-integrated/manual'
import type { TripItem } from '@/types/trips'

function beispiel() {
  const reise = aufenthaltFixture()
  const punkt = n12Punkt({ id: 'rundgang', title: 'Altstadt zu Fuss', kind: 'activity', stageId: 'stage-b',
    dayId: 'day-2', startsOn: '2026-12-10', startsAt: '10:00', endsAt: '12:00' })
  reise.days[1]!.items.push(punkt)
  reise.days[2]!.items.push({ ...punkt, id: 'museum', title: 'Stadtmuseum', dayId: 'day-3',
    startsOn: '2026-12-11', startsAt: '11:15', endsAt: '13:00' })
  reise.ohneTag.push(n12Punkt({ id: 'frei', title: 'Spaziergang', kind: 'note' }))
  return reise
}

function Pruefplan({ fall }: { fall: string }) {
  const [reise, setReise] = useState(() => {
    const start = beispiel()
    const hotel = start.days[1]!.items[0]!
    if (fall === 'buchung') Object.assign(hotel, { bookingStatus: 'booked', bookingSource: 'user' })
    if (fall === 'flug') Object.assign(hotel, { kind: 'flight', title: 'Flug nach Split' })
    return start
  })
  const [tag, setTag] = useState('day-2')
  const aktionen = useRef<PlanAktionen>(null)
  const [aufrufe, setAufrufe] = useState<PlanAenderung[]>([])
  const [original] = useState(() => JSON.stringify(reise))
  const detail = fall === 'frei' ? reise.ohneTag[0] : fall === 'flug' ? allePlanpunkte(reise).find(p => p.id === 'stay') : null
  const bearbeiten = async (punkt: TripItem, aenderung: PlanAenderung) => {
    setAufrufe(alt => [...alt, aenderung])
    if (fall === 'fehler') return 'Speichern fehlgeschlagen.'
    setReise(punktAendern(reise, punkt, aenderung))
    return null
  }

  return (
    <main className="workspace-content mx-auto min-w-0 max-w-3xl p-3">
      <div hidden id="protokoll">{JSON.stringify({ aufrufe, unveraendert: original === JSON.stringify(reise), punkte: allePlanpunkte(reise) })}</div>
      {detail ? (
        <>
          <h1>{detail.title}</h1>
          <EintragAktionen reise={reise} punkt={detail} sucheOffen={false} onSuche={() => {}} onLoeschen={() => {}}
            onVerschieben={(punkt, dayId) => aktionen.current!.verschieben(punkt, dayId)} />
        </>
      ) : null}
      <div hidden={Boolean(detail)}>
        <TripWorkspacePlan aktionen={aktionen} reise={reise} ohneTag={reise.ohneTag} kanonischerTagId={tag} onTagWechseln={setTag}
          onPunktAnlegen={async () => null} onPunktEntfernen={async () => null} onPunktBearbeiten={bearbeiten} />
      </div>
    </main>
  )
}

export function pruefen(root: HTMLElement, fall: string) {
  Object.defineProperty(window, 'PrivacyBee', { value: {
    hasExplicitConsent: () => true,
    getConsent: (art: string) => ['SECURITY_STORAGE', 'FUNCTIONALITY_STORAGE'].includes(art),
    getAllConsents: () => ({ SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true, AD_STORAGE: false,
      AD_USER_DATA: false, AD_PERSONALIZATION: false, ANALYTICS_STORAGE: false, PERSONALIZATION_STORAGE: false }),
  } })
  createRoot(root).render(<Pruefplan fall={fall} />)
}

if (typeof document !== 'undefined') {
  const root = document.getElementById('root')
  if (root) pruefen(root, root.dataset.fall ?? '')
}
