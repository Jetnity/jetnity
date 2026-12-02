import 'server-only'

/**
 * K1–K6 + Z1–Z4 locator. The 26 historical topics stay the storage locator.
 * Launch projection: #1323 beb3e4015bd59215e1ce9daf51408756cc7f4d78.
 * Care aliases: #1324 587751fe3ec25c4556e7d25539b3aed7df228181.
 * This module does not store a second fact inventory.
 */

export const THROUGHPUT_READ_CONTRACT_SCHEMA = 'jetnity.official-truth.throughput-read-contract.a1' as const
export const THROUGHPUT_ISSUE_REF = '1319' as const
export const THROUGHPUT_COUNTER = 1358 as const

export const LAUNCH_CORE = Object.freeze([
  Object.freeze({ id: 'K1', name: 'visa_or_authorization', topics: Object.freeze(['visa', 'electronic_travel_authorization', 'entry_fees'] as const), careId: 'K1_visa' }),
  Object.freeze({ id: 'K2', name: 'document', topics: Object.freeze(['passport', 'identity_document', 'passport_validity', 'blank_passport_pages'] as const), careId: 'K2_document' }),
  Object.freeze({ id: 'K3', name: 'stay', topics: Object.freeze(['stay_limit'] as const), careId: 'K3_stay' }),
  Object.freeze({ id: 'K4', name: 'health', topics: Object.freeze(['required_vaccinations', 'recommended_vaccinations', 'health_measures', 'health_documents'] as const), careId: 'K4_health' }),
  Object.freeze({ id: 'K5', name: 'entry_forms', topics: Object.freeze(['entry_forms', 'form_costs'] as const), careId: 'K5_forms' }),
  Object.freeze({ id: 'K6', name: 'minors', topics: Object.freeze(['minors', 'parental_consent'] as const), careId: 'K6_minors' }),
] as const)

export const LAUNCH_OPTIONAL = Object.freeze([
  Object.freeze({ id: 'Z1', name: 'financial_means', topics: Object.freeze(['financial_means'] as const), careId: 'Z1_funds' }),
  Object.freeze({ id: 'Z2', name: 'onward_return_ticket', topics: Object.freeze(['onward_return_ticket'] as const), careId: 'Z2_onward_ticket' }),
  Object.freeze({ id: 'Z3', name: 'transit', topics: Object.freeze(['transit'] as const), careId: 'Z3_transit' }),
  Object.freeze({ id: 'Z4', name: 'customs', topics: Object.freeze(['customs'] as const), careId: 'Z4_customs' }),
] as const)

export const HISTORICAL_ONLY = Object.freeze([
  'insurance', 'fraud_warnings', 'booking_or_travel_document', 'dual_nationals', 'recent_changes', 'official_actions',
] as const)

export const CUSTOMER_TOPICS = Object.freeze([
  'visa', 'electronic_travel_authorization', 'stay_limit', 'passport', 'identity_document',
  'passport_validity', 'blank_passport_pages', 'required_vaccinations', 'recommended_vaccinations',
  'health_measures', 'health_documents', 'insurance', 'entry_forms', 'form_costs', 'fraud_warnings',
  'entry_fees', 'onward_return_ticket', 'financial_means', 'booking_or_travel_document', 'transit',
  'minors', 'parental_consent', 'customs', 'dual_nationals', 'recent_changes', 'official_actions',
] as const)

export const LAUNCH_SLOTS = Object.freeze([...LAUNCH_CORE, ...LAUNCH_OPTIONAL])
export const CORE_SLOT_IDS = Object.freeze(LAUNCH_CORE.map(slot => slot.id))
export const OPTIONAL_SLOT_IDS = Object.freeze(LAUNCH_OPTIONAL.map(slot => slot.id))

const MAPPED = LAUNCH_SLOTS.flatMap(slot => [...slot.topics])

export function topicPartitionCoversHistoricalTopics(): boolean {
  return CUSTOMER_TOPICS.length === 26
    && LAUNCH_CORE.length === 6
    && LAUNCH_OPTIONAL.length === 4
    && new Set(MAPPED).size === MAPPED.length
    && MAPPED.every(topic => !(HISTORICAL_ONLY as readonly string[]).includes(topic))
    && new Set([...MAPPED, ...HISTORICAL_ONLY]).size === 26
    && CUSTOMER_TOPICS.every(topic => (MAPPED as readonly string[]).includes(topic) || (HISTORICAL_ONLY as readonly string[]).includes(topic))
}

/** Pinned identities already enforced by the existing whole-original table. */
export const AT_WHOLE_ORIGINALS = Object.freeze([
  Object.freeze({ sourceId: 'bmi-visa-nationality-matrix', bytes: 498415, sha256: 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778', edition: '2026-11-06', url: 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html' }),
  Object.freeze({ sourceId: 'bmi-general-entry', bytes: 91655, sha256: 'ab2b735bf53e21a83c447fe9cfefabd7ffc54406f68793d01acac421fd6c301e', edition: null, url: 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html' }),
  Object.freeze({ sourceId: 'bmeia-bern-how-to-apply', bytes: 172460, sha256: '7ca5618875cf1eccea033e1b851cdd8aea3d1aef80585048f62826c8c5266c18', edition: null, url: 'https://www.bmeia.gv.at/oeb-bern/reise-nach-oesterreich/einreise-und-aufenthalt/wie-stelle-ich-einen-antrag/' }),
] as const)

/** Follow-up archive identity from the existing installer. Not a FR K1–K6 pass. */
export const FR_F13512_ARCHIVE = Object.freeze({
  sha256: 'a49a6e0bb426a676652c2cf94f04813ea0b0cf3be19089cf240fdf07b0ef137d',
  bytes: 93694,
  fullProfile: false,
} as const)

export const CARE_ID_BY_SLOT = Object.freeze(Object.fromEntries(LAUNCH_SLOTS.map(slot => [slot.id, slot.careId])))
export const SLOT_BY_CARE_ID = Object.freeze(Object.fromEntries(LAUNCH_SLOTS.map(slot => [slot.careId, slot.id])))

export function careIdsMatchLaunchSlots(): boolean {
  return LAUNCH_SLOTS.length === 10 && new Set(LAUNCH_SLOTS.map(slot => slot.careId)).size === 10
}
