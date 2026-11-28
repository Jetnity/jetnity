import 'server-only'

/**
 * Canonical K1–K6 + Z1–Z4 locator for throughput A.
 * The 26 historical customer topics stay the storage locator.
 * This map is the #1323 launch projection at beb3e4015bd59215e1ce9daf51408756cc7f4d78
 * (LAUNCH_CORE / LAUNCH_OPTIONAL / HISTORICAL_ONLY). It is not a second registry
 * and it does not turn a research status into a qualified fact.
 * #1324 care ids (K1_visa … Z4_customs) at 587751fe3ec25c4556e7d25539b3aed7df228181
 * are the manual dry-run vocabulary; they alias the same ten launch slots.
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
  'insurance',
  'fraud_warnings',
  'booking_or_travel_document',
  'dual_nationals',
  'recent_changes',
  'official_actions',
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
const CARE_IDS = Object.freeze(LAUNCH_SLOTS.map(slot => slot.careId))

export function topicPartitionCoversHistoricalTopics(): boolean {
  return CUSTOMER_TOPICS.length === 26
    && LAUNCH_CORE.length === 6
    && LAUNCH_OPTIONAL.length === 4
    && new Set(MAPPED).size === MAPPED.length
    && MAPPED.every(topic => !HISTORICAL_ONLY.includes(topic as (typeof HISTORICAL_ONLY)[number]))
    && new Set([...MAPPED, ...HISTORICAL_ONLY]).size === 26
    && CUSTOMER_TOPICS.every(topic => MAPPED.includes(topic) || HISTORICAL_ONLY.includes(topic))
}

export type ResearchDecision = 'GO' | 'B_BEDINGT' | 'HOLD' | 'N_A'
export type FixtureClass = 'synthetic' | 'research_only_metadata'
export type RuleClass = 'eu_free_movement' | 'ch_fza_free_movement' | 'own_state' | 'third_country'

export type DecisionInput = Readonly<{
  destinationCode: string
  passportOrigin: string
  documentKind: 'ordinary_passport'
  purpose: 'tourism_short_stay'
  routeCode: string
  ruleClass: RuleClass
  topicId: string
  itemKey: string
  conditionKey: string
  researchDecision: ResearchDecision
  fixtureClass: FixtureClass
  sourceId: string
  sourceVersion: string
  originalVersion: string
  fetchedOn: string
  acceptedOn: string
  validFrom: string
  validUntil: string
  ruleBlockRef: string
  tlIssueRef: typeof THROUGHPUT_ISSUE_REF
  officialUrl: string | null
  holdReason: string | null
  legalBasis: string | null
  originalHex: string | null
  methodRef: string
  ownerRef: string
}>

const CLOSED_KEYS = Object.freeze([
  'acceptedOn', 'conditionKey', 'destinationCode', 'documentKind', 'fetchedOn', 'fixtureClass',
  'holdReason', 'itemKey', 'legalBasis', 'methodRef', 'officialUrl', 'originalHex', 'originalVersion',
  'ownerRef', 'passportOrigin', 'purpose', 'researchDecision', 'routeCode', 'ruleBlockRef', 'ruleClass',
  'sourceId', 'sourceVersion', 'tlIssueRef', 'topicId', 'validFrom', 'validUntil',
] as const)

const TOKEN = /^[a-z][a-z0-9_]{1,63}$/
const CODE = /^[A-Z]{2}$/
const SPECIAL_DESTINATION = /^CN-(HK|MO)$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const HEX = /^(?:[0-9a-f]{2})+$/
const URL = /^https:\/\/[a-z0-9.-]+(?:\/[A-Za-z0-9._~/-]*)?$/

function dateOk(value: string): boolean {
  if (!DATE.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(Date.UTC(year!, month! - 1, day))
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month! - 1 && parsed.getUTCDate() === day
}

function destinationOk(value: string): boolean {
  return CODE.test(value) || SPECIAL_DESTINATION.test(value)
}

export function canonicalIdentityKey(input: Pick<DecisionInput,
  'destinationCode' | 'passportOrigin' | 'documentKind' | 'purpose' | 'routeCode' | 'ruleClass' | 'topicId' | 'itemKey' | 'conditionKey'>): string {
  return [
    input.destinationCode, input.passportOrigin, input.documentKind, input.purpose, input.routeCode,
    input.ruleClass, input.topicId, input.itemKey, input.conditionKey,
  ].join('|')
}

export function validateDecisionInput(value: unknown): { ok: true; identity: string } | { ok: false; reason: string } {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return { ok: false, reason: 'shape' }
  const record = value as Record<string, unknown>
  const keys = Object.keys(record).sort()
  if (keys.length !== CLOSED_KEYS.length || keys.some((key, index) => key !== CLOSED_KEYS[index])) return { ok: false, reason: 'shape' }
  const input = value as DecisionInput
  if (!destinationOk(input.destinationCode) || !CODE.test(input.passportOrigin)) return { ok: false, reason: 'scope' }
  if (input.documentKind !== 'ordinary_passport' || input.purpose !== 'tourism_short_stay') return { ok: false, reason: 'scope' }
  if (!['FR-MET', 'FR-OM', 'direct'].includes(input.routeCode)) return { ok: false, reason: 'route' }
  if (input.destinationCode === 'FR' && input.routeCode === 'direct') return { ok: false, reason: 'route' }
  if (input.destinationCode !== 'FR' && input.routeCode !== 'direct') return { ok: false, reason: 'route' }
  const ownState = input.passportOrigin === input.destinationCode
  const ruleOk = (ownState && input.ruleClass === 'own_state')
    || (!ownState && input.passportOrigin === 'CH' && input.ruleClass === 'ch_fza_free_movement')
    || (!ownState && (input.passportOrigin === 'DE' || input.passportOrigin === 'AT') && input.ruleClass === 'eu_free_movement')
    || (!ownState && input.passportOrigin !== 'CH' && input.passportOrigin !== 'DE' && input.passportOrigin !== 'AT' && input.ruleClass === 'third_country')
  if (!ruleOk) return { ok: false, reason: 'rule_class' }
  if (ownState && (input.researchDecision === 'GO' || input.researchDecision === 'B_BEDINGT')) return { ok: false, reason: 'own_state' }
  if (!LAUNCH_SLOTS.some(slot => slot.id === input.topicId)) return { ok: false, reason: 'topic' }
  if (HISTORICAL_ONLY.includes(input.topicId as (typeof HISTORICAL_ONLY)[number])) return { ok: false, reason: 'topic' }
  if (!TOKEN.test(input.itemKey) || !TOKEN.test(input.conditionKey)) return { ok: false, reason: 'item' }
  if (!['GO', 'B_BEDINGT', 'HOLD', 'N_A'].includes(input.researchDecision)) return { ok: false, reason: 'decision' }
  if (input.fixtureClass !== 'synthetic' && input.fixtureClass !== 'research_only_metadata') return { ok: false, reason: 'fixture' }
  if (input.tlIssueRef !== THROUGHPUT_ISSUE_REF) return { ok: false, reason: 'tl_ref' }
  if (!/^(?:[A-Z]{2}|CN-HK|CN-MO):[a-z0-9-]{3,64}$/.test(input.sourceId)) return { ok: false, reason: 'source' }
  if (!input.sourceId.startsWith(input.destinationCode + ':')) return { ok: false, reason: 'source' }
  for (const field of [input.sourceVersion, input.originalVersion, input.ruleBlockRef, input.methodRef, input.ownerRef] as const) {
    if (typeof field !== 'string' || field.length < 3 || field.length > 80 || /[|\n\r]/.test(field)) return { ok: false, reason: 'binding' }
  }
  if (![input.fetchedOn, input.acceptedOn, input.validFrom, input.validUntil].every(dateOk)) return { ok: false, reason: 'date' }
  if (input.fetchedOn > input.acceptedOn || input.validFrom > input.acceptedOn || input.acceptedOn > input.validUntil) return { ok: false, reason: 'date' }
  if (input.officialUrl !== null && (typeof input.officialUrl !== 'string' || !URL.test(input.officialUrl) || input.officialUrl.includes('..') || input.officialUrl.includes('@'))) {
    return { ok: false, reason: 'url' }
  }
  if (input.researchDecision === 'N_A' && (typeof input.legalBasis !== 'string' || input.legalBasis.length < 8 || input.legalBasis.length > 200)) {
    return { ok: false, reason: 'legal_basis' }
  }
  if (input.researchDecision === 'HOLD' && (typeof input.holdReason !== 'string' || input.holdReason.length < 8 || input.holdReason.length > 120)) {
    return { ok: false, reason: 'hold' }
  }
  if (input.researchDecision !== 'HOLD' && input.holdReason !== null) return { ok: false, reason: 'hold' }
  if (input.researchDecision !== 'N_A' && input.legalBasis !== null) return { ok: false, reason: 'legal_basis' }
  const positive = input.researchDecision === 'GO' || input.researchDecision === 'B_BEDINGT'
  if (positive && (typeof input.originalHex !== 'string' || !HEX.test(input.originalHex) || input.originalHex.length < 2)) {
    return { ok: false, reason: 'original_bytes' }
  }
  if (!positive && input.originalHex !== null) return { ok: false, reason: 'original_bytes' }
  if (input.fixtureClass === 'research_only_metadata' && input.researchDecision !== 'HOLD') return { ok: false, reason: 'fixture' }
  if (input.destinationCode === 'FR' && input.routeCode === 'FR-OM' && positive) return { ok: false, reason: 'route' }
  return { ok: true, identity: canonicalIdentityKey(input) }
}

export const PILOT_OFFICIAL_URLS = Object.freeze({
  entry: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F13512',
  lodgingForm: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F33458',
} as const)

/** Real TL metadata for CH/DE/AT → France métropolitaine. Original bytes were not archived
 * (WebFetch/403/JS challenge; #1319 has no stored French original). These rows are HOLD.
 */
export function pilotHoldMetadata(passportOrigin: 'CH' | 'DE' | 'AT'): DecisionInput {
  return Object.freeze({
    destinationCode: 'FR',
    passportOrigin,
    documentKind: 'ordinary_passport',
    purpose: 'tourism_short_stay',
    routeCode: 'FR-MET',
    ruleClass: passportOrigin === 'CH' ? 'ch_fza_free_movement' : 'eu_free_movement',
    topicId: 'K1',
    itemKey: 'pilot_metadata',
    conditionKey: 'french_original_missing',
    researchDecision: 'HOLD',
    fixtureClass: 'research_only_metadata',
    sourceId: 'FR:service-public-entry',
    sourceVersion: 'tl-2026-11-27-no-original-bytes',
    originalVersion: 'not_retrieved',
    fetchedOn: '2026-11-27',
    acceptedOn: '2026-11-28',
    validFrom: '2026-11-27',
    validUntil: '2026-11-28',
    ruleBlockRef: '1319-fr-met-original-bytes-missing',
    tlIssueRef: THROUGHPUT_ISSUE_REF,
    officialUrl: PILOT_OFFICIAL_URLS.entry,
    holdReason: 'french_original_bytes_unavailable',
    legalBasis: null,
    originalHex: null,
    methodRef: 'tl_1319_research_only',
    ownerRef: 'not_authorized',
  })
}

export const CARE_ID_BY_SLOT = Object.freeze(Object.fromEntries(LAUNCH_SLOTS.map(slot => [slot.id, slot.careId])))
export const SLOT_BY_CARE_ID = Object.freeze(Object.fromEntries(LAUNCH_SLOTS.map(slot => [slot.careId, slot.id])))

export function careIdsMatchLaunchSlots(): boolean {
  return CARE_IDS.length === 10 && new Set(CARE_IDS).size === 10
}
