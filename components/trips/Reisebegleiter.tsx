'use client'

// components/trips/Reisebegleiter.tsx
//
// Die eine Assistant-Fläche im Reise-Arbeitsbereich.
//
// Kein schwebender Chat auf der ganzen Seite, kein neuer Hauptbereich, kein
// Verlauf: ein Feld, eine Frage, eine Auskunft. Der Reisebegleiter ist ein
// Werkzeug in der Reise und keine zweite Oberfläche daneben.
//
// Drei Zustände:
//
//   · `fragen` – das Feld
//   · `laeuft` – der Aufruf, das Feld bleibt sichtbar
//   · `auskunft` – ausgewählte Jetnity-Aussagen in drei Gruppen (was feststeht,
//     was offen ist, mögliche nächste Schritte), dazu die amtliche Lage und der
//     Jetnity-Stand der Bezüge
//
// **Jeden Satz auf dieser Fläche schreibt Jetnity.** Das Modell hat nur
// gewählt, welche Aussagen erscheinen und in welcher Reihenfolge; die Texte
// stehen in `lib/reisebegleiter/befunde.ts` und
// `lib/reisebegleiter/aussagen.ts`. Die Kopie unten sagt das auch so – eine
// Ladezeile, die „formuliert" verspricht, wäre eine Aussage über die Herkunft
// des Textes und damit falsch.
//
// Nichts läuft beim Mounten. Ein bezahlter Aufruf entsteht nur durch Absenden;
// die Fläche selbst kostet nichts. Sie löst auch keine Provider- oder
// Preisanfrage aus – es gibt hier keine.
//
// Auch der Zustand eines Bezugs kommt aus `lib/reisebegleiter/nutzlast.ts` und
// nicht aus dem Modell. Was unter „Jetnity-Stand" steht, hat das Modell nicht
// geschrieben und kann es nicht verfälschen.

import * as React from 'react'
import { AlertTriangle, CircleHelp, Compass } from 'lucide-react'

import Begleiterfortschritt from '@/components/trips/Begleiterfortschritt'
import { begleiterFragen } from '@/lib/reisebegleiter/aktionen'
import type { Begleiterauskunft } from '@/lib/reisebegleiter/erzeugen'
import { BEGLEITER_GRENZEN } from '@/lib/reisebegleiter/schema'
import { datumMitJahr } from '@/lib/trips/datum-anzeige'
import { cn } from '@/lib/utils'
import type { Trip } from '@/types/trips'

type ReisebegleiterProps = {
  reise: Trip
  /**
   * Nur für interne Audits: startet mit einer bereits vorliegenden Auskunft,
   * damit die Darstellung ohne bezahlten Aufruf prüfbar ist. Dieselbe Bauart
   * wie `anfangsBereich` in `TripWorkspace`. Der Produktweg lässt den
   * Parameter weg; er kann keinen Aufruf auslösen.
   */
  anfangsAuskunft?: Begleiterauskunft | null
}

const BEISPIELE = [
  { kurz: 'Was ist noch offen?', text: 'Was ist bei dieser Reise noch offen?' },
  { kurz: 'Reisedokumente', text: 'Was sollte ich bei den Reisedokumenten für diese Reise prüfen?' },
  { kurz: 'Reisezeit', text: 'Passt der Zeitraum zu den Zielen dieser Reise?' },
  { kurz: 'Ziele', text: 'Ist die Aufteilung der Ziele sinnvoll?' },
]

const ART_TITEL: Record<Begleiterauskunft['bezuege'][number]['art'], string> = {
  etappe: 'Ziel',
  reisende: 'Reisende',
  official: 'Offizielle Anforderung',
  safety: 'Sicherheitslage',
  seasonal: 'Reisezeit',
}

/** Gespeicherte Kalendertage lesbar zeigen; der Text der Lage bleibt sonst unverändert. */
function lageLesbar(text: string): string {
  return text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (tag) => datumMitJahr(tag) ?? tag)
}

export default function Reisebegleiter({ reise, anfangsAuskunft }: ReisebegleiterProps) {
  const [frage, setFrage] = React.useState('')
  const [auskunft, setAuskunft] = React.useState<Begleiterauskunft | null>(anfangsAuskunft ?? null)
  const [meldung, setMeldung] = React.useState('')
  const [laeuft, setLaeuft] = React.useState(false)

  const anlauf = React.useRef(0)

  const fragen = async (ereignis: React.FormEvent<HTMLFormElement>) => {
    ereignis.preventDefault()
    if (laeuft) return

    setMeldung('')
    setAuskunft(null)
    setLaeuft(true)

    const eigener = ++anlauf.current
    let ergebnis: Awaited<ReturnType<typeof begleiterFragen>>
    try {
      ergebnis = await begleiterFragen({ tripId: reise.id, frage })
    } catch {
      if (eigener === anlauf.current) {
        setLaeuft(false)
        setMeldung('Die Auskunft konnte gerade nicht erstellt werden. Bitte versuche es später erneut.')
      }
      return
    }

    // Eine ältere Antwort darf eine neuere nicht überschreiben. Ohne diese
    // Prüfung entscheidet die Reihenfolge der Netzantworten, was am Ende steht.
    if (eigener !== anlauf.current) return

    setLaeuft(false)

    if (!ergebnis.ok) {
      setMeldung(ergebnis.meldung)
      return
    }

    setAuskunft(ergebnis.auskunft)
  }

  // Die drei Gruppen der Anzeige. Die Rolle steht im Katalog, nicht in der
  // Modellantwort – das Modell hat nur gewählt, welche Aussagen erscheinen.
  const befunde = auskunft?.befunde ?? []
  const stand = befunde.filter((eintrag) => eintrag.rolle === 'stand')
  const offen = befunde.filter((eintrag) => eintrag.rolle === 'offen')
  const schritte = befunde.filter((eintrag) => eintrag.rolle === 'schritt')

  return (
    <div className="mt-6 grid gap-6">
      <form
        onSubmit={fragen}
        className="rounded-card border border-border bg-card p-5 sm:p-6"
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-meta font-semibold text-foreground">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Generierter Vorschlag
        </span>

        <h2 className="mt-4 text-title text-foreground">
          Frag den Reisebegleiter
        </h2>
        <p className="mt-2 max-w-2xl text-body text-muted-foreground">
          Er kennt genau diese Reise und wählt dazu passende Jetnity-Aussagen aus – als
          Vorschlag, keine amtliche Auskunft, keine Anbieterauskunft, keine Preise. Deine Reise
          wird dadurch nicht geändert.
        </p>

        <label htmlFor="reisebegleiter-frage" className="mt-6 block text-sm font-medium text-foreground">
          Deine Frage zu dieser Reise
        </label>
        <textarea
          id="reisebegleiter-frage"
          value={frage}
          disabled={laeuft}
          onChange={(ereignis) => setFrage(ereignis.target.value)}
          rows={3}
          maxLength={BEGLEITER_GRENZEN.frageMaximum}
          placeholder={BEISPIELE[0].text}
          className="mt-2 w-full min-w-0 resize-y rounded-control border border-input bg-background px-4 py-3 text-base leading-6 text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-foreground/15"
        />

        <div className="mt-4 flex flex-wrap gap-2">
          {BEISPIELE.map((beispiel) => (
            <button
              key={beispiel.kurz}
              type="button"
              disabled={laeuft}
              onClick={() => setFrage(beispiel.text)}
              className="inline-flex min-h-11 max-w-full items-center rounded-full border border-input px-4 text-left text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-foreground/15"
            >
              <span className="truncate">{beispiel.kurz}</span>
            </button>
          ))}
        </div>

        {laeuft && (
          <div className="mt-5">
            <Begleiterfortschritt />
          </div>
        )}

        {meldung && (
          <div
            role="alert"
            className="mt-5 rounded-control border border-destructive px-4 py-3 text-sm leading-6 text-destructive"
          >
            {meldung}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
          <p className="min-w-0 text-meta text-muted-foreground">
            Der Reisebegleiter ändert, speichert und bucht nichts.
          </p>
          <button
            type="submit"
            disabled={laeuft}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-60"
          >
            {laeuft ? 'Auskunft wird zusammengestellt …' : 'Frage stellen'}
          </button>
        </div>
      </form>

      {auskunft && (
        <section
          aria-labelledby="reisebegleiter-auskunft-titel"
          className="rounded-card border border-border bg-card p-5 sm:p-6 [&_li]:max-w-prose [&_p]:max-w-prose"
        >
          <p className="text-meta font-semibold text-muted-foreground">
            Generierter Vorschlag
          </p>
          <h3
            id="reisebegleiter-auskunft-titel"
            className="mt-1 text-subtitle text-foreground"
          >
            Auskunft des Reisebegleiters
          </h3>

          <p className="mt-3 text-body text-muted-foreground">
            Der Reisebegleiter hat zu dieser Frage aus dem Stand deiner Reise ausgewählt. Die Sätze
            unten schreibt Jetnity.
          </p>

          {stand.length > 0 && (
            <div className="mt-5 rounded-control bg-muted px-4 py-4">
              <p className="text-sm font-semibold text-foreground">Was dazu feststeht</p>
              <ul className="mt-2 grid gap-2">
                {stand.map((eintrag) => (
                  <li key={`${eintrag.schluessel}-${eintrag.ref ?? '-'}`} className="grid gap-0.5">
                    {eintrag.titel && (
                      <span className="text-sm font-medium leading-6 text-foreground">
                        {eintrag.titel}
                      </span>
                    )}
                    <span className="text-sm leading-6 text-muted-foreground">{eintrag.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {offen.length > 0 && (
            <div className="mt-4 rounded-control bg-muted px-4 py-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                Was dafür noch offen ist
              </p>
              <ul className="mt-2 grid gap-2">
                {offen.map((eintrag) => (
                  <li key={`${eintrag.schluessel}-${eintrag.ref ?? '-'}`} className="grid gap-0.5">
                    {eintrag.titel && (
                      <span className="text-sm font-medium leading-6 text-foreground">
                        {eintrag.titel}
                      </span>
                    )}
                    <span className="text-sm leading-6 text-muted-foreground">{eintrag.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {schritte.length > 0 && (
            <div className="mt-4 rounded-control bg-muted px-4 py-4">
              <p className="text-sm font-semibold text-foreground">Mögliche nächste Schritte</p>
              <ul className="mt-2 grid gap-2">
                {schritte.map((eintrag) => (
                  <li key={`${eintrag.schluessel}-${eintrag.ref ?? '-'}`} className="grid gap-0.5">
                    {eintrag.titel && (
                      <span className="text-sm font-medium leading-6 text-foreground">
                        {eintrag.titel}
                      </span>
                    )}
                    <span className="text-sm leading-6 text-muted-foreground">{eintrag.text}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-meta text-muted-foreground">
                Vorschläge. Jetnity führt davon nichts selbst aus.
              </p>
            </div>
          )}

          {auskunft.amtlicheHinweise.length > 0 && (
            <div className="mt-4 rounded-control bg-muted px-4 py-4">
              <p className="text-sm font-semibold text-foreground">Amtliche Lage laut Jetnity</p>
              <ul className="mt-2 grid gap-2">
                {auskunft.amtlicheHinweise.map((hinweis) => (
                  <li key={`${hinweis.ref}-${hinweis.aussage}`} className="grid gap-0.5">
                    <span className="text-sm font-medium leading-6 text-foreground">
                      {hinweis.titel}
                    </span>
                    <span className="text-sm leading-6 text-muted-foreground">{hinweis.text}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-meta text-muted-foreground">
                Diese Sätze schreibt Jetnity. Der Reisebegleiter hat nur ausgewählt, welche Lage er
                anspricht.
              </p>
            </div>
          )}

          {auskunft.bezuege.length > 0 && (
            <div className="mt-4 rounded-control bg-muted px-4 py-4">
              <p className="text-sm font-semibold text-foreground">Jetnity-Stand dazu</p>
              <ul className="mt-2 grid gap-2">
                {auskunft.bezuege.map((bezug) => (
                  <li key={bezug.ref} className="grid gap-0.5">
                    <span className="text-meta font-medium text-muted-foreground">
                      {ART_TITEL[bezug.art]}
                    </span>
                    <span className="text-sm font-medium leading-6 text-foreground">
                      {bezug.titel}
                    </span>
                    <span
                      className={cn(
                        'text-sm leading-6',
                        bezug.belegt ? 'text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {lageLesbar(bezug.lage)}
                      {bezug.belegt ? null : (
                        <span className="ml-1 whitespace-nowrap text-meta font-medium text-muted-foreground">
                          · nicht geprüft
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-start gap-2 text-meta text-muted-foreground">
                <CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Diese Zeilen kommen aus Jetnity, nicht aus der Auskunft. «Nicht geprüft» heisst
                nicht «nicht erforderlich».
              </p>
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
            <p className="min-w-0 text-meta text-muted-foreground">
              Generierter Vorschlag vom Reisebegleiter. Nicht amtlich, nicht vom Anbieter bestätigt.
            </p>
            <button
              type="button"
              onClick={() => {
                setAuskunft(null)
                setMeldung('')
              }}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-input px-5 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-foreground/15"
            >
              Auskunft schliessen
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
