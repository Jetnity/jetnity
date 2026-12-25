// app/(public)/planen/page.tsx
//
// Das Formular für eine neue Reise.
//
// Ob die Reise im Konto oder im Browser entsteht, entscheidet der Server:
// `auth.getUser()` prüft das Token beim Auth-Server. Die Antwort geht als
// `angemeldet` in beide Einstiege. Der Client selbst darf das nicht beantworten –
// er könnte es behaupten, und die Server Action würde ihn korrigieren, aber erst
// nach dem Absenden.
//
// Es gibt zwei Wege nebeneinander (DESIGN_SYSTEM.md 6.10): «Selbst planen» ist
// kostenlos, braucht kein Konto und ist die Vorgabe. «Jetnity Pro» macht aus einer
// Beschreibung einen Vorschlag. Ob das gerade geht, entscheidet `modellZustand()`
// auf dem Server; sonst sagt der Weg das und führt zu «Selbst planen» zurück.
//
// `zielIds` ist transienter Routeneinstieg. Fehlt eine Bestätigung, entsteht
// keine Teilroute und kein Erfolgspfad.

import type { Metadata } from 'next'

import { kiAboZustand } from '@/lib/abo/ki-anfrage'
import { lese } from '@/lib/api/datenbank-lesen'
import { leseOptionalRequestParam, type PageRequestParam } from '@/lib/next/request-api'
import { createServerComponentClient } from '@/lib/supabase/server'
import { einstiegSitzungLesen } from '@/lib/trips/einstieg-sitzung'
import { ORT_MELDUNG } from '@/lib/places/pruefen'
import { modellZustand } from '@/lib/modell/konfiguration'
import EinstiegHinweis from '@/components/trips/EinstiegHinweis'
import PlanenCreateGate from '@/components/trips/PlanenCreateGate'
import PlanenKopf from '@/components/trips/planen/PlanenKopf'
import {
  PlanenIdeeZiel,
  PlanenManuellZeiger,
  PlanenManuellZiel,
  PlanenWegWahl,
} from '@/components/trips/PlanenEinstiegNavigation'
import RouteZielHandoffFehler from '@/components/places/RouteZielHandoffFehler'
import Reiseidee from '@/components/trips/Reiseidee'
import TripPlanner from '@/components/trips/TripPlanner'
import { ORT_SPALTEN, ortAusZeile, type OrtZeile } from '@/lib/places/abbildung'
import { ortBestaetigen } from '@/lib/places/aktionen'
import { ortAnzeigeKontext } from '@/lib/places/suche'
import { ortAnzeigeName } from '@/lib/places/titel-name'
import { istOrtId, type Ort } from '@/lib/places/domain'
import {
  routeEinstiegAusParams,
  routeZieleBestaetigen,
} from '@/lib/places/route-einstieg'
import { planenRobots } from '@/lib/seo/index-grenze'
import { htmlRobots } from '@/lib/seo/oeffentliche-metadata'
import { kanonischeUrl } from '@/lib/seo/oeffentlicher-origin'
import { planenVorbelegung } from '@/lib/trips/create-entry'
import { GRENZEN } from '@/lib/trips/schema'
import { VORSCHLAG_GRENZEN } from '@/lib/reisevorschlag/schema'

type PlanenSearchParams = {
  idee?: string | string[]
  ziel?: string | string[]
  zielId?: string | string[]
  zielIds?: string | string[]
}

type PlanenSeiteProps = {
  searchParams?: PageRequestParam<PlanenSearchParams>
}

export async function generateMetadata({ searchParams }: PlanenSeiteProps): Promise<Metadata> {
  const params = await leseOptionalRequestParam(searchParams)
  const robots = planenRobots(params) ?? htmlRobots()
  // Next setzt bei generateMetadata ohne robots-Feld wieder index,follow.
  // Deshalb immer ein explizites Signal: Param-Varianten bleiben noindex,
  // die Basis folgt htmlRobots() und damit darfIndexieren.
  return {
    title: 'Reise planen',
    description: 'Erstelle deine Reise mit Jetnity.',
    alternates: { canonical: kanonischeUrl('/planen') },
    robots,
  }
}

export const dynamic = 'force-dynamic'

const SEITE =
  'min-h-screen pb-[max(3rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-8 sm:pb-[max(4rem,env(safe-area-inset-bottom))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pt-12'

/**
 * Sol 120 s plus Terra-Fallback. Next.js verlangt hier ein Literal;
 * dieselbe Zahl steht in `SEITEN_DAUER_S` (`lib/modell/konfiguration.ts`).
 */
export const maxDuration = 300

function ersterWert(wert?: string | string[]) {
  return Array.isArray(wert) ? wert[0] : wert
}

async function routeOrteLesen(ids: string[]): Promise<Ort[] | null> {
  const eindeutig = [...new Set(ids.filter((id) => istOrtId(id)))]
  if (eindeutig.length === 0) return []
  const client = await createServerComponentClient()
  const gelesen = await lese(() => client.from('places').select(ORT_SPALTEN).in('id', eindeutig))
  if (gelesen.problem) return null
  return gelesen.zeilen
    .map((zeile) => ortAusZeile(zeile as OrtZeile))
    .filter((ort): ort is Ort => ort !== null)
}

export default async function PlanenSeite({ searchParams }: PlanenSeiteProps) {
  const sitzung = await einstiegSitzungLesen()
  if (sitzung === 'unbekannt') {
    return (
      <main className={SEITE}>
        <div className="mx-auto grid w-full min-w-0 max-w-3xl gap-8">
          <PlanenKopf />
          <EinstiegHinweis titel="Die Planung lässt sich gerade nicht öffnen">
            Deine Anmeldung konnte nicht geprüft werden. Bitte versuche es noch einmal.
          </EinstiegHinweis>
        </div>
      </main>
    )
  }
  const nurLokal = sitzung === 'konfiguration_fehlt'
  const params = await leseOptionalRequestParam(searchParams)
  const angemeldet = sitzung === 'konto'
  const idee = ersterWert(params?.idee)
  const route = routeEinstiegAusParams(params)

  let handoffFehler: string | null = null
  let handoffWiederholen = false
  let bestaetigteRoute: Ort[] = []

  if (route.art === 'konflikt' || route.art === 'transport_ungueltig') {
    handoffFehler = route.meldung
  } else if (route.art === 'ok') {
    const bestand = nurLokal ? null : await routeOrteLesen(route.ids)
    const bestaetigt = routeZieleBestaetigen(route.ids, bestand)
    if (bestaetigt.art !== 'bestaetigt') {
      handoffFehler = bestaetigt.meldung
      handoffWiederholen = bestaetigt.art === 'ausfall'
    } else {
      bestaetigteRoute = bestaetigt.ziele
    }
  }

  const ziel = ersterWert(params?.ziel)
  const zielId = route.art === 'kein' ? ersterWert(params?.zielId) : undefined
  if (nurLokal && typeof zielId === 'string' && istOrtId(zielId)) {
    handoffFehler = ORT_MELDUNG.nichtErreichbar
    handoffWiederholen = true
  }
  const bestaetigt = !handoffFehler && typeof zielId === 'string' ? await ortBestaetigen(zielId, 'ziel') : null
  if (bestaetigt && !bestaetigt.ok) {
    handoffFehler = bestaetigt.meldung
    handoffWiederholen = bestaetigt.grund === 'ausfall'
  }
  const zielOrt = bestaetigteRoute[0] ?? (bestaetigt?.ok ? bestaetigt.wert : null)
  const weitereZiele = bestaetigteRoute.slice(1).map((ort) => ({
    id: ort.id,
    name: ort.name,
    description: ortAnzeigeKontext(ort),
    anzeige: ortAnzeigeName(ort),
  }))

  const vor = planenVorbelegung({
    zielId: zielOrt?.id ?? null,
    zielName: (zielOrt?.name ?? (route.art === 'kein' ? ziel : undefined))?.slice(0, GRENZEN.titel) ?? null,
    idee: idee?.slice(0, GRENZEN.reisewunsch) ?? null,
    weitereZiele,
  })

  // «Selbst planen» ist die Vorgabe. Nur wer mit einer Idee ohne Ziel kommt, startet bei «Jetnity Pro»;
  // mit Ziel ist es dort schon eingetragen und die Idee steht unter «Wünsche».
  const proVerfuegbar = modellZustand().aktiv
  const startWeg = proVerfuegbar && vor.idee && !vor.destination && vor.weitereZiele.length === 0 ? 'idee' : 'manuell'

  const routenHinweis = handoffFehler && (
    <RouteZielHandoffFehler meldung={handoffFehler} wiederholen={handoffWiederholen} />
  )
  const formular = (
    <TripPlanner
      angemeldet={angemeldet}
      nurLokal={nurLokal}
      initialDestination={vor.destination}
      initialDestinationId={vor.destinationId}
      initialDestinationAnzeige={zielOrt ? ortAnzeigeName(zielOrt) : undefined}
      initialDestinationDescription={zielOrt ? ortAnzeigeKontext(zielOrt) : undefined}
      initialIdea={vor.idee}
      initialWeitereZiele={vor.weitereZiele}
    />
  )

  return (
    <main className={SEITE}>
      <div className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-[minmax(0,1fr)] gap-6 sm:gap-8">
        <PlanenCreateGate angemeldet={angemeldet} nurLokal={nurLokal}>
          <PlanenKopf />
          {routenHinweis || (nurLokal ? (
            <>
              <EinstiegHinweis titel="Neue Reisen lassen sich gerade nicht speichern">
                Reisen auf diesem Gerät findest du weiterhin unter «Meine Reisen».
              </EinstiegHinweis>
              {formular}
            </>
          ) : (
            <PlanenWegWahl start={startWeg}>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 sm:gap-6">
                <PlanenManuellZeiger angemeldet={angemeldet} proVerfuegbar={proVerfuegbar} />
                <PlanenManuellZiel>
                  {formular}
                </PlanenManuellZiel>
                <PlanenIdeeZiel verfuegbar={proVerfuegbar}>
                  <Reiseidee
                    angemeldet={angemeldet}
                    kontoNoetig={kiAboZustand(process.env.JETNITY_KI_ABO) === 'AKTIV'}
                    initialIdee={idee?.slice(0, VORSCHLAG_GRENZEN.freitextMaximum) ?? ''}
                  />
                </PlanenIdeeZiel>
              </div>
            </PlanenWegWahl>
          ))}
        </PlanenCreateGate>
      </div>
    </main>
  )
}
