import type { ComponentType } from 'react'
import { ArrowRightLeft, BedDouble, CalendarRange, Check, IdCard, Plane, Ticket, TriangleAlert } from 'lucide-react'

import { Ortsbild, OrtsbildNachweis, Ortsbildgruppe } from '@/components/inspiration/Ortsbild'
import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { Preis } from '@/components/ui/preis'
import { beispielansicht } from '@/lib/home/beispielreise'
import { HOMEPAGE_BEISPIEL } from '@/lib/seo/final-homepage'
import type { UnsplashFoto } from '@/lib/travel-images/foto'
import type { SchrittSymbol } from '@/lib/trips/reiseschritte'

const SYMBOL: Record<SchrittSymbol, ComponentType<{ className?: string }>> = {
  flug: Plane,
  verbindung: ArrowRightLeft,
  unterkunft: BedDouble,
  aktivitaet: Ticket,
  kalender: CalendarRange,
  dokument: IdCard,
  warnung: TriangleAlert,
}

/**
 * Die Reiseübersicht im Kleinen: Route, offene Schritte und Kosten einer Beispielreise. Reine Anzeige ohne Knöpfe;
 * was hier steht, leiten dieselben Regeln ab wie in einer echten Reise (`lib/home/beispielreise.ts`).
 */
export function HomeReiseBeispiel({ foto = null, eingebettet = false }: { foto?: UnsplashFoto | null; eingebettet?: boolean }) {
  const reise = beispielansicht()
  const inhalt = (
    <>
      {eingebettet ? null : (
        <>
          <h2 id="beispiel-titel" className="text-title text-foreground">{HOMEPAGE_BEISPIEL.titel}</h2>
          <p className="mt-1 text-body text-muted-foreground">{HOMEPAGE_BEISPIEL.text}</p>
        </>
      )}

      <div className={`${eingebettet ? '' : 'mt-6 '}grid min-w-0 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6`}>
        <article aria-labelledby="beispiel-reise" className="flex min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card">
          <Ortsbildgruppe>
            <div data-motiv="1" className="relative min-h-44 flex-1 sm:min-h-56">
              <Ortsbild foto={foto} className="object-cover" />
              <OrtsbildNachweis foto={foto} ecke="oben-rechts" richtung="unten" />
            </div>
          </Ortsbildgruppe>
          <div className="p-5 sm:p-6">
            <h3 id="beispiel-reise" className="text-title text-foreground">{reise.titel}</h3>
            <p className="mt-1 text-body text-muted-foreground">{reise.weg}</p>
            <p className="text-body text-muted-foreground">{reise.zeitraum} · {reise.reisende}</p>
            <ol aria-label="Route" className="mt-5 grid gap-4 border-t border-border pt-5">
              {reise.halte.map((halt, index) => (
                <li key={halt.name} className="flex min-w-0 items-start gap-3">
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">{index + 1}</span>
                  <span className="min-w-0">
                    <strong className="block text-body font-semibold text-foreground">{halt.name}</strong>
                    <span className="block text-meta text-muted-foreground">{halt.aufenthalt}</span>
                    <span className="block text-meta text-muted-foreground">{halt.unterkunft ?? 'Unterkunft noch offen'}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </article>

        <div className="grid min-w-0 gap-4 lg:gap-6">
          <article aria-labelledby="beispiel-schritte" className="min-w-0 overflow-hidden rounded-card border border-border bg-card">
            <h3 id="beispiel-schritte" className="px-5 pt-5 text-subtitle text-foreground sm:px-6 sm:pt-6">Als Nächstes</h3>
            <ul className="mt-2 divide-y divide-border">
              {reise.schritte.map((schritt) => {
                const Symbol = SYMBOL[schritt.symbol]
                return (
                  <li key={schritt.id} className="flex min-w-0 items-center gap-4 px-5 py-4 sm:px-6">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                      <Symbol className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <strong className="block text-body font-semibold text-foreground">{schritt.titel}</strong>
                      {schritt.zeilen.map((zeile) => <span key={zeile} className="block text-meta text-muted-foreground">{zeile}</span>)}
                    </span>
                  </li>
                )
              })}
            </ul>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border bg-muted/60 px-5 py-3.5 text-meta sm:px-6">
              <span className="text-muted-foreground">Schon geplant</span>
              {reise.geplant.map((text) => (
                <span key={text} className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Check className="h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.5} aria-hidden="true" />{text}
                </span>
              ))}
            </p>
          </article>

          <article aria-labelledby="beispiel-kosten" className="min-w-0 rounded-card border border-border bg-card p-5 sm:p-6">
            <h3 id="beispiel-kosten" className="text-subtitle text-foreground">Kosten</h3>
            <div className="mt-2 grid min-w-0 gap-5 sm:grid-cols-2 sm:gap-8">
              <div className="min-w-0">
                <p className="text-title text-foreground sm:text-display"><Preis betrag={reise.kosten.gesamt} waehrung={reise.kosten.waehrung} className="whitespace-normal" /></p>
                <div aria-hidden="true" className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${reise.kosten.anteil}%` }} />
                </div>
                <p className="mt-2 text-meta text-muted-foreground">
                  <span className="font-semibold text-foreground"><Preis betrag={reise.kosten.rest} waehrung={reise.kosten.waehrung} /> unter dem Budget</span>
                </p>
              </div>
              <dl className="grid content-end gap-2.5 text-body">
                {reise.kosten.arten.map((zeile) => (
                  <div key={zeile.name} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4">
                    <dt className="text-muted-foreground">{zeile.name}</dt>
                    <dd className="font-semibold text-foreground"><Preis betrag={zeile.betrag} waehrung={reise.kosten.waehrung} /></dd>
                  </div>
                ))}
              </dl>
            </div>
          </article>
        </div>
      </div>
    </>
  )
  if (eingebettet) {
    return <div id="reisebeispiel" className="min-w-0 scroll-mt-28">{inhalt}</div>
  }
  return (
    <section id="reisebeispiel" aria-labelledby="beispiel-titel" className={SEITENBREITE}>
      {inhalt}
    </section>
  )
}
