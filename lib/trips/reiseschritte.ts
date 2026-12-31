// lib/trips/reiseschritte.ts
//
// «Noch zu erledigen» in der Reiseübersicht: jeder offene Punkt genau einmal, mit
// einer direkten Handlung.
//
// Die Fachwahrheit bleibt, wo sie ist: Reiseprüfung (`tripAuditV1`), Hinweise
// (`attentionAbleiten`) und Nächte (`unterkunftAbdeckung`). Dieses Modul fasst
// deren Ergebnisse nur nach dem zusammen, was jemand als Nächstes tut. Sechs
// einzelne Befunde zu derselben Reisestrecke werden damit zu einem Schritt;
// nichts davon wird neu bewertet.
//
// Was keinen eigenen Schritt hat (nicht prüfbar, noch unklar), steht im Bericht
// «Reise prüfen» und nicht hier. Es wird nie als erledigt ausgegeben: `fertig`
// zählt nur Bereiche, die die Prüfung ohne offenen oder unklaren Rest meldet, und
// `vollstaendig` ist die Reise erst, wenn das für jeden Bereich des Plans gilt.

import { mobilitaetsAbdeckung, type Bewegungskante } from '@/lib/mobility/kanten'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { travellerSlots } from '@/lib/readiness/party'
import { bereichStatus, ungeplantePunkteLesen } from '@/lib/trips/arbeitsbereich'
import type { AttentionAbleitung, AttentionAktion, AttentionPunkt } from '@/lib/trips/attention'
import { aufenthalte } from '@/lib/trips/aufenthalt'
import { datumKurz } from '@/lib/trips/datum-anzeige'
import { istManuellerFlug } from '@/lib/trips/flug-manuell'
import { naechteHalboffen, unterkunftAbdeckung } from '@/lib/trips/naechte-abdeckung'
import { orteAufzaehlen, streckenende, streckenName } from '@/lib/trips/reisetitel'
import type { AuditDomain, AuditFinding, TripAuditReport } from '@/lib/trips/trip-audit-v1/audit'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import type { Trip, TripItem, TripItemKind } from '@/types/trips'

/** Vorbelegung für «Punkt hinzufügen». Nur bekannte Angaben, alles bleibt änderbar. */
export type EintragVorgabe = {
  kind: TripItemKind
  tagId: string
  /** Enddatum, wenn es feststeht: Ende der offenen Nächte oder Ankunft am Abreisetag. Ohne lässt sich der Eintrag nicht zuordnen. */
  bis?: string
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
  /** Kein Schritt offen und jeder Bereich des Plans geprüft. Sonst bleibt etwas unklar, auch ohne Schritt. */
  vollstaendig: boolean
  /** Die Reise ist vorbei. Dann gibt es nichts mehr zu planen. */
  vergangen: boolean
}

const ZEILEN_MAX = 3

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
  const amSelbenTag = kind === 'transfer' && reise.stages.some((etappe) => etappe.name === kante.originName && etappe.departureDate === kante.date)
  return {
    label: kind === 'flight' ? 'Flug ergänzen' : 'Verbindung eintragen',
    ziel: { art: 'eintragen', vorgabe: { kind, tagId, titel: streckenName(reise, kante), von, nach, ...(amSelbenTag && { bis: kante.date! }) } },
  }
}

/** Der Bereich wurde geprüft. Abgebrochene und fehlgeschlagene Prüfungen sagen nichts aus. */
function ausgewertet(bericht: TripAuditReport, domain: AuditDomain): boolean {
  const stand = bericht.sections.find((bereich) => bereich.domain === domain)?.coverage
  return stand !== undefined && stand !== 'not_run' && stand !== 'error'
}

/** Ohne Rest geprüft: kein unklarer Teil, keine Berichtsgrenze, kein Fehler. */
function ohneRest(bericht: TripAuditReport, ...bereiche: readonly AuditDomain[]): boolean {
  return bericht.omittedFindings === 0
    && bereiche.every((domain) => bericht.sections.some((bereich) => bereich.domain === domain && bereich.coverage === 'complete'))
}

/** Selbst eingetragene Flüge, denen die Route noch fehlt. Bis dahin haben sie kein Datum. */
function fluegeOhneRoute(reise: Trip, ungeplant: readonly TripItem[]): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...ungeplant]
    .filter((punkt) => istManuellerFlug(punkt) && !punkt.startsOn && !punkt.routeItinerary?.legs.length)
}

/**
 * Strecken aus der Reihenfolge der Ziele, die der Tagesplan überspringt. Führt er von Bangkok nach
 * Chiang Mai und zurück, bevor es nach Phuket geht, gibt es keine Strecke Chiang Mai → Phuket. Die
 * Prüfung nennt sie trotzdem. Sie wird kein Schritt, gilt aber auch nicht als geplant.
 */
export function uebersprungeneStrecken(reise: Trip): Set<string> {
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const nummer = new Map(reise.days.map((tag) => [tag.id, tag.dayIndex]))
  const besuche = aufenthalte(reise).filter((besuch) => besuch.dayIds.length > 0).map((besuch) => ({
    stelle: etappen.indexOf(besuch.stage), ab: nummer.get(besuch.dayIds[0]!)!, bis: nummer.get(besuch.dayIds.at(-1)!)!,
  }))
  const folge = besuche.slice(1).map((nach, index) => ({ von: besuche[index]!, nach }))
  return new Set(etappen.slice(1).flatMap((etappe, index) => {
    const imPlan = folge.some(({ von, nach }) => von.stelle === index && nach.stelle === index + 1)
    const sprung = folge.some(({ von, nach }) => von.stelle <= index && nach.stelle > index && nach.ab === von.bis + 1)
    return sprung && !imPlan ? [`connection:${etappen[index]!.id}:${etappe.id}`] : []
  }))
}

/**
 * Offene Strecken, wie die Reiseprüfung sie nennt: An- und Rückreise als Kante, jeder
 * Wechsel zwischen zwei Aufenthalten für sich, auch beim zweiten Besuch desselben Orts.
 * `mobilitaetsAbdeckung` allein reicht dafür nicht: Sie kennt weder Flugteile noch
 * Nachtfahrten, und ein einziger nicht zuordenbarer Transfer macht dort alles unklar.
 * Sie springt nur ein, wenn die Prüfung diese Bereiche nicht auswerten konnte.
 *
 * Ein Flug ohne Route könnte für die Prüfung jede Strecke sein. Hier zählt der Reisetag, an
 * dem er steht: Dort ist die Strecke begonnen, an allen anderen Tagen bleibt sie offen.
 */
export function offeneStrecken(reise: Trip, kanten: readonly Bewegungskante[], uebersprungen: ReadonlySet<string>, bericht: TripAuditReport, ungeplant: readonly TripItem[]): Bewegungskante[] {
  if (!ausgewertet(bericht, 'mobility') || !ausgewertet(bericht, 'stays')) {
    return kanten.filter((kante) => kante.status === 'open' && !uebersprungen.has(kante.id))
  }
  const fluege = fluegeOhneRoute(reise, ungeplant)
  const begonnen = (...tagIds: readonly (string | null)[]) => fluege.some((flug) => !flug.dayId || tagIds.includes(flug.dayId))
  const nurOhneRoute = fluege.length > 0 && bericht.findings.every((fund) => fund.domain !== 'flights' || fund.state !== 'not_evaluable'
    || fund.refs.itemIds?.every((id) => fluege.some((flug) => flug.id === id)))
  const besuche = aufenthalte(reise)
  const wechsel = bericht.findings.flatMap((fund) => {
    if (fund.domain !== 'stays' || !('status' in fund.evidence) || fund.evidence.status !== 'weg') return []
    const tagIds = fund.refs.dayIds ?? []
    const [von, nach] = tagIds.map((id) => besuche.find((besuch) => besuch.dayIds.includes(id)))
    const ankunft = reise.days.find((tag) => tag.id === tagIds[1])
    if (!von || !nach || !ankunft) return []
    const id = `connection:${von.stage.id}:${nach.stage.id}`
    const offen = fund.state === 'known_gap'
      || (nurOhneRoute && !begonnen(...tagIds) && kanten.some((kante) => kante.id === id && kante.status === 'open'))
    if (!offen) return []
    // Das Datum des Aufenthalts gilt nur für den einzigen Besuch. Ein zweiter hat seinen eigenen ersten Tag.
    const einmalig = besuche.filter((besuch) => besuch.stage.id === nach.stage.id).length === 1
    const kante: Bewegungskante = {
      id, art: 'connection', status: 'open',
      originName: von.stage.name, originPlaceId: von.stage.placeId,
      destinationName: nach.stage.name, destinationPlaceId: nach.stage.placeId,
      date: (einmalig ? nach.stage.arrivalDate : null) ?? ankunft.dayDate,
      flightItem: null, mobilityItem: null, durationMinutes: null,
    }
    return [{ kante, tag: ankunft.dayIndex }]
  }).sort((a, b) => a.tag - b.tag)
  const einzeln = new Set(bericht.findings.flatMap((fund) => fund.domain === 'mobility' && fund.state === 'known_gap' && fund.refs.sectionId ? [fund.refs.sectionId] : []))
  return [
    ...kanten.filter((kante) => einzeln.has(kante.id) && !uebersprungen.has(kante.id) && !begonnen(tagAm(reise, kante.date))),
    ...wechsel.map(({ kante }) => kante),
  ].sort((a, b) => (a.date ?? '\uffff').localeCompare(b.date ?? '\uffff'))
}

/** Hinweise, die jetzt etwas ändern. «Noch nicht geprüft» gehört nicht dazu. */
const HINWEIS_SIGNALE: Record<string, { label: string; dringend: boolean }> = {
  'safety.critical_warning': { label: 'Hinweis ansehen', dringend: true },
  'safety.important_notice': { label: 'Hinweis ansehen', dringend: true },
  'seasonal.timing_check': { label: 'Hinweis ansehen', dringend: false },
  'seasonal.timing_notice': { label: 'Hinweis ansehen', dringend: false },
  'official.stale': { label: 'Erneut prüfen', dringend: false },
  'readiness.stale': { label: 'Erneut prüfen', dringend: false },
  // Steht sonst als Widerspruch im Bericht. Fehlt er dort (Prüfung begrenzt oder abgebrochen), bleibt dieser Hinweis.
  'item.date_mismatch': { label: 'Eintrag ansehen', dringend: true },
}

/** Persönliche Angaben, die eine amtliche Prüfung ausdrücklich verlangt. */
const PERSOENLICHE_ANGABEN: ReadonlySet<string> = new Set(['nationality', 'residence', 'document_type', 'document_issuing_country', 'document_expiry'])

/**
 * Hinweise mit demselben Wortlaut sind ein Schritt: Eine veraltete amtliche Angabe betrifft
 * leicht sechzig Einzelprüfungen. Der Bezug auf eine Person bleibt nur, wenn er für alle gilt.
 */
function hinweisSchritte(punkte: readonly AttentionPunkt[], ersetzt: ReadonlySet<string | undefined>): Reiseschritt[] {
  const gruppen = new Map<string, AttentionPunkt[]>()
  for (const punkt of punkte) {
    if (!HINWEIS_SIGNALE[punkt.signal] || ersetzt.has(punkt.id)) continue
    const schluessel = JSON.stringify([punkt.signal, punkt.titel])
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), punkt])
  }
  return [...gruppen.values()].map((gruppe) => {
    const erster = gruppe[0]!
    const { label, dringend } = HINWEIS_SIGNALE[erster.signal]!
    // Sicherheit und Reisezeit nennen kein Ziel; beide stehen in der Vorbereitung.
    let aktion: AttentionAktion | null = erster.aktion ?? (erster.ebene === 'item' ? null : { art: 'bereich', bereich: 'uebersicht' })
    const person = aktion?.preparationZiel?.travellerClientRef
    if (aktion?.preparationZiel && gruppe.some((punkt) => punkt.aktion?.preparationZiel?.travellerClientRef !== person)) {
      aktion = { ...aktion, preparationZiel: { bereich: aktion.preparationZiel.bereich } }
    }
    return { id: erster.id, symbol: 'warnung', titel: erster.titel, zeilen: [], dringend, neben: null,
      haupt: aktion ? { label, ziel: { art: 'oeffnen', aktion } } : null }
  })
}

/** Widersprüche bei Preisen stehen in «Kosten» und werden hier nicht wiederholt. */
function istKonflikt(fund: AuditFinding): boolean {
  return fund.domain !== 'costs' && (fund.state === 'proven_conflict' || fund.state === 'possible_conflict')
}

function konfliktSchritt(fund: AuditFinding): Reiseschritt {
  const namen = [...new Set(fund.items?.flatMap((item) => item.title ? [item.title] : []) ?? [])]
  const aufenthalteUeberlappen = 'status' in fund.evidence && fund.evidence.status === 'stage_overlap'
  return {
    id: fund.id, symbol: fund.domain === 'entry' ? 'dokument' : 'warnung', titel: fund.title, dringend: true, neben: null,
    zeilen: fund.domain === 'time' && namen.length > 0 ? [namen.join(' und ')]
      : [...(namen.length === 1 && !fund.detail.includes(namen[0]!) ? [namen[0]!] : []), fund.detail],
    haupt: fund.aktion ? { label: fund.domain === 'entry' ? 'Dokument ansehen' : 'Eintrag ansehen', ziel: { art: 'oeffnen', aktion: fund.aktion } }
      : aufenthalteUeberlappen ? { label: 'Tage verteilen', ziel: { art: 'reise-aendern', bereich: 'etappen' } } : null,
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
  schritte.push(...hinweisSchritte(attention.punkte, new Set(bericht.findings.map((fund) => fund.ersetztHinweis))))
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

  // Begonnene Einträge ohne Route, Datum oder Ort. Erst damit lassen sich Strecken und Nächte zuordnen.
  const inKonflikt = new Set(bericht.findings.filter(istKonflikt).flatMap((fund) => fund.refs.itemIds ?? []))
  const angefangen = [
    ...fluegeOhneRoute(reise, ungeplant).map((flug) => ({ id: flug.id, zeile: `${flug.title}: Flugroute fehlt` })),
    ...bericht.findings.flatMap((fund) => {
      const id = fund.refs.itemIds?.[0]
      if (fund.domain !== 'lodging' || !id || !('status' in fund.evidence) || !fund.evidence.reasons?.includes('incomplete_stay')) return []
      return [{ id, zeile: `${fund.items?.[0]?.title ?? 'Unterkunft'}: ${fund.evidence.status === 'unknown' ? 'Check-in oder Check-out fehlt' : 'Ort fehlt'}` }]
    }),
  ].filter(({ id }) => !inKonflikt.has(id))
  if (angefangen.length > 0) {
    const gruppen = new Map<string, number>()
    for (const { zeile } of angefangen) gruppen.set(zeile, (gruppen.get(zeile) ?? 0) + 1)
    const zeilen = Array.from(gruppen, ([zeile, n]) => n > 1 ? `${n}× ${zeile}` : zeile)
    schritte.push({
      id: 'schritt:angaben', symbol: 'kalender', dringend: false, neben: null,
      titel: angefangen.length === 1 ? '1 Eintrag vervollständigen' : `${angefangen.length} Einträge vervollständigen`,
      zeilen: zeilenKuerzen(zeilen, 'weiterer', 'weitere'),
      haupt: { label: 'Eintrag ansehen', ziel: { art: 'oeffnen', aktion: { art: 'bereich', bereich: 'uebersicht', planZiel: { art: 'item', id: angefangen[0]!.id } } } },
    })
  }

  // 3. Strecken: An- und Abreise als Flug, dazwischen als Verbindung.
  const { kanten } = mobilitaetsAbdeckung(reise, ungeplant)
  const uebersprungen = uebersprungeneStrecken(reise)
  const alleOffenen = offeneStrecken(reise, kanten, uebersprungen, bericht, ungeplant)
  const nurImBericht = bericht.findings.some((fund) => fund.domain === 'mobility' && fund.state === 'known_gap' && uebersprungen.has(fund.refs.sectionId ?? ''))
  const offen = alleOffenen.filter((kante) => !heute || !kante.date || kante.date >= heute)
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
    // Eine Rückkehr an denselben Ort steht nicht in der Folge der Aufenthalte. Die Suche beginnt dann ohne Vorauswahl.
    const bekannt = kanten.some((kante) => kante.id === erste.id)
    const suchen: SchrittAktion = { label: eintragen ? 'Verbindungen suchen' : 'Verbindung planen', ziel: { art: 'suchen', kategorie: 'verbindungen', ...(bekannt && { kanteId: erste.id }) } }
    schritte.push({
      id: 'schritt:weiterreise', symbol: 'verbindung',
      titel: weiterreise.length === 1 ? `Weiterreise nach ${streckenende(reise, erste.destinationName, erste.destinationPlaceId)} planen` : 'Weiterreise zwischen deinen Zielen planen',
      zeilen: zeilenKuerzen(weiterreise.map((kante) => strecke(reise, kante)), 'weitere Strecke', 'weitere Strecken'), dringend: false,
      haupt: eintragen ?? suchen, neben: eintragen ? suchen : null,
    })
  }
  // Die Prüfung bewertet An- und Rückreise nur am ersten und letzten Aufenthalt mit Tagen.
  const besuche = aufenthalte(reise).filter((besuch) => besuch.dayIds.length > 0)
  const reisewege = kanten.filter(reiseweg)
  const reisewegeGeprueft = reisewege.every((kante) => besuche.length === 0
    || kante.id === `${kante.art}:${(kante.art === 'return' ? besuche.at(-1)! : besuche[0]!).stage.id}`)
  if (ohneRest(bericht, 'mobility')) {
    if (reisewege.length > 0 && reisewegeGeprueft && !alleOffenen.some(reiseweg)) {
      fertig.push({ id: 'anreise', text: reisewege.length > 1 ? 'Hin- und Rückreise' : reisewege[0]!.art === 'outbound' ? 'Hinreise' : 'Rückreise' })
    }
    if (kanten.some((kante) => !reiseweg(kante)) && !nurImBericht && !alleOffenen.some((kante) => !reiseweg(kante))) fertig.push({ id: 'weiterreise', text: 'Weiterreise' })
  }

  // 4. Unterkunft. Fahrnächte zählen nicht; das hat die Reiseprüfung schon abgezogen.
  const naechte = unterkunftAbdeckung(reise, ungeplant)
  const alleLuecken = ausgewertet(bericht, 'lodging')
    ? bericht.findings.flatMap((fund) => fund.domain === 'lodging' && fund.state === 'known_gap' && 'naechte' in fund.evidence ? [fund.evidence] : [])
    : naechte.luecken.filter((luecke) => luecke.stageId)
  const nochNaechte = (start: string, ende: string) => naechteHalboffen(heute && start < heute ? heute : start, ende).length
  const luecken = alleLuecken.flatMap((luecke) => {
    const offen = nochNaechte(luecke.start, luecke.end)
    return offen > 0 ? [{ ...luecke, start: heute && luecke.start < heute ? heute : luecke.start, naechte: offen }] : []
  }).sort((a, b) => a.start.localeCompare(b.start))
  // Ohne Aufteilung auf die Ziele stehen nur die Nächte der ganzen Reise fest.
  const ohneAufteilung = naechte.aufenthalte.length === 0 && !naechte.bekannt && naechte.kalenderNaechte ? nochNaechte(reise.startDate!, reise.endDate!) : 0
  const anzahl = luecken.reduce((summe, luecke) => summe + luecke.naechte, 0) || ohneAufteilung
  if (anzahl > 0) {
    const erste = luecken.find((luecke) => luecke.stageId)
    const ortsnamen = [...new Set(luecken.flatMap((luecke) => luecke.stageName ? [luecke.stageName] : []))]
      .map((name) => gespeicherteEtappeAnzeigen(etappen.find((etappe) => etappe.name === name) ?? { name }))
    const tagId = erste ? tagAm(reise, erste.start, erste.stageId) : null
    schritte.push({
      id: 'schritt:unterkunft', symbol: 'unterkunft', titel: 'Unterkunft planen',
      zeilen: [`${anzahl === 1 ? '1 Nacht ist' : `${anzahl} Nächte sind`} noch offen${ortsnamen.length ? `: ${orteAufzaehlen(ortsnamen, 4)}` : ''}`],
      dringend: false,
      haupt: { label: 'Unterkunft suchen', ziel: { art: 'suchen', kategorie: 'unterkunft', ...((erste?.stageId ?? etappen[0]?.id) && { etappeId: erste?.stageId ?? etappen[0]!.id }) } },
      neben: tagId ? { label: 'Selbst eintragen', ziel: { art: 'eintragen', vorgabe: { kind: 'stay', tagId, bis: erste!.end } } } : null,
    })
  } else if (alleLuecken.length === 0 && ohneRest(bericht, 'lodging') && naechte.naechteAbgedeckt) {
    fertig.push({ id: 'unterkunft', text: naechte.naechteAbgedeckt === 1 ? 'Unterkunft' : `Unterkunft für ${naechte.naechteAbgedeckt} Nächte` })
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

  // 5. Angaben der Reisenden für Einreise und Dokumente, je Person einmal.
  const ohneAngaben = travellerSlots(reise).filter((slot) => slot.applicable && slot.missingFacts.includes('nationality')).map((slot) => slot.clientRef)
  const ohneDokument = bericht.findings.flatMap((fund) =>
    fund.domain === 'entry' && fund.state === 'missing_data' && fund.refs.travellerClientRef ? [fund.refs.travellerClientRef] : [])
  const verlangt = attention.punkte.flatMap((punkt) => {
    const person = punkt.signal === 'official.insufficient_context' ? punkt.aktion?.preparationZiel?.travellerClientRef : undefined
    return person && punkt.fehlenderKontext?.some((angabe) => PERSOENLICHE_ANGABEN.has(angabe)) ? [person] : []
  })
  const personen = new Set([...ohneAngaben, ...ohneDokument, ...verlangt])
  const reisende = (anzahl: number) => anzahl === 1 ? '1 reisende Person' : `${anzahl} Reisende`
  if (reisendeBearbeitbar && personen.size > 0) {
    const einzeln = personen.size === 1 ? [...personen][0] : undefined
    schritte.push({
      id: 'schritt:dokumente', symbol: 'dokument', titel: 'Reisedokumente ergänzen',
      zeilen: [ohneAngaben.length > 0
        ? `Für ${reisende(ohneAngaben.length)} fehlt noch die Staatsangehörigkeit.`
        : `Für ${reisende(personen.size)} fehlen noch Angaben ${personen.size === ohneDokument.length ? 'zum Reisedokument' : 'zur Einreise'}.`],
      dringend: false, neben: null,
      haupt: { label: 'Angaben ergänzen', ziel: { art: 'oeffnen', aktion: { art: 'bereich', bereich: 'uebersicht',
        preparationZiel: { bereich: 'reisende-dokumente', ...(einzeln && { travellerClientRef: einzeln }) } } } },
    })
  }
  if (personen.size === 0 && bericht.omittedFindings === 0 && ausgewertet(bericht, 'entry') && (reise.party?.length ?? 0) > 0) {
    fertig.push({ id: 'dokumente', text: 'Angaben der Reisenden' })
  }

  // 6. Erlebnisse sind freiwillig. Der Schritt erscheint nur, solange noch keines im Plan steht.
  const aktivitaeten = bereichStatus(reise, ungeplant).find((eintrag) => eintrag.bereich === 'aktivitaeten')
  if (aktivitaeten && aktivitaeten.anzahl > 0) {
    fertig.push({ id: 'aktivitaeten', text: aktivitaeten.anzahl === 1 ? '1 Aktivität' : `${aktivitaeten.anzahl} Aktivitäten` })
  } else if (etappen.length > 0) {
    // Unterwegs beginnt ein neues Erlebnis heute, nicht am vergangenen ersten Tag.
    const tage = [...reise.days].sort((a, b) => a.dayIndex - b.dayIndex)
    const tag = tage.find((kandidat) => !heute || !kandidat.dayDate || kandidat.dayDate >= heute) ?? tage[0]
    const etappe = etappen.find((kandidat) => kandidat.id === tag?.stageId) ?? etappen[0]!
    schritte.push({
      id: 'schritt:aktivitaeten', symbol: 'aktivitaet', titel: 'Erste Erlebnisse sammeln',
      zeilen: [`Was möchtest du in ${orteAufzaehlen([...new Set(namen)], 3)} erleben?`], dringend: false,
      haupt: { label: 'Aktivitäten entdecken', ziel: { art: 'suchen', kategorie: 'aktivitaeten', etappeId: etappe.id } },
      neben: tag ? { label: 'Selbst eintragen', ziel: { art: 'eintragen', vorgabe: { kind: 'activity', tagId: tag.id } } } : null,
    })
  }

  const vergangen = Boolean(heute && reise.endDate && reise.endDate < heute)
  const vollstaendig = schritte.length === 0 && personen.size === 0 && reisewegeGeprueft && !nurImBericht && ohneRest(bericht, 'lodging', 'mobility', 'stays')
  return { schritte: vergangen ? [] : schritte, fertig, vollstaendig, vergangen }
}
