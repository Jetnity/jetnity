import 'server-only'

import { connection } from 'next/server'

import type { UnsplashFoto } from '@/lib/travel-images/foto'
import { ortFuerFotoLesen } from '@/lib/travel-images/ort-lesen'
import { unsplashOrtsfoto, unsplashVorgesehen, type OrtsfotoOptionen, type UnsplashUmgebung } from '@/lib/travel-images/unsplash'

// Unsplash-Fotos für die öffentlichen Seiten (Startseite, Entdecken), auf dem Server beim Aufbau der Seite.
//
// Dieselben Regeln wie im Arbeitsbereich, weil es derselbe Weg ist (`unsplashOrtsfoto`): belegter Ort aus der
// Datenbank, Plausibilitätsprüfung, Zwischenspeicher von 24 Stunden je Ort, Gesamtbudget, Meldung des gezeigten Fotos
// an Unsplash, Schlüssel nur auf dem Server. Die Orte sind die der Reiseideen im Code, nie eine Eingabe.
//
// Ohne vorgesehenen Zugang (Production, kein Schlüssel) tut diese Datei nichts und lässt die Seite statisch; die Seite zeigt dann
// das neutrale Jetnity-Motiv als stillen Rückfall (ohne Abzeichen, ohne ⓘ). Mit Zugang wartet die Seite höchstens `frist` Millisekunden
// auf die Fotos: was bis dahin da ist, wird gezeigt, der Rest bleibt das neutrale Motiv. Die Suche läuft weiter und füllt den
// Zwischenspeicher, sodass der nächste Aufruf das Foto hat. Ein Ausfall von Unsplash macht nie eine Seite leer.

/**
 * Die Orte der Reiseideen mit ihrem Land (ISO 3166-1). Der Schlüssel ist die GeoNames-Kennung des Ortes (`zielId`).
 * Ein Test hält die Tabelle deckungsgleich mit `INSPIRATION_ZIELE` und mit dem Land der Reiseidee.
 */
export const SEITENORTE: Readonly<Record<string, string>> = {
  'geonames:1650535': 'ID',
  'geonames:2267057': 'PT',
  'geonames:2657928': 'CH',
  'geonames:2759794': 'NL',
}

export type SeitenAnfrage = {
  /** Schlüssel, unter dem die Seite das Foto wiederfindet. */
  schluessel: string
  /** GeoNames-Kennung des Ortes; muss in `SEITENORTE` stehen, sonst gibt es kein Foto. */
  place: string
  /** Welches der geeigneten Fotos des Ortes (0 = erstes); eine zweite Stelle derselben Seite nimmt ein anderes. */
  nr?: number
}

const FRIST_MS = 2000

export type SeitenOptionen = {
  frist?: number
  /** Markiert die Seite als dynamisch; ausserhalb einer Anfrage (Tests) ersetzbar. */
  dynamisch?: () => Promise<unknown>
  lesen?: OrtsfotoOptionen['lesen']
  umgebung?: UnsplashUmgebung
}

/** Die verfügbaren Fotos, je Anfrage-Schlüssel. Wirft nie; eine fehlende Anfrage heisst: dort bleibt das neutrale Motiv. */
export async function seitenfotos(anfragen: readonly SeitenAnfrage[], optionen: SeitenOptionen = {}): Promise<ReadonlyMap<string, UnsplashFoto>> {
  const gefunden = new Map<string, UnsplashFoto>()
  if (!unsplashVorgesehen(optionen.umgebung)) return gefunden
  // Mit Zugang hängt die Seite von der Laufzeit ab (Zwischenspeicher, Anbieter, gemeinsames Budget): sie wird nicht vorab
  // gebaut. Ob das Stundenbudget eine Suche erlaubt, entscheidet erst `unsplashOrtsfoto`, fail-closed zum neutralen Motiv.
  await (optionen.dynamisch ?? connection)()

  const laeufe = anfragen.flatMap((anfrage) => {
    const land = Object.hasOwn(SEITENORTE, anfrage.place) ? SEITENORTE[anfrage.place] : undefined
    if (!land) return []
    return [
      unsplashOrtsfoto(anfrage.place, land, { lesen: optionen.lesen ?? ortFuerFotoLesen, nr: anfrage.nr, umgebung: optionen.umgebung })
        .then((ergebnis) => {
          if (ergebnis.art === 'foto') gefunden.set(anfrage.schluessel, ergebnis.foto)
        })
        .catch(() => undefined),
    ]
  })

  let uhr: ReturnType<typeof setTimeout> | undefined
  await Promise.race([Promise.all(laeufe), new Promise<void>((fertig) => { uhr = setTimeout(fertig, optionen.frist ?? FRIST_MS) })])
  clearTimeout(uhr)
  return new Map(gefunden)
}
