'use client'

import { ArrowRight, ArrowUpRight, Check, ChevronRight, TriangleAlert } from 'lucide-react'

import type { EinreiseUebersichtZeile } from '@/lib/readiness/einreise-kundenanzeige'
import type { DestinationEssentialsAbleitung } from '@/lib/trips/destination-essentials'
import { zielLaender, zieleOhneLand, type ZielLand } from '@/lib/trips/ziel-laender'

const REISEHINWEISE_EDA = 'https://www.eda.admin.ch/reisehinweise'

const STATUS: Record<ZielLand['ampel'], string> = {
  gruen: 'Kein Visum nötig',
  orange: 'Visum oder Einreisegenehmigung nötig',
  neutral: 'Noch nicht bestätigt',
}

/**
 * «Einreise & Reiseziele»: jedes Land einmal. Solange nichts bestätigt ist, steht das
 * in einem Satz für alle Länder, mit dem Weg zur Prüfung und zur amtlichen Quelle. Erst
 * ein bestätigtes Land unterscheidet die Zeilen; dann trägt jede ihren Stand.
 */
export default function EinreiseUndZiele({ essentials, zeilen, onEinreise, onVorbereitung }: {
  essentials: DestinationEssentialsAbleitung
  zeilen: readonly EinreiseUebersichtZeile[]
  /** Öffnet «Einreise & Visum». */
  onEinreise: () => void
  /** Öffnet die Angaben zu diesem Land in der Vorbereitung. */
  onVorbereitung: () => void
}) {
  const laender = zielLaender(essentials.ziele, zeilen)
  const mitHinweisen = laender.filter((land) => land.hinweise.length > 0)
  const ohneLand = zieleOhneLand(essentials.ziele)
  const offen = laender.filter((land) => land.ampel === 'neutral').length
  const nichtsBestaetigt = offen === laender.length
  const allesBestaetigt = offen === 0 && !ohneLand

  return (
    <section aria-labelledby="einreise-ziele-titel" data-destination-essentials="ein" data-destination-search="nein" className="flex min-w-0 flex-col rounded-card border border-border bg-card p-5 sm:p-6">
      <h2 id="einreise-ziele-titel" className="text-title text-foreground">Einreise &amp; Reiseziele</h2>
      {laender.length === 0 ? (
        <p className="mt-1 text-body text-muted-foreground">Sobald ein Ziel mit Land feststeht, findest du hier die Einreise dazu.</p>
      ) : (
        <>
          <p className="mt-1 text-body text-muted-foreground" data-einreise-stand={nichtsBestaetigt ? 'offen' : allesBestaetigt ? 'bestaetigt' : 'teilweise'}>
            {nichtsBestaetigt
              ? 'Hier liegt noch keine bestätigte Einreiseangabe vor. Verbindlich ist die Auskunft der Behörde.'
              : allesBestaetigt
                ? 'Gemäss den bestätigten Angaben für deine Reisenden. Prüfe sie vor der Abreise nochmals.'
                : 'Für einen Teil deiner Ziele liegt eine bestätigte Einreiseangabe vor.'}
          </p>
          <ul className="mt-4 grid min-w-0 gap-2">
            {laender.map((land) => (
                <li key={land.code} data-destination-country={land.code}>
                  <button type="button" onClick={onVorbereitung} className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-control bg-muted px-4 py-2.5 text-left hover:bg-secondary">
                    {land.flagge ? <span aria-hidden="true" className="text-xl leading-none">{land.flagge}</span> : null}
                    <span className="min-w-0 flex-1">
                      <strong className="block text-body font-semibold text-foreground [overflow-wrap:anywhere]">{land.name}</strong>
                      {land.orte ? <span className="block text-meta text-muted-foreground [overflow-wrap:anywhere]">{land.orte}</span> : null}
                    </span>
                    <span
                      data-einreise-ampel={land.ampel}
                      className={nichtsBestaetigt ? 'sr-only' : 'inline-flex shrink-0 items-center gap-1.5 text-right text-meta text-muted-foreground max-[22rem]:shrink'}
                    >
                      {land.ampel === 'gruen' ? <Check className="h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.5} aria-hidden="true" /> : null}
                      {land.ampel === 'orange' ? <TriangleAlert className="h-4 w-4 shrink-0 text-status-achtung" aria-hidden="true" /> : null}
                      {STATUS[land.ampel]}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </li>
            ))}
          </ul>
          {ohneLand ? <p className="mt-3 text-meta text-muted-foreground" data-einreise-ohne-land="">Noch ohne Land und deshalb ohne Einreiseangabe: {ohneLand}.</p> : null}
        </>
      )}

      {mitHinweisen.length > 0 ? (
        <div className="mt-3 grid gap-1" data-destination-hinweise="">
          {mitHinweisen.map((land) => (
            <details key={land.code} className="group rounded-control">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-1 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                Hinweise zu {land.name}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <dl className="grid gap-4 px-1 pb-3 pt-1">
                {land.hinweise.map(({ id, titel, ort, bereich }) => (
                  <div key={id} className="min-w-0">
                    <dt className="text-sm font-semibold text-foreground [overflow-wrap:anywhere]">{ort ? `${titel} · ${ort}` : titel}</dt>
                    <dd className="mt-0.5 min-w-0">
                      <p className="text-body text-foreground">{bereich.text}</p>
                      {bereich.details.map((detail) => (
                        <p key={detail.id} className="mt-1 text-meta text-muted-foreground">
                          {[`${detail.titel}: ${detail.text}`, detail.dokumentLabel, detail.kontextText].filter(Boolean).join(' · ')}
                        </p>
                      ))}
                      {bereich.links.map((link) => (
                        <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 max-w-full min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-semibold text-foreground underline underline-offset-4 break-words">
                          {link.label}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only"> (öffnet in neuem Tab)</span>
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
        <button type="button" onClick={onEinreise} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground hover:underline">
          Alle Einreiseinfos öffnen <ArrowRight size={16} aria-hidden="true" />
        </button>
        <a href={REISEHINWEISE_EDA} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 max-w-full min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 break-words">
          Reisehinweise des EDA<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only"> (öffnet in neuem Tab)</span>
        </a>
      </div>
    </section>
  )
}
