'use client'

import { ArrowUpRight, Check, ChevronRight, TriangleAlert } from 'lucide-react'

import { landFlagge, landName } from '@/lib/country/darstellung'
import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import type {
  DestinationEssentialBereich,
  DestinationEssentialZiel,
  DestinationEssentialsAbleitung,
} from '@/lib/trips/destination-essentials'
import { orteAufzaehlen } from '@/lib/trips/reisetitel'

const REISEHINWEISE_EDA = 'https://www.eda.admin.ch/reisehinweise'

type Land = {
  code: string
  name: string
  flagge: string | null
  zeile: EinreiseUebersichtZeile | undefined
  ziele: DestinationEssentialZiel[]
}

function laenderAus(essentials: DestinationEssentialsAbleitung, zeilen: readonly EinreiseUebersichtZeile[]): Land[] {
  const laender = new Map<string, Land>()
  for (const ziel of essentials.ziele) {
    if (!ziel.countryCode) continue
    const vorhanden = laender.get(ziel.countryCode)
    if (vorhanden) {
      vorhanden.ziele.push(ziel)
      continue
    }
    laender.set(ziel.countryCode, {
      code: ziel.countryCode,
      name: landName(ziel.countryCode, 'de'),
      flagge: landFlagge(ziel.countryCode),
      zeile: zeilen.find((zeile) => zeile.countryCode === ziel.countryCode),
      ziele: [ziel],
    })
  }
  return [...laender.values()]
}

/** «🇵🇪 Peru», mit den Orten nur, wenn sie etwas anderes sagen als das Land. */
function orteImLand(land: Land): string | null {
  const orte = [...new Set(land.ziele.map((ziel) => ziel.name ? gespeicherteEtappeAnzeigen({ name: ziel.name, countryCode: land.code }) : ''))]
    .filter((ort) => ort && ort !== land.name)
  return orte.length > 0 ? orteAufzaehlen(orte, 3) : null
}

function statusText(land: Land): string {
  if (land.zeile?.ampel === 'gruen') return 'Kein Visum nötig'
  if (land.zeile?.ampel === 'orange') return 'Visum oder Einreisegenehmigung nötig'
  return 'Noch nicht bestätigt'
}

/** Nur was belegt ist. Ein Bereich ohne Hinweise erscheint gar nicht, statt «keine Hinweise» zu wiederholen. */
function hinweiseAus(land: Land): { id: string; titel: string; bereich: DestinationEssentialBereich<string> }[] {
  return land.ziele.flatMap((ziel) => [
    { titel: 'Einreise', bereich: ziel.einreise },
    { titel: 'Sicherheit', bereich: ziel.sicherheit },
    { titel: 'Reisezeit', bereich: ziel.saison },
  ].filter(({ bereich }) => bereich.details.length > 0 || bereich.links.length > 0)
    .map((eintrag) => ({ id: `${ziel.stageId}:${eintrag.titel}`, ...eintrag })))
}

/**
 * «Einreise & Reiseziele»: jedes Land einmal. Solange nichts bestätigt ist, steht das
 * in einem Satz für alle Länder, mit dem Weg zur Prüfung und zur amtlichen Quelle.
 */
export default function EinreiseUndZiele({ essentials, zeilen, onEinreise, onVorbereitung }: {
  essentials: DestinationEssentialsAbleitung
  zeilen: readonly EinreiseUebersichtZeile[]
  /** Öffnet «Einreise & Visum». */
  onEinreise: () => void
  /** Öffnet die Angaben zu diesem Land in der Vorbereitung. */
  onVorbereitung: () => void
}) {
  const laender = laenderAus(essentials, zeilen)
  const mitHinweisen = laender.map((land) => ({ land, hinweise: hinweiseAus(land) })).filter((eintrag) => eintrag.hinweise.length > 0)
  const offen = laender.filter((land) => !land.zeile || land.zeile.ampel === 'neutral')

  return (
    <section aria-labelledby="einreise-ziele-titel" data-destination-essentials="ein" data-destination-search="nein" className="flex min-w-0 flex-col rounded-card border border-border bg-card p-5 sm:p-6">
      <h2 id="einreise-ziele-titel" className="text-title text-foreground">Einreise &amp; Reiseziele</h2>
      {laender.length === 0 ? (
        <p className="mt-1 text-body text-muted-foreground">Sobald ein Ziel mit Land feststeht, findest du hier die Einreise dazu.</p>
      ) : (
        <>
          <p className="mt-1 text-body text-muted-foreground" data-einreise-stand={offen.length === laender.length ? 'offen' : offen.length ? 'teilweise' : 'bestaetigt'}>
            {offen.length === laender.length
              ? 'Hier liegt noch keine bestätigte Einreiseangabe vor. Verbindlich ist die Auskunft der Behörde.'
              : offen.length > 0
                ? 'Für einen Teil deiner Länder liegt eine bestätigte Einreiseangabe vor.'
                : 'Gemäss den bestätigten Angaben für deine Reisenden. Prüfe sie vor der Abreise nochmals.'}
          </p>
          <ul className="mt-4 grid min-w-0 gap-2">
            {laender.map((land) => {
              const orte = orteImLand(land)
              return (
                <li key={land.code} data-destination-country={land.code}>
                  <button type="button" onClick={onVorbereitung} className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-control bg-muted px-4 py-2.5 text-left hover:bg-secondary">
                    {land.flagge ? <span aria-hidden="true" className="text-xl leading-none">{land.flagge}</span> : null}
                    <span className="min-w-0 flex-1">
                      <strong className="block text-body font-semibold text-foreground [overflow-wrap:anywhere]">{land.name}</strong>
                      {orte ? <span className="block text-meta text-muted-foreground [overflow-wrap:anywhere]">{orte}</span> : null}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-right text-meta text-muted-foreground max-[22rem]:shrink" data-einreise-ampel={land.zeile?.ampel ?? 'neutral'}>
                      {land.zeile?.ampel === 'gruen' ? <Check className="h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.5} aria-hidden="true" /> : null}
                      {land.zeile?.ampel === 'orange' ? <TriangleAlert className="h-4 w-4 shrink-0 text-status-achtung" aria-hidden="true" /> : null}
                      {statusText(land)}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {mitHinweisen.length > 0 ? (
        <div className="mt-3 grid gap-1" data-destination-hinweise="">
          {mitHinweisen.map(({ land, hinweise }) => (
            <details key={land.code} className="group rounded-control">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-1 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                Hinweise zu {land.name}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <dl className="grid gap-4 px-1 pb-3 pt-1">
                {hinweise.map(({ id, titel, bereich }) => (
                  <div key={id} className="min-w-0">
                    <dt className="text-sm font-semibold text-foreground">{titel}</dt>
                    <dd className="mt-0.5 min-w-0">
                      <p className="text-body text-foreground">{bereich.text}</p>
                      {bereich.details.map((detail) => (
                        <p key={detail.id} className="mt-1 text-meta text-muted-foreground">
                          {[`${detail.titel}: ${detail.text}`, detail.dokumentLabel, detail.kontextText].filter(Boolean).join(' · ')}
                        </p>
                      ))}
                      {bereich.links.map((link) => (
                        <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground underline underline-offset-4">
                          {link.label}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> (öffnet in neuem Tab)</span>
                        </a>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-1 pt-5">
        <button type="button" onClick={onEinreise} className="inline-flex min-h-11 items-center rounded-full border border-input bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted">
          Einreise prüfen
        </button>
        <a href={REISEHINWEISE_EDA} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4">
          Reisehinweise des EDA<ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> (öffnet in neuem Tab)</span>
        </a>
      </div>
    </section>
  )
}
