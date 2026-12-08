'use client'

import { useState } from 'react'
import { AlertTriangle, ChevronRight, Clock3, Info } from 'lucide-react'

import type {
  AttentionAbleitung,
  AttentionAktion,
  AttentionEbene,
  AttentionLeerstand,
  AttentionPunkt,
  AttentionSchwere,
} from '@/lib/trips/attention'
import { attentionGruppieren, attentionNachAusfuehrbarkeit } from '@/lib/trips/attention-presentation'
import { attentionAktionAlsDetail } from '@/lib/trips/detail'
import { WORKSPACE_ANSICHT_LABEL } from '@/lib/trips/workspace-mode'
import { cn } from '@/lib/utils'

const LEERSTAND_TEXT: Record<AttentionLeerstand, string> = {
  nichts_dringend_geprueft: 'Im Moment nichts Dringendes. Die relevanten Prüfungen sind gelaufen.',
  noch_nicht_geprueft: 'Einige Prüfungen wurden noch nicht ausgeführt.',
  noch_nicht_pruefbar: 'Für einzelne Prüfungen fehlt noch notwendiger Kontext.',
  pruefung_nicht_verfuegbar: 'Einzelne Prüfungen sind derzeit nicht verfügbar.',
}

const SCHWERE_SYMBOL: Record<AttentionSchwere, typeof Info> = {
  blockierend: AlertTriangle,
  bald: Clock3,
  hinweis: Info,
}

const EBENE_TEXT: Record<AttentionEbene, string> = {
  reise: 'Diese Reise',
  etappe: 'Etappe',
  tag: 'Tag',
  item: 'Punkt',
  person: 'Reisende Person',
}

/**
 * Im Arbeitsbereich heisst die Karte „Als Nächstes“ (DESIGN_SYSTEM.md 6.11):
 * höchstens drei ausführbare Gruppen, der Rest unter „Gut zu wissen“, ruhige
 * Fläche, keine Alarmfarbe. Ausserhalb bleibt die bisherige Fassung „Jetzt wichtig“.
 */
export default function TripWorkspaceJetztWichtig({
  attention,
  onAktion,
  integriert = false,
  weitereBeimStart = false,
}: {
  attention: AttentionAbleitung
  onAktion: (aktion: AttentionAktion, ausloeser: HTMLElement) => void
  weitereBeimStart?: boolean
  integriert?: boolean
}) {
  const [weitereOffen, setWeitereOffen] = useState(weitereBeimStart)
  const alleGruppen = attentionGruppieren(attention.punkte)
  const aufgeteilt = integriert ? attentionNachAusfuehrbarkeit(alleGruppen) : { jetzt: alleGruppen, gutZuWissen: [] }
  const kritisch = integriert ? alleGruppen.filter(g => g.punkt.signal === 'safety.critical_warning') : []
  const gruppen = aufgeteilt.jetzt.filter(g => !kritisch.includes(g))
  const gutZuWissen = aufgeteilt.gutZuWissen.filter(g => !kritisch.includes(g))
  // Das bestehende Limit gilt hier für Gruppen; die kanonischen Listen bleiben unverändert.
  const limit = attention.sichtbar.length
  const sichtbare = weitereOffen ? gruppen : gruppen.slice(0, limit)
  const weitereAnzahl = Math.max(0, gruppen.length - limit)
  const leerstandZeigen = Boolean(
    attention.leerstand && (attention.leerstand !== 'nichts_dringend_geprueft' || attention.punkte.length === 0),
  )

  return (
    <section
      aria-label={integriert ? 'Als Nächstes' : 'Jetzt wichtig'}
      data-workspace-attention={integriert ? 'integrated' : undefined}
      data-attention-leerstand={attention.leerstand ?? undefined}
      data-attention-safety={attention.orchestrierung.safety}
      data-attention-seasonal={attention.orchestrierung.seasonal}
      className="min-w-0 max-w-full overflow-hidden rounded-[24px] border border-line-200 bg-white"
    >
      <div className="lg:grid lg:grid-cols-[minmax(14rem,0.34fr)_minmax(0,1fr)]">
        <div className="workspace-attention-heading bg-brand-800 px-4 py-4 text-white lg:px-5">
          {integriert ? <>
            <h3 className="text-subtitle">Als Nächstes</h3>
            <p className="mt-1 text-meta">Was deine Reise jetzt weiterbringt</p>
          </> : <>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-citrus-400">Jetzt wichtig</p>
          <h3 className="mt-1 hyphens-auto break-words text-lg font-semibold tracking-[-0.03em]">
            Was jetzt Aufmerksamkeit braucht
          </h3>
          </>}
        </div>
        <div className="min-w-0 px-3 py-3 sm:px-4">
          {kritisch.length > 0 && (
            <div className="mb-3">
              <h4 className="mb-1 text-sm font-semibold text-ink-800">Sicherheitswarnungen</h4>
              <ul className="grid min-w-0 gap-px rounded-2xl bg-line-100">
                {kritisch.map(({ punkt, anzahl }) => (
                  <AttentionZeile key={punkt.id} punkt={punkt} anzahl={anzahl} zuerst={false} zielZeigen onAktion={onAktion} />
                ))}
              </ul>
            </div>
          )}
          {leerstandZeigen && attention.leerstand ? (
            <p className="hyphens-auto break-words text-sm leading-6 text-ink-800">
              {LEERSTAND_TEXT[attention.leerstand]}
            </p>
          ) : null}
          {!leerstandZeigen && gruppen.length === 0 && gutZuWissen.length > 0 ? (
            <p className="hyphens-auto break-words text-sm leading-6 text-ink-800">
              Im Moment gibt es hier keinen Schritt, den du selbst erledigen kannst.
            </p>
          ) : null}

          {sichtbare.length > 0 && (
            <ul className={cn('grid min-w-0 grid-cols-1 gap-px overflow-hidden rounded-2xl bg-line-100', attention.leerstand ? 'mt-3' : undefined)}>
              {sichtbare.map((eintrag, index) => (
                <AttentionZeile
                  key={eintrag.punkt.id}
                  punkt={eintrag.punkt}
                  anzahl={eintrag.anzahl}
                  zuerst={index === 0}
                  zielZeigen={integriert}
                  onAktion={onAktion}
                />
              ))}
            </ul>
          )}

          {weitereAnzahl > 0 && (
            <button
              type="button"
              aria-expanded={weitereOffen}
              onClick={() => setWeitereOffen((bisher) => !bisher)}
              className="mt-3 flex min-h-11 w-full max-w-full flex-wrap items-center whitespace-normal text-left text-sm font-semibold text-brand-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-800"
            >
              {weitereOffen
                ? 'Weniger anzeigen'
                : integriert
                  ? `${weitereAnzahl === 1 ? '1 weiterer Punkt' : `${weitereAnzahl} weitere Punkte`} anzeigen`
                  : `${weitereAnzahl === 1 ? '1 weitere Hinweisgruppe' : `${weitereAnzahl} weitere Hinweisgruppen`} anzeigen`}
            </button>
          )}

          {gutZuWissen.length > 0 && (
            <details data-attention-gut-zu-wissen className="group mt-3 min-w-0">
              <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-2 rounded-xl text-sm font-semibold text-brand-800 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-800 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
                Gut zu wissen<span className="sr-only">:</span>
                <span className="font-normal text-ink-700">
                  {gutZuWissen.length === 1 ? '1 Hinweis' : `${gutZuWissen.length} Hinweise`} ohne eigenen Schritt
                </span>
              </summary>
              <ul className="mt-2 grid min-w-0 grid-cols-1 gap-px overflow-hidden rounded-2xl bg-line-100">
                {gutZuWissen.map((eintrag) => (
                  <AttentionZeile
                    key={eintrag.punkt.id}
                    punkt={eintrag.punkt}
                    anzahl={eintrag.anzahl}
                    zuerst={false}
                    zielZeigen
                    onAktion={onAktion}
                  />
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </section>
  )
}

/** Nennt den Bereich, den der Klick öffnet, mit dem Namen aus der Bereichsleiste. */
function zielText(aktion: AttentionAktion): string {
  if (aktion.planZiel) return aktion.planZiel.art === 'item' ? 'Planpunkt ansehen' : 'Reisetag öffnen'
  const ansicht = attentionAktionAlsDetail(aktion) === 'reise' ? 'vorbereitung' : 'organisieren'
  return `Weiter in «${WORKSPACE_ANSICHT_LABEL[ansicht]}»`
}

function AttentionZeile({
  punkt,
  anzahl,
  zuerst,
  zielZeigen,
  onAktion,
}: {
  punkt: AttentionPunkt
  anzahl: number
  zuerst: boolean
  zielZeigen: boolean
  onAktion: (aktion: AttentionAktion, ausloeser: HTMLElement) => void
}) {
  const Symbol = SCHWERE_SYMBOL[punkt.schwere]
  const inhalt = (
    <>
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          punkt.schwere === 'blockierend' ? 'bg-brand-800 text-citrus-400' : 'bg-surface-50 text-brand-800',
        )}
      >
        <Symbol className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 max-w-full flex-1 basis-32 [overflow-wrap:anywhere]">
        <span className="block text-[11px] font-medium uppercase tracking-[0.12em] text-ink-600">
          {EBENE_TEXT[punkt.ebene]}
        </span>
        <strong
          className={cn(
            'mt-0.5 block hyphens-auto break-words font-semibold text-brand-800',
            zuerst ? 'text-base' : 'text-sm',
          )}
        >
          {punkt.titel}
        </strong>
        {anzahl > 1 && (
          <span className="mt-1 block hyphens-auto break-words text-sm text-ink-700">
            {anzahl} Einzelprüfungen betroffen
          </span>
        )}
        {zielZeigen && punkt.aktion ? (
          <span className="mt-1 block break-words text-xs font-medium text-ink-700">{zielText(punkt.aktion)}</span>
        ) : null}
        <span className="sr-only">{({ unknown: 'Noch unklar', insufficient_context: 'Angaben fehlen', unavailable: 'Nicht verfügbar', stale: 'Erneut prüfen', error: 'Prüfung fehlgeschlagen', warning: 'Hinweis', known_gap: 'Im Plan offen', ungeprueft: 'Noch nicht geprüft' })[punkt.lage]}</span>
      </span>
      {punkt.aktion ? <ChevronRight className="h-4 w-4 shrink-0 text-brand-800" aria-hidden="true" /> : null}
    </>
  )

  if (punkt.aktion) {
    return (
      <li className="min-w-0">
        <button
          type="button"
          data-attention-punkt={punkt.id}
          data-attention-lage={punkt.lage}
          data-schritt-rueckkehr={punkt.id}
          data-attention-priority={zielZeigen && zuerst ? 'next' : undefined}
          onClick={e => onAktion(punkt.aktion!, e.currentTarget)}
          className="flex min-h-11 w-full min-w-0 max-w-full flex-wrap items-center gap-3 bg-white px-3 py-3 text-left hover:bg-surface-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-800"
        >
          {inhalt}
        </button>
      </li>
    )
  }

  return (
    <li
      data-attention-punkt={punkt.id}
      data-attention-lage={punkt.lage}
      className="flex min-h-11 min-w-0 max-w-full flex-wrap items-center gap-3 bg-white px-3 py-3"
    >
      {inhalt}
    </li>
  )
}
