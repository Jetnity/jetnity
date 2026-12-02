// Anzeige fuer den Durchstich B. Keine zweite Faktenquelle.
// Die zehn Themennamen folgen dem vorhandenen Locator. Amtlichen Regeltext
// erzeugt diese Datei nicht. Die oeffentliche Flaeche bleibt zu.

import { landName } from '@/lib/country/darstellung'
import type { V3VisitorInput } from '@/lib/readiness/official-truth-product-v3/contract'
import type { V3VisitorLoad, V3VisitorUiState } from '@/lib/readiness/official-truth-product-v3/visitor/controller'
import type { V3VisitorView } from '@/lib/readiness/official-truth-product-v3/visitor/presentation'

export const THROUGHPUT_UNAVAILABLE = 'Derzeit nicht verfügbar' as const
const THROUGHPUT_B_SCHEMA = 'jetnity.official-truth.throughput-b-ui.v1' as const

export const THROUGHPUT_SLOT_LABELS = Object.freeze([
  Object.freeze({ id: 'K1', tier: 'core', label: 'Visum oder Genehmigung' }),
  Object.freeze({ id: 'K2', tier: 'core', label: 'Reisedokument' }),
  Object.freeze({ id: 'K3', tier: 'core', label: 'Aufenthalt' }),
  Object.freeze({ id: 'K4', tier: 'core', label: 'Gesundheit' }),
  Object.freeze({ id: 'K5', tier: 'core', label: 'Formulare und Meldepflicht' }),
  Object.freeze({ id: 'K6', tier: 'core', label: 'Minderjährige' }),
  Object.freeze({ id: 'Z1', tier: 'optional', label: 'Finanzmittel' }),
  Object.freeze({ id: 'Z2', tier: 'optional', label: 'Rück- oder Weiterreise' }),
  Object.freeze({ id: 'Z3', tier: 'optional', label: 'Transit' }),
  Object.freeze({ id: 'Z4', tier: 'optional', label: 'Zoll' }),
] as const)

const REGIME_LABEL = Object.freeze({
  ch_fza_free_movement: 'Freizügigkeit Schweiz (FZA)',
  eu_free_movement: 'EU-Freizügigkeit',
  own_state: 'Eigenstaat',
} as const)

const NOTE = Object.freeze({
  expired: 'Dieser Beleg ist nicht der aktuelle Stand.',
  contradict: 'Die Angaben widersprechen sich und werden nicht angezeigt.',
  fr: 'Frankreich bleibt zurückgestellt.',
  own: 'Österreich mit österreichischem Pass wird als Eigenstaat geführt.',
} as const)

export const THROUGHPUT_HINWEIS = 'Diese Hinweise können je nach Reise verpflichtend sein. Derzeit nicht verfügbar bedeutet: nicht bestätigt.' as const
const THROUGHPUT_DISCLAIMER = `Diese Übersicht ist keine individuelle Einreisezusage und keine aktuelle amtliche Auskunft. Solange keine freigegebene Prüfung vorliegt, bleibt die aktuelle Auskunft «Derzeit nicht verfügbar». ${THROUGHPUT_HINWEIS} Jeder Pass wird getrennt gelesen.` as const

const OFFICIAL_HOSTS = Object.freeze([
  'bmi.gv.at', 'bmeia.gv.at', 'sozialministerium.gv.at', 'oesterreich.gv.at', 'ris.bka.gv.at', 'eur-lex.europa.eu',
] as const)
const SLOT_NOTES = new Set<string>([NOTE.expired, NOTE.contradict])

export type ThroughputRegime = keyof typeof REGIME_LABEL
export type ThroughputSlotView = Readonly<{
  id: (typeof THROUGHPUT_SLOT_LABELS)[number]['id']
  tier: 'core' | 'optional'
  label: string
  answer: typeof THROUGHPUT_UNAVAILABLE
  researchQuote: string | null
  supportingQuote: string | null
  sourceUrl: string | null
  supportingSourceUrl: string | null
  retrievedAtText: string
  supportingRetrievedAtText: string
  reviewedAtText: string
  regimeLabel: string
  condition: string
  note: string | null
}>

export type ThroughputPassportView = Readonly<{
  passport: string
  passportLabel: string
  hold: 'fr' | null
  scopeNote: string | null
  slots: readonly ThroughputSlotView[]
}>

export type ThroughputPanelView = Readonly<{
  schema: typeof THROUGHPUT_B_SCHEMA
  surface: 'public' | 'dev-harness'
  synthetic: boolean
  destination: 'AT'
  destinationLabel: 'Österreich'
  productiveAnswer: typeof THROUGHPUT_UNAVAILABLE
  visitorEnabled: false
  publicationAllowed: false
  qualifiedFact: false
  passports: readonly ThroughputPassportView[]
  disclaimer: typeof THROUGHPUT_DISCLAIMER
}>

export type ThroughputVisitorView = V3VisitorView & { throughput: ThroughputPanelView }

function passportLabel(code: string): string {
  if (code === '') return 'Pass noch nicht gewählt'
  const name = landName(code, 'de')
  return name || 'Pass'
}

function emptySlot(label: (typeof THROUGHPUT_SLOT_LABELS)[number]): ThroughputSlotView {
  return {
    id: label.id,
    tier: label.tier,
    label: label.label,
    answer: THROUGHPUT_UNAVAILABLE,
    researchQuote: null,
    supportingQuote: null,
    sourceUrl: null,
    supportingSourceUrl: null,
    retrievedAtText: THROUGHPUT_UNAVAILABLE,
    supportingRetrievedAtText: THROUGHPUT_UNAVAILABLE,
    reviewedAtText: THROUGHPUT_UNAVAILABLE,
    regimeLabel: THROUGHPUT_UNAVAILABLE,
    condition: THROUGHPUT_UNAVAILABLE,
    note: null,
  }
}

export function closedThroughputPanel(passports: readonly string[], surface: 'public' | 'dev-harness' = 'public'): ThroughputPanelView {
  const codes = passports.length > 0 ? passports : ['']
  return {
    schema: THROUGHPUT_B_SCHEMA,
    surface,
    synthetic: false,
    destination: 'AT',
    destinationLabel: 'Österreich',
    productiveAnswer: THROUGHPUT_UNAVAILABLE,
    visitorEnabled: false,
    publicationAllowed: false,
    qualifiedFact: false,
    disclaimer: THROUGHPUT_DISCLAIMER,
    passports: codes.map((passport) => ({
      passport,
      passportLabel: passportLabel(passport),
      hold: passport === 'FR' ? 'fr' : null,
      scopeNote: passport === 'AT' ? NOTE.own : null,
      slots: THROUGHPUT_SLOT_LABELS.map(emptySlot),
    })),
  }
}

export function closedVisitorView(passports: readonly string[]): ThroughputVisitorView {
  const codes = passports.length > 0 ? [...passports] : ['']
  const input: V3VisitorInput = {
    destinationCountryCode: 'AT',
    citizenshipCountryCodes: codes as V3VisitorInput['citizenshipCountryCodes'],
  }
  return panelToVisitorView(input, closedThroughputPanel(codes))
}

export function panelToVisitorView(input: V3VisitorView['input'], panel: ThroughputPanelView): ThroughputVisitorView {
  return {
    input,
    generatedAt: '1970-01-01T00:00:00.000Z',
    synthetic: panel.synthetic,
    throughput: panel,
    cells: panel.passports.map((group) => ({
      country: group.passport,
      label: group.passportLabel,
      results: group.slots.map((slot) => ({
        status: 'unavailable' as const,
        title: `${slot.id} · ${slot.label}`,
        message: THROUGHPUT_UNAVAILABLE,
      })),
    })),
  }
}

export const publicThroughputLoad: V3VisitorLoad = async (input, signal) => {
  if (signal.aborted) return { daten: null, fehler: { meldung: 'Die Abfrage wurde abgebrochen.', wiederholbar: true } }
  if (input.destinationCountryCode !== 'AT') {
    return { daten: panelToVisitorView(input, closedThroughputPanel(input.citizenshipCountryCodes)), fehler: null }
  }
  return { daten: panelToVisitorView(input, closedThroughputPanel(input.citizenshipCountryCodes)), fehler: null }
}

export function throughputZeitText(value: string | null): string {
  if (!value) return THROUGHPUT_UNAVAILABLE
  const full = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?Z$/.exec(value)
  if (full) return `${full[3]}.${full[2]}.${full[1]}, ${full[4]}:${full[5]} UTC`
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (day) return `${day[3]}.${day[2]}.${day[1]}`
  return THROUGHPUT_UNAVAILABLE
}

export function officialSourceUrl(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    const host = url.hostname
    if (!OFFICIAL_HOSTS.some((allowed) => host === allowed || host.endsWith('.' + allowed))) return null
    return url.toString()
  } catch {
    return null
  }
}

export function conditionFor(regime: ThroughputRegime | null): string {
  if (regime === 'own_state') return 'Gilt für den Eigenstaat, nur für diesen Pass nach Österreich.'
  if (regime === 'ch_fza_free_movement' || regime === 'eu_free_movement') return 'Gilt nur für diesen Pass nach Österreich.'
  return THROUGHPUT_UNAVAILABLE
}

export function throughputRegimeLabel(regime: ThroughputRegime): string {
  return REGIME_LABEL[regime]
}

function cleanQuote(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (text.length < 3 || text.length > 2000) return null
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text)) return null
  return text
}

function cleanNote(value: unknown): string | null {
  return typeof value === 'string' && SLOT_NOTES.has(value) ? value : null
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}

function sanitizeSlot(value: unknown, expected: (typeof THROUGHPUT_SLOT_LABELS)[number]): ThroughputSlotView | null {
  const row = record(value)
  if (!row || row.id !== expected.id || row.tier !== expected.tier || row.label !== expected.label) return null
  if (row.answer !== THROUGHPUT_UNAVAILABLE) return null
  const sourceUrl = row.sourceUrl === null ? null : typeof row.sourceUrl === 'string' ? officialSourceUrl(row.sourceUrl) : undefined
  const supportingSourceUrl = row.supportingSourceUrl === null ? null : typeof row.supportingSourceUrl === 'string' ? officialSourceUrl(row.supportingSourceUrl) : undefined
  if (sourceUrl === undefined || supportingSourceUrl === undefined) return null
  const researchQuote = cleanQuote(row.researchQuote)
  const supportingQuote = cleanQuote(row.supportingQuote)
  const regime = typeof row.regimeLabel === 'string' && (Object.values(REGIME_LABEL) as readonly string[]).includes(row.regimeLabel)
    ? row.regimeLabel
    : THROUGHPUT_UNAVAILABLE
  const evidenced = researchQuote !== null && sourceUrl !== null && row.retrievedAtText !== THROUGHPUT_UNAVAILABLE && regime !== THROUGHPUT_UNAVAILABLE
  const built: ThroughputSlotView = {
    id: expected.id,
    tier: expected.tier,
    label: expected.label,
    answer: THROUGHPUT_UNAVAILABLE,
    researchQuote: evidenced ? researchQuote : null,
    supportingQuote: evidenced && supportingSourceUrl ? supportingQuote : null,
    sourceUrl: evidenced ? sourceUrl : null,
    supportingSourceUrl: evidenced ? supportingSourceUrl : null,
    retrievedAtText: evidenced && typeof row.retrievedAtText === 'string' ? row.retrievedAtText : THROUGHPUT_UNAVAILABLE,
    supportingRetrievedAtText: evidenced && supportingSourceUrl && typeof row.supportingRetrievedAtText === 'string' ? row.supportingRetrievedAtText : THROUGHPUT_UNAVAILABLE,
    reviewedAtText: evidenced && typeof row.reviewedAtText === 'string' ? row.reviewedAtText : THROUGHPUT_UNAVAILABLE,
    regimeLabel: evidenced ? regime : THROUGHPUT_UNAVAILABLE,
    condition: evidenced && typeof row.condition === 'string' ? row.condition : THROUGHPUT_UNAVAILABLE,
    note: cleanNote(row.note),
  }
  if (expected.id !== 'K4') return built
  return {
    ...built,
    researchQuote: null,
    supportingQuote: null,
    sourceUrl: null,
    supportingSourceUrl: null,
    retrievedAtText: THROUGHPUT_UNAVAILABLE,
    supportingRetrievedAtText: THROUGHPUT_UNAVAILABLE,
    reviewedAtText: THROUGHPUT_UNAVAILABLE,
    regimeLabel: THROUGHPUT_UNAVAILABLE,
    condition: THROUGHPUT_UNAVAILABLE,
  }
}

function passportCodes(view: { input?: { citizenshipCountryCodes?: unknown } } | null): string[] {
  const codes = view?.input?.citizenshipCountryCodes
  if (!Array.isArray(codes) || codes.some((code) => typeof code !== 'string')) return ['']
  return codes.length > 0 ? codes as string[] : ['']
}

/** Oeffentliche Flaeche verwirft Forschungsanzeigen. Der Pruefstand behaelt sie nur als Beleg, nie als aktuelle Auskunft. */
export function visibleThroughputPanel(view: (V3VisitorView & { throughput?: unknown }) | null, surface: 'public' | 'dev-harness'): ThroughputPanelView {
  const passports = passportCodes(view)
  if (surface !== 'dev-harness' || !view || view.input.destinationCountryCode !== 'AT') return closedThroughputPanel(passports)
  const panel = record(view.throughput)
  if (!panel || panel.schema !== THROUGHPUT_B_SCHEMA || panel.surface !== 'dev-harness'
    || (panel.synthetic !== true && panel.synthetic !== false)) {
    return closedThroughputPanel(passports)
  }
  if (panel.destination !== 'AT' || panel.productiveAnswer !== THROUGHPUT_UNAVAILABLE || panel.visitorEnabled !== false
    || panel.publicationAllowed !== false || panel.qualifiedFact !== false || panel.disclaimer !== THROUGHPUT_DISCLAIMER) {
    return closedThroughputPanel(passports)
  }
  if (!Array.isArray(panel.passports) || panel.passports.length !== passports.length) return closedThroughputPanel(passports)
  const groups: ThroughputPassportView[] = []
  for (const [index, passport] of passports.entries()) {
    const group = record(panel.passports[index])
    if (!group || group.passport !== passport || !Array.isArray(group.slots) || group.slots.length !== THROUGHPUT_SLOT_LABELS.length) {
      return closedThroughputPanel(passports)
    }
    const slots: ThroughputSlotView[] = []
    for (const [slotIndex, expected] of THROUGHPUT_SLOT_LABELS.entries()) {
      const slot = sanitizeSlot(group.slots[slotIndex], expected)
      if (!slot) return closedThroughputPanel(passports)
      slots.push(slot)
    }
    groups.push({
      passport,
      passportLabel: passportLabel(passport),
      hold: passport === 'FR' ? 'fr' : null,
      scopeNote: passport === 'AT' ? NOTE.own : null,
      slots,
    })
  }
  return {
    schema: THROUGHPUT_B_SCHEMA,
    surface: 'dev-harness',
    synthetic: panel.synthetic === true,
    destination: 'AT',
    destinationLabel: 'Österreich',
    productiveAnswer: THROUGHPUT_UNAVAILABLE,
    visitorEnabled: false,
    publicationAllowed: false,
    qualifiedFact: false,
    passports: groups,
    disclaimer: THROUGHPUT_DISCLAIMER,
  }
}

export function throughputResultFocus(state: V3VisitorUiState): boolean {
  return (state.phase === 'ready' || state.phase === 'error') && state.focusResult
}

export const THROUGHPUT_SLOT_NOTE = NOTE
