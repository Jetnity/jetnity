// lib/trips/reiseschritte.ts
//
// «Als Nächstes» in der Reiseübersicht: jeder offene Punkt genau einmal, mit
// einer direkten Handlung.
//
// Die Fachwahrheit bleibt, wo sie ist: Reiseprüfung (`tripAuditV1`), Hinweise
// (`attentionAbleiten`), Verbindungsbedarf (`mobilitaetsAbdeckung`) und Nächte
// (`unterkunftAbdeckung`). Dieses Modul fasst deren Ergebnisse nur nach dem
// zusammen, was jemand als Nächstes tut. Sechs einzelne Befunde zu derselben
// Reisestrecke werden damit zu einem Schritt; nichts davon wird neu bewertet.
//
// Was keinen eigenen Schritt hat (nicht prüfbar, noch unklar), steht im Bericht
// «Reise prüfen» und nicht hier. Es wird nie als erledigt ausgegeben: `fertig`
// zählt nur Bereiche, die die Ableitungen selbst als vollständig melden.

import { mobilitaetsAbdeckung, type Bewegungskante } from '@/lib/mobility/kanten'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { travellerSlots } from '@/lib/readiness/party'
import { bereichStatus, ungeplantePunkteLesen } from '@/lib/trips/arbeitsbereich'
import type { AttentionAbleitung, AttentionAktion } from '@/lib/trips/attention'
import { datumKurz } from '@/lib/trips/datum-anzeige'
import { naechteHalboffen, unterkunftAbdeckung } from '@/lib/trips/naechte-abdeckung'
import { orteAufzaehlen, ortKurz } from '@/lib/trips/reisetitel'
import type { AuditFinding, TripAuditReport } from '@/lib/trips/trip-audit-v1/audit'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import type { Trip, TripItem, TripItemKind } from '@/types/trips'

/** Vorbelegung für «Punkt hinzufügen». Nur bekannte Angaben, alles bleibt änderbar. */
export type EintragVorgabe = {
  kind: TripItemKind
  tagId: string
  titel?: string
  von?: { name: string; placeId: string | null }
  nach?: { name: string; placeId: string | null }
}

export type SchrittZiel =
  | { art: 'suchen'; kategorie: Suchkategorie; etappeId?: string; kanteId?: string }
  | { art: 'eintragen'; vorgabe: EintragVorgabe }
  | { art: 'reise-aendern'; bereich: 'zeitraum' | 'etappen' }
  | { art: 'oeffnen'; aktion: AttentionAktion }

export type SchrittAktion = { label: string; ziel: SchrittZiel }

export type SchrittSymbol = 'flug' | 'verbindung' | 'unterkunft' | 'aktivitaet' | 'kalender' | 'dokument' | 'warnung'

export type Reiseschritt = {
  id: string
  symbol: SchrittSymbol
  titel: string
  /** Kurze Zeilen, höchstens drei. Strecken stehen je auf einer Zeile. */
  zeilen: string[]
  haupt: SchrittAktion | null
  neben: SchrittAktion | null
  /** Ein Widerspruch oder eine Warnung. Steht vor den normalen Planungsschritten. */
  dringend: boolean
}

export type FertigerBereich = { id: 'anreise' | 'weiterreise' | 'unterkunft' | 'aktivitaeten' | 'dokumente'; text: string }

export type Reiseschritte = {
  schritte: Reiseschritt[]
  fertig: FertigerBereich[]
  /** Die Reise ist vorbei. Dann gibt es nichts mehr zu planen. */
  vergangen: boolean
}

const ZEILEN_MAX = 3

/** Name eines Streckenendes, wie die Etappe überall sonst heisst: «Panama-Stadt», nicht «Panama City». */
function endeName(reise: Trip, name: string, placeId: string | null): string {
  const etappe = reise.stages.find((kandidat) => kandidat.name === name && (!placeId || !kandidat.placeId || kandidat.placeId === placeId))
  return etappe ? gespeicherteEtappeAnzeigen(etappe) : ortKurz(name, placeId)
}

function streckenName(reise: Trip, kante: Bewegungskante): string {
  return `${endeName(reise, kante.originName, kante.originPlaceId)} → ${endeName(reise, kante.destinationName, kante.destinationPlaceId)}`
}

function strecke(reise: Trip, kante: Bewegungskante): string {
  return `${streckenName(reise, kante)}${kante.date ? ` · ${datumKurz(kante.date)}` : ''}`
}

function zeilenKuerzen(zeilen: string[], einzahl: string, mehrzahl: string): string[] {
  if (zeilen.length <= ZEILEN_MAX) return zeilen
  const rest = zeilen.length - (ZEILEN_MAX - 1)
  return [...zeilen.slice(0, ZEILEN_MAX - 1), `und ${rest} ${rest === 1 ? einzahl : mehrzahl}`]
}

/** Der Reisetag eines Datums. Nur ein eindeutiger Tag zählt, sonst wird keiner geraten. */
function tagAm(reise: Trip, datum: string | null, stageId?: string | null): string | null {
  if (!datum) return null
  const treffer = reise.days.filter((tag) => tag.dayDate === datum && (!stageId || tag.stageId === stageId))
  return treffer.length === 1 ? treffer[0]!.id : null
}

function eintragFuerStrecke(reise: Trip, kante: Bewegungskante, kind: 'flight' | 'transfer'): SchrittAktion | null {
  const tagId = tagAm(reise, kante.date)
  if (!tagId) return null
  const von = { name: kante.originName, placeId: kante.originPlaceId }
  const nach = { name: kante.destinationName, placeId: kante.destinationPlaceId }
  return {
    label: kind === 'flight' ? 'Flug ergänzen' : 'Verbindung eintragen',
    ziel: { art: 'eintragen', vorgabe: { kind, tagId, titel: streckenName(reise, kante), von, nach } },
  }
}

/**
 * Offen ist eine Strecke, wenn die Verbindungsableitung sie offen nennt und die
 * Reiseprüfung dazu keinen möglichen, aber unvollständigen Eintrag gefunden hat.
 */
function offeneStrecken(kanten: readonly Bewegungskante[], bericht: TripAuditReport): Bewegungskante[] {
  const unklar = new Set(bericht.findings
    .filter((fund) => fund.domain === 'mobility' && fund.state === 'unknown' && fund.refs.sectionId)
    .map((fund) => fund.refs.sectionId))
  return kanten.filter((kante) => kante.status === 'open' && !(kante.date && unklar.has(kante.id)))
}

/** Hinweise aus der Vorbereitung, die jetzt etwas ändern. «Noch nicht geprüft» gehört nicht dazu. */
const HINWEIS_SIGNALE: Record<string, { label: string; dringend: boolean }> = {
  'safety.critical_warning': { label: 'Hinweis ansehen', dringend: true },
  'safety.important_notice': { label: 'Hinweis ansehen', dringend: true },
  'seasonal.timing_check': { label: 'Hinweis ansehen', dringend: false },
  'seasonal.timing_notice': { label: 'Hinweis ansehen', dringend: false },
  'official.stale': { label: 'Erneut prüfen', dringend: false },
  'readiness.stale': { label: 'Erneut prüfen', dringend: false },
}

/** Widersprüche bei Preisen stehen in «Kosten» und werden hier nicht wiederholt. */
function istKonflikt(fund: AuditFinding): boolean {
  return fund.domain !== 'costs' && (fund.state === 'proven_conflict' || fund.state === 'possible_conflict')
}

function konfliktSchritt(fund: AuditFinding): Reiseschritt {
  const namen = [...new Set(fund.items?.flatMap((item) => item.title ? [item.title] : []) ?? [])]
  const zeit = fund.domain === 'time'
  return {
    id: fund.id, symbol: fund.domain === 'entry' ? 'dokument' : 'warnung', dringend: true, neben: null,
    titel: zeit ? (fund.state === 'proven_conflict' ? 'Zwei Termine überschneiden sich' : 'Zwei Termine könnten sich überschneiden') : fund.title,
    zeilen: zeit && namen.length > 0 ? [namen.join(' und ')] : [...(namen.length === 1 ? [namen[0]!] : []), fund.detail],
    haupt: fund.aktion ? { label: fund.domain === 'entry' ? 'Dokument ansehen' : 'Eintrag ansehen', ziel: { art: 'oeffnen', aktion: fund.aktion } } : null,
  }
}

export function reiseschritteAbleiten({
  reise,
  ohneTag = reise.ohneTag,
  bericht,
  attention,
  reisendeBearbeitbar,
  heute = null,
}: {
  reise: Trip
  ohneTag?: readonly TripItem[]
  bericht: TripAuditReport
  attention: AttentionAbleitung
  reisendeBearbeitbar: boolean
  /** Kalendertag des Geräts. Strecken und Nächte davor sind vorbei und kein Schritt mehr. */
  heute?: string | null
}): Reiseschritte {
  const ungeplant = ungeplantePunkteLesen(reise, ohneTag)
  const schritte: Reiseschritt[] = []
  const fertig: FertigerBereich[] = []
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const namen = etappen.map((etappe) => gespeicherteEtappeAnzeigen(etappe))

  // 1. Warnungen und Widersprüche, einzeln und zuerst.
  for (const punkt of attention.punkte) {
    const hinweis = HINWEIS_SIGNALE[punkt.signal]
    if (!hinweis) continue
    schritte.push({
      id: punkt.id, symbol: 'warnung', titel: punkt.titel, zeilen: [], dringend: hinweis.dringend, neben: null,
      haupt: { label: hinweis.label, ziel: { art: 'oeffnen', aktion: punkt.aktion ?? { art: 'bereich', bereich: 'uebersicht' } } },
    })
  }
  schritte.push(...bericht.findings.filter(istKonflikt).map(konfliktSchritt))
  schritte.sort((a, b) => Number(b.dringend) - Number(a.dringend))

  // 2. Ohne Zeitraum oder Aufteilung lassen sich Strecken und Nächte nicht zuordnen.
  if (!reise.startDate || !reise.endDate) {
    schritte.push({
      id: 'schritt:zeitraum', symbol: 'kalender', titel: 'Reisedaten festlegen', zeilen: ['Mit einem Zeitraum entstehen deine Reisetage.'],
      dringend: false, neben: null, haupt: { label: 'Zeitraum wählen', ziel: { art: 'reise-aendern', bereich: 'zeitraum' } },
    })
  }
  const ohneTage = etappen.filter((etappe) => !reise.days.some((tag) => tag.stageId === etappe.id))
  if (etappen.length > 1 && reise.days.some((tag) => !tag.stageId) && ohneTage.length > 0) {
    schritte.push({
      id: 'schritt:aufenthalte', symbol: 'kalender', titel: 'Aufenthalte festlegen',
      zeilen: [`Wie viele Tage bleibst du in ${orteAufzaehlen(ohneTage.map((etappe) => gespeicherteEtappeAnzeigen(etappe)), 4)}?`],
      dringend: false, neben: null, haupt: { label: 'Tage verteilen', ziel: { art: 'reise-aendern', bereich: 'etappen' } },
    })
  }

  // 3. Strecken: An- und Abreise als Flug, dazwischen als Verbindung.
  const verbindungen = mobilitaetsAbdeckung(reise, ungeplant)
  const offen = offeneStrecken(verbindungen.kanten, bericht).filter((kante) => !heute || !kante.date || kante.date >= heute)
  const reiseweg = (kante: Bewegungskante) => kante.art !== 'connection'
  const anreise = offen.filter(reiseweg)
  if (anreise.length > 0) {
    schritte.push({
      id: 'schritt:anreise', symbol: 'flug', titel: anreise.length > 1 ? 'Hin- und Rückreise planen' : anreise[0]!.art === 'outbound' ? 'Hinreise planen' : 'Rückreise planen',
      zeilen: anreise.map((kante) => strecke(reise, kante)), dringend: false,
      haupt: { label: 'Flug suchen', ziel: { art: 'suchen', kategorie: 'fluege' } },
      neben: eintragFuerStrecke(reise, anreise[0]!, 'flight'),
    })
  }
  const weiterreise = offen.filter((kante) => !reiseweg(kante))
  if (weiterreise.length > 0) {
    const erste = weiterreise[0]!
    const eintragen = eintragFuerStrecke(reise, erste, 'transfer')
    const suchen: SchrittAktion = { label: eintragen ? 'Verbindungen suchen' : 'Verbindung planen', ziel: { art: 'suchen', kategorie: 'verbindungen', kanteId: erste.id } }
    schritte.push({
      id: 'schritt:weiterreise', symbol: 'verbindung',
      titel: weiterreise.length === 1 ? `Weiterreise nach ${endeName(reise, erste.destinationName, erste.destinationPlaceId)} planen` : 'Weiterreise zwischen deinen Zielen planen',
      zeilen: zeilenKuerzen(weiterreise.map((kante) => strecke(reise, kante)), 'weitere Strecke', 'weitere Strecken'), dringend: false,
      haupt: eintragen ?? suchen, neben: eintragen ? suchen : null,
    })
  }
  if (verbindungen.bestimmbar && verbindungen.unzugeordnet.length === 0 && verbindungen.kanten.length > 0) {
    const geplant = (liste: Bewegungskante[]) => liste.length > 0 && liste.every((kante) => kante.status !== 'open' && kante.status !== 'unknown')
    if (geplant(verbindungen.kanten.filter(reiseweg))) fertig.push({ id: 'anreise', text: 'Hin- und Rückreise' })
    if (geplant(verbindungen.kanten.filter((kante) => !reiseweg(kante)))) fertig.push({ id: 'weiterreise', text: 'Weiterreise' })
  }

  // 4. Unterkunft. Fahrnächte zählen nicht; das hat die Reiseprüfung schon abgezogen.
  const naechte = unterkunftAbdeckung(reise, ungeplant)
  const luecken = bericht.findings.flatMap((fund) => {
    if (fund.domain !== 'lodging' || fund.state !== 'known_gap' || !('naechte' in fund.evidence)) return []
    const start = heute && fund.evidence.start < heute ? heute : fund.evidence.start
    const naechte = naechteHalboffen(start, fund.evidence.end).length
    return naechte > 0 ? [{ ...fund.evidence, start, naechte }] : []
  }).sort((a, b) => a.start.localeCompare(b.start))
  const offeneNaechte = luecken.reduce((summe, luecke) => summe + luecke.naechte, 0)
  const nochKeine = naechte.aufenthalte.length === 0
  if (offeneNaechte > 0 || (nochKeine && !naechte.bekannt && (naechte.kalenderNaechte ?? 0) > 0)) {
    const erste = luecken.find((luecke) => luecke.stageId)
    const ortsnamen = [...new Set(luecken.flatMap((luecke) => luecke.stageName ? [luecke.stageName] : []))]
      .map((name) => gespeicherteEtappeAnzeigen(etappen.find((etappe) => etappe.name === name) ?? { name }))
    const anzahl = offeneNaechte || naechte.kalenderNaechte!
    const tagId = erste ? tagAm(reise, erste.start, erste.stageId) : null
    schritte.push({
      id: 'schritt:unterkunft', symbol: 'unterkunft', titel: 'Unterkunft planen',
      zeilen: [`${anzahl === 1 ? '1 Nacht ist' : `${anzahl} Nächte sind`} noch offen${ortsnamen.length ? `: ${orteAufzaehlen(ortsnamen, 4)}` : ''}`],
      dringend: false,
      haupt: { label: 'Unterkunft suchen', ziel: { art: 'suchen', kategorie: 'unterkunft', ...((erste?.stageId ?? etappen[0]?.id) && { etappeId: erste?.stageId ?? etappen[0]!.id }) } },
      neben: tagId ? { label: 'Selbst eintragen', ziel: { art: 'eintragen', vorgabe: { kind: 'stay', tagId } } } : null,
    })
  } else if (naechte.bekannt && (naechte.naechteGesamt ?? 0) > 0 && naechte.naechteAbgedeckt === naechte.naechteGesamt) {
    fertig.push({ id: 'unterkunft', text: naechte.naechteGesamt === 1 ? 'Unterkunft' : `Unterkunft für ${naechte.naechteGesamt} Nächte` })
  }

  // Einträge ohne Reisetag, zusammengefasst.
  const ohneZuordnung = bericht.findings.filter((fund) => fund.domain === 'stays' && 'status' in fund.evidence && fund.evidence.status === 'zuordnung')
  if (ohneZuordnung.length > 0) {
    const erster = ohneZuordnung[0]!
    schritte.push({
      id: 'schritt:einplanen', symbol: 'kalender', dringend: false, neben: null,
      titel: ohneZuordnung.length === 1 ? '1 Eintrag einem Tag zuordnen' : `${ohneZuordnung.length} Einträge einem Tag zuordnen`,
      zeilen: zeilenKuerzen(ohneZuordnung.flatMap((fund) => fund.items?.[0]?.title ? [fund.items[0].title] : []), 'weiterer', 'weitere'),
      haupt: erster.aktion ? { label: 'Einplanen', ziel: { art: 'oeffnen', aktion: erster.aktion } } : null,
    })
  }

  // 5. Angaben der Reisenden für Einreise und Dokumente.
  const ohneAngaben = travellerSlots(reise).filter((slot) => slot.applicable && slot.missingFacts.includes('nationality'))
  const dokumentBefunde = bericht.findings.filter((fund) => fund.domain === 'entry' && fund.state === 'missing_data')
  const personen = Math.max(ohneAngaben.length, dokumentBefunde.length)
  if (reisendeBearbeitbar && personen > 0) {
    const einzeln = personen === 1 ? (ohneAngaben[0]?.clientRef ?? dokumentBefunde[0]?.refs.travellerClientRef) : undefined
    schritte.push({
      id: 'schritt:dokumente', symbol: 'dokument', titel: 'Reisedokumente ergänzen',
      zeilen: [ohneAngaben.length > 0
        ? `Für ${ohneAngaben.length === 1 ? '1 reisende Person' : `${ohneAngaben.length} Reisende`} fehlt noch die Staatsangehörigkeit.`
        : `Für ${personen === 1 ? '1 reisende Person' : `${personen} Reisende`} fehlen noch Angaben zum Reisedokument.`],
      dringend: false, neben: null,
      haupt: { label: 'Angaben ergänzen', ziel: { art: 'oeffnen', aktion: { art: 'bereich', bereich: 'uebersicht',
        preparationZiel: { bereich: 'reisende-dokumente', ...(einzeln && { travellerClientRef: einzeln }) } } } },
    })
  } else if (personen === 0 && (reise.party?.length ?? 0) > 0) {
    fertig.push({ id: 'dokumente', text: 'Angaben der Reisenden' })
  }

  // 6. Erlebnisse sind freiwillig. Der Schritt erscheint nur, solange noch keines im Plan steht.
  const aktivitaeten = bereichStatus(reise, ungeplant).find((eintrag) => eintrag.bereich === 'aktivitaeten')
  if (aktivitaeten && aktivitaeten.anzahl > 0) {
    fertig.push({ id: 'aktivitaeten', text: aktivitaeten.anzahl === 1 ? '1 Aktivität' : `${aktivitaeten.anzahl} Aktivitäten` })
  } else if (etappen.length > 0) {
    schritte.push({
      id: 'schritt:aktivitaeten', symbol: 'aktivitaet', titel: 'Erste Erlebnisse sammeln',
      zeilen: [`Was möchtest du in ${orteAufzaehlen(namen, 3)} erleben?`], dringend: false,
      haupt: { label: 'Aktivitäten entdecken', ziel: { art: 'suchen', kategorie: 'aktivitaeten', etappeId: etappen[0]!.id } },
      neben: reise.days[0] ? { label: 'Selbst eintragen', ziel: { art: 'eintragen', vorgabe: { kind: 'activity', tagId: reise.days[0].id } } } : null,
    })
  }

  const vergangen = Boolean(heute && reise.endDate && reise.endDate < heute)
  return { schritte: vergangen ? [] : schritte, fertig, vergangen }
}
