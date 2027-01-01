import { Preis } from '@/components/ui/preis'
import { StatusSiegel } from '@/components/ui/status-siegel'
import type { CommercialProvenance } from '@/lib/commercial-provenance/domain'
import { gespeicherterPreis } from '@/lib/trips/kostenbild'
import { W3_STATUS_ERKLAERUNG, W3_STATUS_TEXT, leistungsstand, leistungsstandText, preisstandText, suchzeitText, type AktuellerLeistungsstand } from '@/lib/trips/angebot-buchung-anzeige'
import { herkunftAnzeige, preisnachweisLesen, zeitpunktAnzeige, type PlanpunktMitPreisnachweis } from '@/lib/trips/preiszeitpunkt-herkunft'
import type { TripItem } from '@/types/trips'

/** Buchungsstand als Siegel. Die Erklärung zur eigenen Markierung steht im Tooltip und für Screenreader. */
export function LeistungsStatus({ stand, text = W3_STATUS_TEXT[stand] }: { stand: AktuellerLeistungsstand; text?: string }) {
  const erklaerung = W3_STATUS_ERKLAERUNG[stand]
  return <span data-w3-leistungsstand={stand} title={erklaerung} className="inline-flex min-w-0 max-w-full">
    <StatusSiegel ton={stand === 'vom_nutzer_markiert' ? 'gebucht' : 'gewaehlt'} className="min-w-0 whitespace-normal break-words text-left">{text}</StatusSiegel>
    {erklaerung ? <span className="sr-only"> {erklaerung}</span> : null}
  </span>
}

/** Buchungsstand eines Eintrags im Plan. Eigene Aktivitäten und Notizen heissen «Geplant», weil es nichts zu buchen gibt. */
export function PlanpunktStatus({ punkt }: { punkt: TripItem }) {
  return <LeistungsStatus stand={leistungsstand(punkt)} text={leistungsstandText(punkt)} />
}

/** Preisstand eines Angebots: Zeitpunkt der Suche, sonst der Verweis auf den Anbieter. Nie ein erfundener Stand. */
export function PreisstandHinweis({ suchzeit }: { suchzeit?: number | null }) {
  return <span data-w3-preisstand={suchzeitText(suchzeit) ? 'suche' : 'unbekannt'} className="block min-w-0 max-w-prose break-words text-meta text-muted-foreground [overflow-wrap:anywhere]">
    {preisstandText(suchzeit)}
  </span>
}

/** Gespeicherter Preis eines Eintrags. Ohne Preis steht hier nichts: Eine fehlende Angabe braucht keinen Hinweis. */
export function GespeicherterPreisstand({ punkt, provenance }: { punkt: Parameters<typeof gespeicherterPreis>[0] & Partial<PlanpunktMitPreisnachweis>; provenance?: CommercialProvenance | null }) {
  const preis = gespeicherterPreis(punkt)
  // Product display has no authorized trip-item provenance readback yet.
  // A caller-supplied object is not a trusted plan-point binding.
  void provenance
  if (preis.art !== 'preis') return null
  const nachweis = preisnachweisLesen(punkt as Partial<PlanpunktMitPreisnachweis>)
  const hatNachweis = Boolean(nachweis && (Object.hasOwn(punkt, 'priceOrigin') || Object.hasOwn(punkt, 'priceAsOf')))
  return <span className="mt-1 block min-w-0 break-words text-meta text-muted-foreground [overflow-wrap:anywhere]" data-preisnachweis={hatNachweis ? nachweis!.herkunft.art : 'legacy'}>
    <Preis betrag={preis.betrag} waehrung={preis.waehrung} className="text-body font-semibold text-foreground" />
    {' · '}{preis.quelle === 'nutzer' ? 'eigener Preis für den ganzen Aufenthalt' : 'gespeicherter Preis'}
    {hatNachweis && nachweis ? <span className="block max-w-prose">{herkunftAnzeige(nachweis.herkunft)} · {zeitpunktAnzeige(nachweis)}</span> : <PreisstandHinweis />}
  </span>
}

/** Dezente Organisieren-Offenlegung bei der Suchüberschrift. Wortlaut bleibt über alle fünf Reiter gleich. */
export const ORGANISIEREN_HINWEIS =
  'Preise und Verfügbarkeit beim Anbieter. Gebucht ist erst, was der Anbieter bestätigt. Jetnity kann eine Provision erhalten.'

/** Ein Satz über einer Liste externer Angebote, statt desselben Hinweises auf jeder Karte. `provision`: Die Links sind Partnerlinks. `kompakt`: Organisieren, bei der Suchüberschrift. */
export function ExterneAngeboteHinweis({ provision = false, kompakt = false }: { provision?: boolean; kompakt?: boolean }) {
  if (kompakt) {
    return <p data-externe-angebote="" className="max-w-none text-meta leading-5 text-muted-foreground">
      {ORGANISIEREN_HINWEIS}
    </p>
  }
  return <p data-externe-angebote="" className="max-w-prose text-meta text-muted-foreground">
    Preise und Verfügbarkeit kommen vom jeweiligen Anbieter. Gebucht ist erst, was dir der Anbieter bestätigt.
    {provision ? ' Bei einer Buchung kann Jetnity eine Provision erhalten.' : null}
  </p>
}
