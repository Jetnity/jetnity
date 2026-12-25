'use client'

// components/trips/VorschlagVorschau.tsx
//
// Der Vorschlag, bevor er eine Reise ist.
//
// Diese Ansicht hat eine Aufgabe, die über das Anzeigen hinausgeht: Sie muss
// sichtbar machen, dass hier noch nichts entschieden ist. Deshalb steht «noch
// nicht gespeichert» oben, und übernehmen, ändern und verwerfen bleiben beim
// Lesen langer Vorschläge am unteren Rand erreichbar.
//
// Keine Preise und keine Verfügbarkeiten, weil der Vorschlag keine hat
// (`lib/reisevorschlag/schema.ts`). Das Budget ist der Wunsch des Reisenden,
// keine Rechnung über die Reise. Annahmen stehen für sich: Eine Annahme
// zwischen erkannten Angaben ist keine mehr.
//
// Reine Darstellung: Diese Datei speichert nichts und ruft nichts auf. Was
// „Übernehmen“ tut, entscheidet `components/trips/Reiseidee.tsx`.

import type { ReactNode, Ref } from 'react'

import {
  ART_BEZEICHNUNG,
  INTERESSE_BEZEICHNUNG,
  TEMPO_BEZEICHNUNG,
  betragLesbar,
} from '@/lib/trips/bezeichnungen'
import { etappenpositionFuerTag, reiseende } from '@/lib/reisevorschlag/abbildung'
import type { Reisevorschlag } from '@/lib/reisevorschlag/schema'
import { ortAnzeigeName } from '@/lib/places/titel-name'
import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'

type VorschlagVorschauProps = {
  vorschlag: Reisevorschlag
  /** Harte Vorgaben, die nach einer Korrektur noch offen sind. Kein „perfekt“. */
  warnungen?: string[]
  laeuft: boolean
  angemeldet: boolean
  /** Fehler beim Übernehmen, direkt bei den Knöpfen. */
  meldung?: ReactNode
  titelRef?: Ref<HTMLHeadingElement>
  onUebernehmen: () => void
  onAendern: () => void
  onVerwerfen: () => void
}

/** Der Zeitraum – oder ehrlich die Dauer, wenn es keinen gibt. */
function zeitraum(vorschlag: Reisevorschlag): string {
  const tage = `${vorschlag.tage.length} ${vorschlag.tage.length === 1 ? 'Tag' : 'Tage'}`
  const daten = reisezeitraumAnzeigen(vorschlag.startdatum, reiseende(vorschlag))
  return daten ? `${daten} · ${tage}` : `${tage}, noch ohne festes Datum`
}

function Angabe({ beschriftung, wert }: { beschriftung: string; wert: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-meta text-muted-foreground">{beschriftung}</dt>
      <dd className="mt-0.5 text-body font-medium text-foreground [overflow-wrap:anywhere]">{wert}</dd>
    </div>
  )
}

function Hinweisliste({ titel, eintraege, role }: { titel: string; eintraege: readonly string[]; role?: 'status' }) {
  if (eintraege.length === 0) return null
  return (
    <div role={role} className="min-w-0 rounded-control bg-muted px-4 py-3 text-sm leading-6 text-foreground">
      <p className="font-semibold">{titel}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {eintraege.map((eintrag) => <li key={eintrag} className="[overflow-wrap:anywhere]">{eintrag}</li>)}
      </ul>
    </div>
  )
}

export default function VorschlagVorschau({
  vorschlag,
  warnungen = [],
  laeuft,
  angemeldet,
  meldung,
  titelRef,
  onUebernehmen,
  onAendern,
  onVerwerfen,
}: VorschlagVorschauProps) {
  const orte = vorschlag.etappen.map((etappe) => ortAnzeigeName({ name: etappe.name, countryCode: etappe.laendercode }))
  const merkmale = [TEMPO_BEZEICHNUNG[vorschlag.tempo].titel, ...vorschlag.interessen.map((interesse) => INTERESSE_BEZEICHNUNG[interesse])]

  return (
    <section aria-label="Reisevorschlag" className="min-w-0 rounded-card border border-border bg-card">
      <div className="grid min-w-0 gap-5 p-5 sm:p-6">
        <div className="min-w-0">
          <h2 ref={titelRef} tabIndex={-1} className="text-title text-foreground outline-none [overflow-wrap:anywhere]">{vorschlag.titel}</h2>
          <p className="mt-1 text-body text-muted-foreground">
            Dein Vorschlag, noch nicht gespeichert. Preise und Buchungen kommen erst in deiner Reise dazu.
          </p>
        </div>

        <dl className="grid min-w-0 gap-x-6 gap-y-4 sm:grid-cols-2">
          <Angabe beschriftung="Route" wert={orte.join(' → ')} />
          <Angabe beschriftung="Zeitraum" wert={zeitraum(vorschlag)} />
          <Angabe
            beschriftung="Reisende"
            wert={`${vorschlag.reisende} ${vorschlag.reisende === 1 ? 'Person' : 'Personen'}${vorschlag.abreiseort ? ` · ab ${vorschlag.abreiseort}` : ''}`}
          />
          {vorschlag.budgetziel === null ? null : (
            <Angabe beschriftung="Dein Budget" wert={betragLesbar(vorschlag.budgetziel, vorschlag.waehrung)} />
          )}
          <Angabe beschriftung="Reisestil" wert={merkmale.join(', ')} />
        </dl>

        <Hinweisliste titel="Das passt noch nicht zu deiner Beschreibung" eintraege={warnungen} role="status" />
        <Hinweisliste titel="Das hat Jetnity angenommen" eintraege={vorschlag.annahmen} />
      </div>

      <div className="min-w-0 border-t border-border p-5 sm:p-6">
        <h3 className="text-subtitle text-foreground">Tag für Tag</h3>
        <ol className="mt-2 divide-y divide-border">
          {vorschlag.tage.map((tag) => {
            const position = etappenpositionFuerTag(vorschlag, tag.nummer)
            return (
              <li key={tag.nummer} className="grid min-w-0 gap-x-6 gap-y-2 py-4 last:pb-0 sm:grid-cols-[8rem_minmax(0,1fr)]">
                <p className="min-w-0 text-sm font-semibold text-foreground">
                  Tag {tag.nummer}
                  {position === null ? null : <span className="block text-meta font-normal text-muted-foreground [overflow-wrap:anywhere]">{orte[position - 1]}</span>}
                </p>
                <div className="min-w-0">
                  {tag.titel ? <p className="mb-2 text-body font-semibold text-foreground [overflow-wrap:anywhere]">{tag.titel}</p> : null}
                  <ul className="grid gap-2.5">
                    {tag.punkte.map((punkt, stelle) => (
                      <li key={`${tag.nummer}-${stelle}`} className="min-w-0 [overflow-wrap:anywhere]">
                        <span className="block text-body leading-6 text-foreground">{punkt.titel}</span>
                        <span className="block text-meta text-muted-foreground">
                          {[punkt.beginn, ART_BEZEICHNUNG[punkt.art], punkt.notiz].filter(Boolean).join(' · ')}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      <div className="grid min-w-0 gap-4 rounded-b-card border-t border-border bg-card p-5 sm:p-6 [@media(min-height:44rem)]:sticky [@media(min-height:44rem)]:bottom-0">
        {meldung}
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 sm:justify-between">
          <p className="w-full min-w-0 text-meta text-muted-foreground lg:w-auto">
            {angemeldet ? 'Die Reise wird in deinem Konto gespeichert.' : 'Die Reise wird nur auf diesem Gerät gespeichert.'}
          </p>
          <div className="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2 sm:w-auto sm:flex-row-reverse">
            <button
              type="button"
              onClick={onUebernehmen}
              disabled={laeuft}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
            >
              {laeuft ? 'Wird übernommen …' : 'Reise übernehmen'}
            </button>
            <button
              type="button"
              onClick={onAendern}
              disabled={laeuft}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-60"
            >
              Beschreibung ändern
            </button>
            <button
              type="button"
              onClick={onVerwerfen}
              disabled={laeuft}
              className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 disabled:pointer-events-none disabled:opacity-60"
            >
              Verwerfen
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
