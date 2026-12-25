// app/(public)/reisen/[tripId]/page.tsx
//
// Eine Reise – im Konto oder im Browser.
//
// Die Kennung entscheidet, wo nachgesehen wird: Eine Reise im Konto trägt die
// UUID der Datenbank, eine Gastreise `trip-<uuid>`. Ohne diese Unterscheidung
// ginge jede Gastkennung als Abfrage an PostgREST und käme als
// `22P02 invalid input syntax for type uuid` zurück – ein Fehler, wo eine
// Zuordnung gemeint ist.
//
// Eine UUID, die es im Konto nicht gibt, ist eine 404. Ob sie nicht existiert
// oder jemand anderem gehört, bleibt offen: Wer eine fremde Kennung errät, soll
// nicht erfahren, dass sie existiert. RLS liefert in beiden Fällen null Zeilen,
// und diese Seite macht daraus dieselbe Antwort.

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { CloudOff } from 'lucide-react'

import { leseRequestParam, type PageRequestParam } from '@/lib/next/request-api'
import { NICHT_INDEXIEREN } from '@/lib/seo/index-grenze'
import { createServerComponentClient } from '@/lib/supabase/server'
import { istKontoKennung, reiseLaden } from '@/lib/trips/daten'
import { registryLaden } from '@/lib/traveller/account-registry-daten'
import { registryTripAnzeigenAus } from '@/lib/traveller/account-registry-trip'
import { tripOfficialEvaluationsAuswerten } from '@/lib/readiness/trip-official-evaluations-server'
import { applicationPilotAvailable } from '@/lib/readiness/official-truth-ch-de-application-pilot-1/availability-server'
import { acceptedStoreAvailable } from '@/lib/readiness/official-truth-accepted-store-trip-integration-1/binding-server'
import GastArbeitsbereich from '@/components/trips/GastArbeitsbereich'
import KontoArbeitsbereich from '@/components/trips/KontoArbeitsbereich'
import { Statuskarte, statusAktionHaupt, statusAktionNeben } from '@/components/ui/statuskarte'

export const metadata: Metadata = {
  title: 'Reiseübersicht',
  description: 'Plane deine Reise übersichtlich mit Jetnity.',
  robots: NICHT_INDEXIEREN,
}

export const dynamic = 'force-dynamic'

/** Next.js liest nur ein Literal. Muss den Sol-Lauf plus Terra-Fallback tragen. */
export const maxDuration = 300

type ReiseSeiteProps = {
  params: PageRequestParam<{ tripId: string }>
}

export default async function ReiseSeite({ params }: ReiseSeiteProps) {
  const { tripId } = await leseRequestParam(params)
  // Eine Gastkennung bleibt eine Gastkennung, auch in einer angemeldeten
  // Sitzung: Der Entwurf liegt im Browser, und die Brücke auf /reisen holt ihn
  // ins Konto. Ihn hier stillschweigend gegen eine Reise im Konto zu tauschen
  // wäre ein Rätsel für alle, die die Adresse gespeichert haben.
  if (!istKontoKennung(tripId)) {
    return <GastArbeitsbereich tripId={tripId} />
  }

  const supabase = await createServerComponentClient()
  // A failed/temporary Auth read is NOT evidence that an account UUID is a
  // local guest draft. A refresh after a successful save must never show the
  // "guest trip missing" empty state for an existing account trip.
  let kontoBestaetigt = false
  try {
    const { data, error } = await supabase.auth.getUser()
    kontoBestaetigt = !error && Boolean(data.user)
  } catch {
    // Unknown session remains unknown, never silently interpreted as guest.
  }

  // Explicit, reversible fallback: no account graph fetch, no guest fallback,
  // no "no trip" claim and no additional Auth/2FA state change.
  if (!kontoBestaetigt) {
    return (
      <main data-konto-reise-zugriff="nicht-bestaetigt" className="px-4 py-14 sm:px-6 sm:py-20">
        <Statuskarte
          symbol={CloudOff}
          titel="Deine Reise lässt sich gerade nicht öffnen"
          aktionen={
            <>
              <Link href={`/reisen/${tripId}`} className={statusAktionHaupt}>Erneut versuchen</Link>
              <Link href={`/login?next=${encodeURIComponent(`/reisen/${tripId}`)}`} className={statusAktionNeben}>Zur Anmeldung</Link>
            </>
          }
        >
          <p>Deine Anmeldung konnte nicht bestätigt werden. An der gespeicherten Reise ändert das nichts.</p>
        </Statuskarte>
      </main>
    )
  }

  const { zeilen, problem } = await reiseLaden(tripId)

  if (problem) {
    return (
      <main className="px-4 py-14 sm:px-6 sm:py-20">
        <Statuskarte
          symbol={CloudOff}
          ton="fehler"
          titel="Deine Reise konnte nicht geladen werden"
          aktionen={
            <>
              <Link href={`/reisen/${tripId}`} className={statusAktionHaupt}>Erneut versuchen</Link>
              <Link href="/reisen" className={statusAktionNeben}>Meine Reisen</Link>
            </>
          }
        >
          <p>
            {problem.status === 503
              ? 'Jetnity erreicht die Datenbank gerade nicht. Deine Reise ist weiterhin gespeichert.'
              : 'Das ist ein Fehler bei Jetnity, nicht in deiner Reise.'}
          </p>
        </Statuskarte>
      </main>
    )
  }

  const reise = zeilen[0]
  if (!reise) notFound()

  const officialEvaluations = await tripOfficialEvaluationsAuswerten(reise)
  const registry = await registryLaden()

  return (
    <KontoArbeitsbereich
      reise={reise}
      officialEvaluations={officialEvaluations}
      officialPilotAvailable={applicationPilotAvailable()}
      officialStoreAvailable={acceptedStoreAvailable()}
      ohneTag={reise.ohneTag}
      registry={{
        problem: registry.problem,
        travellers: registry.zeilen ? registryTripAnzeigenAus(registry.zeilen) : null,
      }}
    />
  )
}
