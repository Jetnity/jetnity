// lib/trips/organisieren/offen.ts
//
// Womit eine Suche in Organisieren beginnt: offene Strecken und offene Nächte
// dieser Reise. Beides kommt aus denselben Ableitungen wie «Als Nächstes» in der
// Übersicht (Reiseprüfung, `offeneStrecken`) und wird hier nicht neu bewertet.
// Eine Vorbelegung ist nie mehr als das, was die Reise schon sagt; Fehlendes bleibt leer.

import { mobilitaetsAbdeckung, type Bewegungskante } from '@/lib/mobility/kanten'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { ungeplantePunkteLesen } from '@/lib/trips/arbeitsbereich'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { naechteHalboffen, unterkunftAbdeckung, type UnterkunftLuecke } from '@/lib/trips/naechte-abdeckung'
import type { Flugart } from '@/lib/trips/organisieren/booking-flug'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import { orteAufzaehlen, ortKurz, streckenName } from '@/lib/trips/reisetitel'
import { offeneStrecken, uebersprungeneStrecken } from '@/lib/trips/reiseschritte'
import { tripAuditV1, type TripAuditReport } from '@/lib/trips/trip-audit-v1/audit'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import type { Trip, TripItem, TripItemKind, TripStage } from '@/types/trips'

export type OffenInReise = {
  /** Offene Strecken in der Reihenfolge der Reise: Hinreise, Weiterreisen, Rückreise. */
  strecken: Bewegungskante[]
  /** Alle Strecken der Reise. Leer, solange Abreiseort oder Ziele fehlen. */
  alleStrecken: Bewegungskante[]
  naechte: UnterkunftLuecke[]
}

/** Der Reisetag eines Datums. Nur ein eindeutiger Tag zählt, sonst wird keiner geraten. */
function tagAm(reise: Trip, datum: string | null, stageId?: string | null): string | null {
  if (!datum) return null
  const treffer = reise.days.filter((tag) => tag.dayDate === datum && (!stageId || tag.stageId === stageId))
  return treffer.length === 1 ? treffer[0]!.id : null
}

/**
 * Offen ist eine Strecke, wenn die Reiseprüfung sie offen nennt. Dieselbe Ableitung
 * wie «Als Nächstes». Vergangene Daten filtert der Aufrufer.
 */
function offeneStreckenHeute(reise: Trip, kanten: readonly Bewegungskante[], bericht: TripAuditReport, ungeplant: readonly TripItem[], heute: string | null): Bewegungskante[] {
  return offeneStrecken(reise, kanten, uebersprungeneStrecken(reise), bericht, ungeplant)
    .filter((kante) => !heute || !kante.date || kante.date >= heute)
}

/** Offene Nächte in der Reihenfolge der Reise. Der Bericht ordnet nach Kennung, nicht nach Datum. */
function offeneNaechte(reise: Trip, ohneTag: readonly TripItem[], bericht: TripAuditReport, heute: string | null): UnterkunftLuecke[] {
  const lodging = bericht.sections.find((bereich) => bereich.domain === 'lodging')?.coverage
  const ausgewertet = lodging !== undefined && lodging !== 'not_run' && lodging !== 'error'
  const roh = ausgewertet
    ? bericht.findings.flatMap((fund) => fund.domain === 'lodging' && fund.state === 'known_gap' && 'naechte' in fund.evidence ? [fund.evidence] : [])
    : unterkunftAbdeckung(reise, ohneTag).luecken.filter((luecke) => luecke.stageId)
  return roh.flatMap((luecke) => {
    const start = heute && luecke.start < heute ? heute : luecke.start
    const naechte = naechteHalboffen(start, luecke.end).length
    return naechte > 0 ? [{ ...luecke, start, naechte }] : []
  }).sort((a, b) => a.start.localeCompare(b.start))
}

export function offenInReise(reise: Trip, ohneTag: readonly TripItem[], heute: string | null = null): OffenInReise {
  const ungeplant = ungeplantePunkteLesen(reise, ohneTag)
  const bericht = tripAuditV1(reise, ungeplant, {})
  const alleStrecken = mobilitaetsAbdeckung(reise, ungeplant).kanten
  return {
    alleStrecken,
    strecken: offeneStreckenHeute(reise, alleStrecken, bericht, ungeplant, heute),
    naechte: offeneNaechte(reise, ungeplant, bericht, heute),
  }
}

/** Ein Ende einer Flugstrecke: die Etappe oder der Abreiseort, nie ein geratener Flughafen. */
export type Flugende = { name: string | null; anzeige: string | null; placeId: string | null; etappe?: TripStage }

export type Flugstrecke = {
  /** `beide`, `hin`, `rueck` oder die Kennung einer Weiterreise. */
  id: string
  text: string
  art: Flugart
  von: Flugende
  nach: Flugende
  rueckflugAb: Flugende
  hin: string
  rueck: string
}

const KEIN_ENDE: Flugende = { name: null, anzeige: null, placeId: null }

function etappenEnde(etappe: TripStage | undefined): Flugende {
  return etappe ? { name: etappe.name, anzeige: gespeicherteEtappeAnzeigen(etappe), placeId: etappe.placeId, etappe } : KEIN_ENDE
}

function gleicherOrt(a: TripStage, b: TripStage): boolean {
  return (a.placeId ?? a.name) === (b.placeId ?? b.name)
}

/**
 * Flugstrecken dieser Reise für die Auswahl über den Feldern. Weiterreisen erscheinen nur, solange sie offen sind.
 */
export function flugstrecken(reise: Trip, offen: OffenInReise): Flugstrecke[] {
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const erste = etappen[0]
  const letzte = etappen.at(-1)
  const start: Flugende = {
    name: reise.origin, anzeige: reise.origin ? ortKurz(reise.origin, reise.originPlaceId) : null, placeId: reise.originPlaceId,
  }
  // Abflugtage: hin am ersten Reisetag (die Ankunft kann einen Tag später sein), zurück am letzten Tag am Ziel.
  const hin = reise.startDate ?? offen.alleStrecken.find((kante) => kante.art === 'outbound')?.date ?? ''
  const rueck = offen.alleStrecken.find((kante) => kante.art === 'return')?.date ?? reise.endDate ?? ''
  const an = etappenEnde(erste)
  const ab = etappenEnde(letzte)
  const andererRueckort = Boolean(erste && letzte && !gleicherOrt(erste, letzte))
  return [
    {
      id: 'beide', text: 'Hin- und Rückflug', art: andererRueckort ? 'gabel' : 'retour',
      von: start, nach: an, rueckflugAb: andererRueckort ? ab : KEIN_ENDE, hin, rueck,
    },
    { id: 'hin', text: 'Nur Hinflug', art: 'einfach', von: start, nach: an, rueckflugAb: KEIN_ENDE, hin, rueck: '' },
    { id: 'rueck', text: 'Nur Rückflug', art: 'einfach', von: ab, nach: start, rueckflugAb: KEIN_ENDE, hin: rueck, rueck: '' },
    ...offen.strecken.filter((kante) => kante.art === 'connection').map((kante): Flugstrecke => {
      const [, vonId, nachId] = kante.id.split(':')
      return {
        id: kante.id, text: streckenName(reise, kante), art: 'einfach',
        von: etappenEnde(etappen.find((etappe) => etappe.id === vonId)),
        nach: etappenEnde(etappen.find((etappe) => etappe.id === nachId)),
        rueckflugAb: KEIN_ENDE, hin: kante.date ?? '', rueck: '',
      }
    }),
  ]
}

/** Die Strecke, mit der die Flugsuche beginnt: genau das, was von An- und Rückreise noch fehlt. */
export function flugVorauswahl(reise: Trip, offen: OffenInReise): string {
  const hin = offen.strecken.some((kante) => kante.art === 'outbound')
  const rueck = offen.strecken.some((kante) => kante.art === 'return')
  if (hin !== rueck) return hin ? 'hin' : 'rueck'
  return reise.endDate ? 'beide' : 'hin'
}

/** Kennung einer offenen Lücke. Zwei Lücken im selben Aufenthalt bleiben unterscheidbar. */
function lueckenId(luecke: UnterkunftLuecke): string {
  return `${luecke.stageId ?? ''}:${luecke.start}`
}

/**
 * Offene Nächte, die sich suchen lassen: ein bekannter Aufenthalt und eigene Daten.
 * Deckt eine Lücke den ganzen Aufenthalt, bleibt es beim Zeitraum der Etappe.
 */
export function suchbareLuecken(reise: Trip, offen: OffenInReise): { id: string; etappe: TripStage; anreise: string; abreise: string; naechte: number; text: string }[] {
  return offen.naechte.flatMap((luecke) => {
    const etappe = reise.stages.find((kandidat) => kandidat.id === luecke.stageId)
    if (!etappe) return []
    const zeitraum = etappenZeitraumAnzeigen(luecke.start, luecke.end)
    return [{
      id: lueckenId(luecke), etappe, anreise: luecke.start, abreise: luecke.end, naechte: luecke.naechte,
      text: `${gespeicherteEtappeAnzeigen(etappe)}${zeitraum ? ` · ${zeitraum}` : ''}`,
    }]
  })
}

const NOCH_NICHTS: Record<Suchkategorie, string> = {
  fluege: 'Noch kein Flug in deiner Reise.',
  unterkunft: 'Noch keine Unterkunft in deiner Reise.',
  aktivitaeten: 'Noch keine Aktivität in deiner Reise.',
  verbindungen: 'Noch keine Verbindung in deiner Reise.',
  mietwagen: 'Noch kein Mietwagen in deiner Reise.',
}

/** Bestand ist keine Aussage über die Vollständigkeit der Reise. */
function lueckenSatz(reise: Trip, kategorie: Suchkategorie, offen: OffenInReise): string | null {
  if (kategorie === 'fluege') {
    const hin = offen.strecken.some((kante) => kante.art === 'outbound')
    const rueck = offen.strecken.some((kante) => kante.art === 'return')
    if (hin && rueck) return 'Hin- und Rückreise sind noch offen.'
    if (hin) return 'Die Hinreise ist noch offen.'
    if (rueck) return 'Die Rückreise ist noch offen.'
  }
  if (kategorie === 'unterkunft' && offen.naechte.length > 0) {
    const naechte = offen.naechte.reduce((summe, luecke) => summe + luecke.naechte, 0)
    const orte = [...new Set(offen.naechte.flatMap((luecke) => {
      const etappe = reise.stages.find((kandidat) => kandidat.id === luecke.stageId)
      return etappe ? [gespeicherteEtappeAnzeigen(etappe)] : []
    }))]
    return `${naechte === 1 ? '1 Nacht ist' : naechte + ' Nächte sind'} noch offen${orte.length ? `: ${orteAufzaehlen(orte, 4)}` : ''}.`
  }
  if (kategorie === 'verbindungen') {
    const weiter = offen.strecken.filter((kante) => kante.art === 'connection').length
    if (weiter > 0) return `${weiter === 1 ? 'Eine Strecke' : weiter + ' Strecken'} zwischen deinen Zielen ${weiter === 1 ? 'ist' : 'sind'} noch offen.`
  }
  return null
}

export function offenSatz(reise: Trip, kategorie: Suchkategorie, offen: OffenInReise, eingetragen: number): string {
  const bestand = !eingetragen ? NOCH_NICHTS[kategorie]
    : eingetragen === 1 ? '1 Eintrag in deiner Reise.' : `${eingetragen} Einträge in deiner Reise.`
  return [bestand, lueckenSatz(reise, kategorie, offen)].filter(Boolean).join(' ')
}

const EINTRAG_ART: Record<Suchkategorie, TripItemKind> = {
  fluege: 'flight', unterkunft: 'stay', aktivitaeten: 'activity', verbindungen: 'transfer', mietwagen: 'rental_car',
}

/**
 * Vorbelegung für «Selbst eintragen». Der Tag folgt dem Datum der Suche, sonst dem ersten Tag des Aufenthalts und
 * zuletzt dem ersten Reisetag. Ohne Reisetage gibt es keinen Eintrag und damit keinen Knopf.
 */
export function eintragVorgabe(reise: Trip, kategorie: Suchkategorie, wahl: {
  datum?: string | null
  etappeId?: string | null
  bis?: string | null
  von?: Flugende
  nach?: Flugende
} = {}): EintragVorgabe | null {
  const tage = [...reise.days].sort((a, b) => a.dayIndex - b.dayIndex)
  const tagId = tagAm(reise, wahl.datum ?? null, wahl.etappeId)
    ?? tagAm(reise, wahl.datum ?? null)
    ?? tage.find((tag) => wahl.etappeId && tag.stageId === wahl.etappeId)?.id
    ?? tage[0]?.id
  if (!tagId) return null
  const { von, nach } = wahl
  const strecke = von?.name && nach?.name ? {
    titel: `${von.anzeige ?? von.name} → ${nach.anzeige ?? nach.name}`,
    von: { name: von.name, placeId: von.placeId }, nach: { name: nach.name, placeId: nach.placeId },
  } : null
  return { kind: EINTRAG_ART[kategorie], tagId, ...(wahl.bis ? { bis: wahl.bis } : {}), ...strecke }
}
