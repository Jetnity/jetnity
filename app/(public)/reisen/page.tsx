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
import MyTripsCollection from '@/components/trips/MyTripsCollection'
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
          <Seitenkopf titel="Meine Reisen" className="mb-6">
            {angemeldet
              ? 'In deinem Konto gespeichert und auf allen deinen Geräten sichtbar.'
              : sitzung === 'gast' ? 'Ohne Konto bleibt deine Reise in diesem Browser. Mit einem Konto siehst du sie auf allen Geräten.' : undefined}
          </Seitenkopf>

          {sitzung === 'unbekannt' ? (
            <EinstiegHinweis titel="Deine Sitzung konnte nicht geprüft werden.">
              Bitte versuche es erneut, um deine Reisen anzuzeigen.
            </EinstiegHinweis>
          ) : angemeldet ? <KontoReisen parameter={parameter} /> : (
            <div className="grid min-w-0 gap-6">
              {sitzung === 'konfiguration_fehlt' && (
                <EinstiegHinweis titel="Reisen auf diesem Gerät">
                  Hier siehst du deine lokal gespeicherten Reisen. Kontoreisen sind derzeit nicht verfügbar.
                </EinstiegHinweis>
              )}
              <GastReisen nurLokal={sitzung === 'konfiguration_fehlt'} />
            </div>
          )}
        </div>
      </main>
    </>
  )
}

async function KontoReisen({ parameter }: { parameter: SammlungSuchparameter }) {
  const ergebnis = await reisenSammlungAusParametern(parameter)
  const problem = ergebnis.problem
  const fehlerTitel = 'Deine Reisen konnten nicht geladen werden.'
  const leerTitel = 'Noch keine Reise in deinem Konto.'
  let fehlerHinweis = ''

  // Ein Fehler darf nicht wie eine leere Liste aussehen: „Du hast noch keine
  // Reise" nach einem Datenbankausfall ist die falsche Auskunft mit den
  // grössten Folgen – sie sieht aus wie Datenverlust.
  if (problem) {
    fehlerHinweis =
      problem.status === 503
        ? 'Die Datenbank war gerade nicht erreichbar. Bitte versuche diese Ansicht erneut.'
        : 'Das ist ein Fehler auf unserer Seite, nicht in deinen Daten. Bitte versuche diese Ansicht erneut.'
  }

  return (
    <>
      <GastreiseBruecke />
      <MyTripsCollection
        ergebnis={ergebnis}
        fehlerTitel={fehlerTitel}
        leerTitel={leerTitel}
        fehlerHinweis={fehlerHinweis}
      />
    </>
  )
}
