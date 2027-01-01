import { leistungsstand } from '@/lib/trips/angebot-buchung-anzeige'
import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { tagText, ueberschneidungenJeEintrag, verschiebeAenderung } from '@/lib/trips/reiseplan'
import { allePlanpunkte, punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { tripZeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import type { Trip, TripItem } from '@/types/trips'

function platzierungText(punkt: TripItem) {
  const folge = leistungsstand(punkt) === 'vom_nutzer_markiert'
    ? 'Deine Buchung bleibt unverändert.'
    : punkt.kind === 'flight' ? 'Die Flugdaten bleiben unverändert.' : 'Alle Angaben bleiben unverändert.'
  return `Nur der Platz im Plan ändert sich. ${folge}`
}

/** Dieselbe Änderung wie in TripWorkspacePlan, ohne Schreibauftrag oder eigenen Kalender. */
export function verschiebeVorschau(reise: Trip, punkt: TripItem, ziel: string) {
  if (!ziel || ziel === punkt.dayId) return null
  const von = reise.days.find(tag => tag.id === punkt.dayId) ?? null
  const nach = reise.days.find(tag => tag.id === ziel)
  if (!nach) return null

  const aenderung = verschiebeAenderung(punkt, von, nach)
  const termin = aenderung.art === 'inhalt' ? aenderung.inhalt : null
  const datumWechselt = termin && (termin.startsOn !== punkt.startsOn || termin.endsOn !== punkt.endsOn)
  const bisher = datumWechselt && reisezeitraumAnzeigen(punkt.startsOn, punkt.endsOn ?? punkt.startsOn)
  const neu = datumWechselt && reisezeitraumAnzeigen(termin.startsOn, termin.endsOn ?? termin.startsOn)

  // punktAendern liefert einen neuen Graphen und prüft Original und Ziel.
  // Bei veraltetem Stand weder Konflikte erfinden noch Konfliktfreiheit behaupten.
  let plan: Trip | null
  try {
    plan = punktAendern(reise, punkt, aenderung)
  } catch {
    plan = null
  }
  const konflikte = plan
    ? ueberschneidungenJeEintrag(tripZeitpruefung(plan), allePlanpunkte(plan), plan.days).get(punkt.id) ?? []
    : null

  return {
    bisher: von ? (bisher ? `Tag ${von.dayIndex} · ${bisher}` : tagText(von)) : 'Noch ohne Tag',
    neu: neu ? `Tag ${nach.dayIndex} · ${neu}` : tagText(nach),
    hinweis: !termin ? platzierungText(punkt)
      : !datumWechselt ? 'Das Datum bleibt gleich.'
        : punkt.startsAt ? 'Die Uhrzeiten bleiben gleich.' : null,
    konflikte,
  }
}
