import 'server-only'

// Projektion des vorhandenen Leseadapters. Keine Kopie amtlicher Regeln.
// Oeffentlich bleibt die Auskunft zu. Forschungsanzeigen entstehen nur fuer den
// isolierten Pruefstand und nie als aktuelle Besucherantwort.

import { LAUNCH_SLOTS } from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract'
import { parseResearchReading, type ResearchReading, type ResearchSlotReading } from '@/lib/readiness/official-truth-v3-throughput-read-contract-a-1/reader'
import {
  THROUGHPUT_SLOT_LABELS, THROUGHPUT_SLOT_NOTE, THROUGHPUT_UNAVAILABLE,
  closedThroughputPanel, conditionFor, officialSourceUrl, throughputRegimeLabel, throughputZeitText,
  type ThroughputPanelView, type ThroughputPassportView, type ThroughputRegime, type ThroughputSlotView,
} from '@/lib/readiness/official-truth-throughput-b-ui/view'

const REGIME_BY_PASSPORT = Object.freeze({
  CH: 'ch_fza_free_movement',
  DE: 'eu_free_movement',
  AT: 'own_state',
} as const)

export function locatorLabelsMatchLaunchSlots(): boolean {
  return LAUNCH_SLOTS.length === THROUGHPUT_SLOT_LABELS.length
    && LAUNCH_SLOTS.every((slot, index) => slot.id === THROUGHPUT_SLOT_LABELS[index]?.id
      && (slot.id.startsWith('K') ? 'core' : 'optional') === THROUGHPUT_SLOT_LABELS[index]?.tier)
}

function slotNote(missing: string | null): string | null {
  if (!missing) return null
  if (missing.includes('expired')) return THROUGHPUT_SLOT_NOTE.expired
  if (missing.includes('contradict')) return THROUGHPUT_SLOT_NOTE.contradict
  return null
}

function evidencedSlot(reading: ResearchReading, slot: ResearchSlotReading, index: number): ThroughputSlotView {
  const label = THROUGHPUT_SLOT_LABELS[index]
  const note = slotNote(slot.missing)
  const blank = closedThroughputPanel(['CH']).passports[0]?.slots[index]
  if (!label || !blank) {
    throw new Error('slot bounds')
  }
  const closed = { ...blank, note }
  if (slot.availability !== 'available_research' || slot.regime === null) return closed
  const sourceUrl = slot.sourceUrl === null ? null : officialSourceUrl(slot.sourceUrl)
  const retrievedAtText = throughputZeitText(slot.retrievedAt)
  const quote = slot.ruleText?.trim() ?? ''
  if (!sourceUrl || retrievedAtText === THROUGHPUT_UNAVAILABLE || quote.length < 3 || quote.length > 2000) return closed
  const regime = slot.regime
  const supportingSourceUrl = slot.supportingSourceUrl === null ? null : officialSourceUrl(slot.supportingSourceUrl)
  return {
    ...closed,
    researchQuote: quote,
    supportingQuote: slot.supportingRuleText,
    sourceUrl,
    supportingSourceUrl,
    retrievedAtText,
    supportingRetrievedAtText: supportingSourceUrl ? throughputZeitText(slot.supportingRetrievedAt) : THROUGHPUT_UNAVAILABLE,
    reviewedAtText: throughputZeitText(reading.reviewedAt),
    regimeLabel: throughputRegimeLabel(regime),
    condition: conditionFor(regime),
    note,
  }
}

function groupFor(passport: string, readings: readonly ResearchReading[], syntheticSurface: boolean): ThroughputPassportView {
  const closed = closedThroughputPanel([passport], syntheticSurface ? 'dev-harness' : 'public').passports[0]
  if (!closed) throw new Error('passport group')
  if (passport !== 'CH' && passport !== 'DE' && passport !== 'AT') return closed
  const matched = readings.filter((reading) => reading.passport === passport)
  if (matched.length !== 1) {
    if (matched.length < 2) return closed
    return {
      ...closed,
      slots: closed.slots.map((slot) => ({ ...slot, note: THROUGHPUT_SLOT_NOTE.contradict })),
    }
  }
  const reading = matched[0]
  if (!reading) return closed
  const expected = REGIME_BY_PASSPORT[passport]
  return {
    ...closed,
    slots: reading.slots.map((slot, index) => {
      if (slot.regime !== null && slot.regime !== expected) {
        return { ...closed.slots[index]!, note: THROUGHPUT_SLOT_NOTE.contradict, researchQuote: null, sourceUrl: null }
      }
      return evidencedSlot(reading, slot, index)
    }),
  }
}

export function projectThroughputReadings(readings: readonly unknown[], options: {
  surface: 'public' | 'dev-harness'
  synthetic: boolean
  passports: readonly string[]
}): ThroughputPanelView {
  const passports = options.passports.length > 0 ? options.passports : ['']
  if (options.surface !== 'dev-harness') return closedThroughputPanel(passports)
  const parsed = readings.flatMap((reading) => {
    const value = parseResearchReading(reading)
    return value ? [value] : []
  })
  const passportsView = passports.map((passport) => groupFor(passport, parsed, true))
  const evidenced = passportsView.some((group) => group.slots.some((slot) => slot.researchQuote !== null))
  const closed = closedThroughputPanel(passports, 'dev-harness')
  return {
    ...closed,
    synthetic: options.synthetic && evidenced,
    passports: passportsView,
  }
}

export function regimeMatchesPassport(passport: string, regime: ThroughputRegime): boolean {
  return REGIME_BY_PASSPORT[passport as 'CH' | 'DE' | 'AT'] === regime
}
