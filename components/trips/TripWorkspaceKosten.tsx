'use client'

import { ChevronRight } from 'lucide-react'

import { Preis } from '@/components/ui/preis'
import { ART_BEZEICHNUNG } from '@/lib/trips/bezeichnungen'
import { kostenNachArt, type Kostenbild, type KostenPosten, type KostenSumme } from '@/lib/trips/kostenbild'
import { cn } from '@/lib/utils'

function anzahlText(anzahl: number, einzahl: string, mehrzahl: string): string {
  return `${anzahl} ${anzahl === 1 ? einzahl : mehrzahl}`
}

/** Was nicht in der Summe steckt. Ein Satz, damit die Summe nie vollständiger wirkt, als sie ist. */
function nichtEnthalten(bild: Kostenbild): string | null {
  const unlesbar = bild.ungueltig + bild.mehrdeutig
  const teile = [
    bild.ohnePreis.length > 0 ? `${anzahlText(bild.ohnePreis.length, 'Eintrag', 'Einträge')} ohne Preis` : null,
    unlesbar > 0 ? `${anzahlText(unlesbar, 'widersprüchlicher Betrag', 'widersprüchliche Beträge')}` : null,
  ].filter(Boolean)
  return teile.length ? teile.join(' und ') : null
}

/**
 * Kosten der Übersicht. Liest nur das Ergebnis von `kostenbild()`; die Wahrheitsregeln stehen
 * dort. Eine grosse Zahl, das Budget dazu, der Rest aufklappbar. Was Jetnity über Preise nicht
 * weiss, steht in einem Satz am Schluss.
 */
export default function TripWorkspaceKosten({ bild, onItem, onBudget }: {
  bild: Kostenbild
  onItem?: (itemId: string) => void
  /** Öffnet die Grunddaten in «Reise ändern», dort steht das Budget. */
  onBudget?: () => void
}) {
  const leer = bild.summen.length === 0
  const arten = kostenNachArt(bild)
  const luecke = nichtEnthalten(bild)
  const lage = leer
    ? bild.ungueltig > 0 && bild.ohnePreis.length === 0 && bild.mehrdeutig === 0 ? 'ungueltig'
      : bild.mehrdeutig > 0 && bild.ohnePreis.length === 0 && bild.ungueltig === 0 ? 'mehrdeutig'
        : bild.ohnePreis.length > 0 ? 'fehlend' : 'leer'
    : 'summen'

  return (
    <section
      aria-labelledby="reise-kosten-titel"
      data-workspace-kosten={leer ? 'leer' : 'summen'}
      data-kosten-lage={lage}
      className="kosten-behaelter flex min-w-0 flex-col rounded-card border border-border bg-card p-5 sm:p-6"
    >
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-x-4">
        <h2 id="reise-kosten-titel" className="text-title text-foreground">Kosten</h2>
        {onBudget ? (
          <button type="button" onClick={onBudget} className="-mx-3 -my-1.5 inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-foreground hover:bg-muted">
            {bild.budget ? 'Budget ändern' : 'Budget festlegen'}
          </button>
        ) : null}
      </header>

      {leer ? <Leerstand bild={bild} /> : (
        <>
          <ul className="mt-3 grid gap-5">
            {bild.summen.map((summe) => <Summe key={summe.waehrung} summe={summe} budget={bild.budget} vollstaendig={bild.vollstaendig} />)}
          </ul>
          {bild.budget && !bild.budget.vergleich ? (
            <p className="mt-3 text-meta text-muted-foreground" data-kosten-budget="unvergleichbar">
              Budget <Preis betrag={bild.budget.betrag} waehrung={bild.budget.waehrung} className="font-semibold text-foreground" />.
              {' '}Beträge in anderen Währungen rechnet Jetnity nicht um.
            </p>
          ) : null}
          {arten.length > 1 ? (
            <dl className="mt-5 grid gap-2.5 border-t border-border pt-5" data-kosten-arten="">
              {arten.map((zeile) => (
                <div key={`${zeile.waehrung}-${zeile.art}`} className="kosten-art flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-body">
                  <dt className="min-w-0 text-muted-foreground [overflow-wrap:anywhere]">{ART_BEZEICHNUNG[zeile.art]}</dt>
                  <dd className="kosten-betrag font-semibold text-foreground"><Preis betrag={zeile.gesamt} waehrung={zeile.waehrung} /></dd>
                </div>
              ))}
            </dl>
          ) : null}
        </>
      )}

      {bild.posten.length > 0 ? <Liste titel={anzahlText(bild.posten.length, 'Betrag ansehen', 'Beträge ansehen')} preisstand posten={bild.posten} onItem={onItem} /> : null}
      <div className="mt-auto text-meta text-muted-foreground" data-kosten-notiz="">
        {bild.ohnePreis.length > 0 ? (
          <Liste titel={luecke + ' · Jetnity schätzt keine Preise'} posten={bild.ohnePreis} onItem={onItem} />
        ) : luecke || leer ? <p className="pt-3">{luecke && luecke + ' · '}Jetnity schätzt keine Preise.</p> : null}
      </div>
    </section>
  )
}

function Leerstand({ bild }: { bild: Kostenbild }) {
  const widerspruch = bild.ungueltig + bild.mehrdeutig > 0
  return (
    <div className="mt-1 min-w-0">
      <p className="min-w-0 text-body text-muted-foreground [overflow-wrap:anywhere]">
        {widerspruch
          ? 'Die gespeicherten Beträge sind unvollständig oder widersprüchlich.'
          : bild.ohnePreis.length > 0
            ? 'In deinem Plan steht noch kein Preis.'
            : 'Preise aus deinem Plan werden hier zusammengezählt.'}
      </p>
      {bild.budget ? (
        <div className="mt-5" data-kosten-budget="unvergleichbar">
          <p className="text-meta text-muted-foreground">Budget</p>
          <p className="text-display text-foreground"><Preis betrag={bild.budget.betrag} waehrung={bild.budget.waehrung} /></p>
          <div aria-hidden="true" className="mt-3 h-2 rounded-full bg-muted" />
        </div>
      ) : null}
    </div>
  )
}

function Summe({ summe, budget, vollstaendig }: { summe: KostenSumme; budget: Kostenbild['budget']; vollstaendig: boolean }) {
  const vergleich = budget?.waehrung === summe.waehrung ? budget.vergleich : null
  const anteil = vergleich && budget && budget.betrag > 0 ? Math.min(100, Math.round((vergleich.geplant / budget.betrag) * 100)) : 100
  return (
    <li className="min-w-0">
      <p className="text-display text-foreground"><Preis betrag={summe.gesamt} waehrung={summe.waehrung} /></p>
      <p className="mt-1 text-meta text-muted-foreground">
        {summe.gebucht > 0
          ? <>davon <Preis betrag={summe.gebucht} waehrung={summe.waehrung} className="font-semibold text-foreground" /> von dir als gebucht markiert</>
          : 'geplant, noch nichts als gebucht markiert'}
      </p>
      {vergleich && budget ? (
        <div className="mt-4" data-kosten-budget="unterschied">
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
            <div className={cn('h-full rounded-full', vergleich.rest >= 0 ? 'bg-primary' : 'bg-destructive')} style={{ width: `${anteil}%` }} />
          </div>
          <p className="mt-2 flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-0.5 text-meta text-muted-foreground">
            <span className="font-semibold text-foreground">
              {/* Solange Preise fehlen, ist der Abstand zum Budget nur ein Zwischenstand. */}
              {vollstaendig ? null : 'Bisher '}
              {vergleich.rest > 0
                ? <><Preis betrag={vergleich.rest} waehrung={budget.waehrung} /> unter dem Budget</>
                : vergleich.rest < 0
                  ? <><Preis betrag={-vergleich.rest} waehrung={budget.waehrung} /> über dem Budget</>
                  : 'genau im Budget'}
            </span>
            <span>Budget <Preis betrag={budget.betrag} waehrung={budget.waehrung} /></span>
          </p>
        </div>
      ) : null}
    </li>
  )
}

function Liste({ titel, posten, preisstand, onItem }: {
  preisstand?: boolean
  titel: string
  posten: readonly (Omit<KostenPosten, 'betrag' | 'waehrung'> & Partial<Pick<KostenPosten, 'betrag' | 'waehrung'>>)[]
  onItem?: (itemId: string) => void
}) {
  return (
    <details className="group mt-4 border-t border-border pt-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-meta font-medium text-muted-foreground [&::-webkit-details-marker]:hidden">
        {titel}
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      {preisstand && <p className="py-2 text-meta text-muted-foreground">Gespeicherte Beträge je Währung · Preisstand unbekannt · keine Live-Preise</p>}
      <ul className="divide-y divide-black/[0.06]">
        {posten.map((eintrag) => {
          const inhalt = (
            <>
              <span className="min-w-0 flex-1 basis-40">
                <strong className="block text-body font-semibold text-foreground [overflow-wrap:anywhere]">{eintrag.titel}</strong>
                <span className="block text-meta text-muted-foreground">
                  {[ART_BEZEICHNUNG[eintrag.art], eintrag.stand === 'gebucht' ? 'als gebucht markiert' : null, eintrag.quelle === 'nutzer' ? 'eigener Preis' : null].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="kosten-betrag text-body font-semibold text-foreground">
                {eintrag.betrag !== undefined && eintrag.waehrung ? <Preis betrag={eintrag.betrag} waehrung={eintrag.waehrung} /> : <span className="font-normal text-muted-foreground">ohne Preis</span>}
              </span>
              {onItem ? <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
            </>
          )
          const klasse = 'kosten-posten flex min-h-12 w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-left'
          return (
            <li key={eintrag.id} className="min-w-0">
              {onItem
                ? <button type="button" onClick={() => onItem(eintrag.id)} className={cn(klasse, 'rounded-control hover:bg-muted')}>{inhalt}</button>
                : <div className={klasse}>{inhalt}</div>}
            </li>
          )
        })}
      </ul>
    </details>
  )
}
