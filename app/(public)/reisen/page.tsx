// app/(public)/reisen/page.tsx
//
// „Meine Reisen" – für Gäste und für Konten dieselbe Adresse.
//
// Der Unterschied entsteht auf dem Server: `auth.getUser()` fragt den
// Auth-Server und prüft das Token. `auth.getSession()` würde nur den Cookie
// wiedergeben; wer serverseitig entscheidet, welche Daten er lädt, darf sich
// darauf nicht stützen.
// Angemeldet wird eine begrenzte Seite der Kontoreisen geladen – durch RLS
// bereits auf das eigene Konto beschränkt, ohne einen Filter im Code. Dazu die
// Brücke, die einen Entwurf aus dem Browser übernimmt.
//
// `dynamic = 'force-dynamic'`, weil die Seite von der Sitzung abhängt. Ohne die
// Angabe könnte Next die Antwort eines Kontos an das nächste ausliefern.

import type { Metadata } from 'next'

import { NICHT_INDEXIEREN } from '@/lib/seo/index-grenze'
import { leseOptionalRequestParam, type PageRequestParam } from '@/lib/next/request-api'
import { einstiegSitzungLesen } from '@/lib/trips/einstieg-sitzung'
import EinstiegHinweis from '@/components/trips/EinstiegHinweis'
import { MEINE_REISEN_HAUPT, MEINE_REISEN_INNEN } from '@/lib/trips/my-trips-premium-hub-ux-1'
import type { SammlungSuchparameter } from '@/lib/trips/reisen-sammlung-abfrage'
import { reisenSammlungAusParametern } from '@/lib/trips/reisen-sammlung-daten'
import AccountNavigation from '@/components/account/AccountNavigation'
import GastReisen from '@/components/trips/GastReisen'
import GastreiseBruecke from '@/components/trips/GastreiseBruecke'
import KontoReisenAnsicht from '@/components/trips/KontoReisenAnsicht'
import { Seitenkopf } from '@/components/ui/seitenkopf'

export const metadata: Metadata = {
  title: 'Meine Reisen',
  description: 'Öffne und bearbeite deine Jetnity-Reisen.',
  robots: NICHT_INDEXIEREN,
}

export const dynamic = 'force-dynamic'

export default async function ReisenSeite({
  searchParams,
}: {
  searchParams?: PageRequestParam<SammlungSuchparameter>
}) {
  const sitzung = await einstiegSitzungLesen()
  const angemeldet = sitzung === 'konto'
  const parameter = (await leseOptionalRequestParam(searchParams)) ?? {}

  // Dieselbe serverseitige Auth-Aussage steuert Daten und die gemeinsame
  // Account-Leiste. Gäste bleiben auf der öffentlichen Route ohne Konto-Nav.

  return (
    <>
      {angemeldet ? <AccountNavigation /> : null}
      <main className={MEINE_REISEN_HAUPT}>
        <div className={MEINE_REISEN_INNEN}>
          {angemeldet ? <KontoReisen parameter={parameter} /> : (
            <>
              <Seitenkopf titel="Meine Reisen" className="mb-8" />
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
                {sitzung === 'unbekannt' ? (
                  <EinstiegHinweis titel="Deine Reisen lassen sich gerade nicht öffnen">
                    Deine Anmeldung konnte nicht geprüft werden. Bitte versuche es noch einmal.
                  </EinstiegHinweis>
                ) : (
                  <>
                    {sitzung === 'konfiguration_fehlt' && (
                      <EinstiegHinweis titel="Reisen in deinem Konto sind gerade nicht erreichbar">
                        Hier siehst du, was auf diesem Gerät gespeichert ist.
                      </EinstiegHinweis>
                    )}
                    <GastReisen nurLokal={sitzung === 'konfiguration_fehlt'} />
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </>
  )
}

async function KontoReisen({ parameter }: { parameter: SammlungSuchparameter }) {
  // Ein Fehler darf nicht wie eine leere Liste aussehen: `ergebnis.problem` geht als eigener Zustand mit.
  // „Du hast noch keine Reise" nach einem Datenbankausfall sähe aus wie Datenverlust.
  const ergebnis = await reisenSammlungAusParametern(parameter)
  return (
    <KontoReisenAnsicht ergebnis={ergebnis}>
      <GastreiseBruecke />
    </KontoReisenAnsicht>
  )
}
