// Isolated AT-V1-S4-D1 V4 readback decoder.
// Judges only the syntactic and temporal fitness of a synthetic V4 readback.
// A successful decode is an internal contract proof. It never claims source
// authority, publication rights or a confirmed production batch.

export const AT_V1_S4_STATUS = 'PREPARED_DISABLED' as const
export const AT_V1_S4_SOURCE_AUTHORITY_VERSION = 4 as const
export const AT_V1_S4_SEMANTIC_SCOPE =
  'CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY' as const
export const AT_V1_S4_MAX_AGE_SECONDS = 3600 as const
export const AT_V1_S4_MAX_AGE_MS = 3_600_000 as const
export const AT_V1_S4_RULE_VERSION_MIN = 1 as const
export const AT_V1_S4_RULE_VERSION_MAX = 2_147_483_646 as const

export const AT_V1_S4_SOURCE_URLS = Object.freeze([
  'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html',
  'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html',
  'https://www.bmeia.gv.at/oeb-bern/reise-nach-oesterreich/einreise-und-aufenthalt/wie-stelle-ich-einen-antrag/',
] as const)

export const AT_V1_S4_ACCEPTED_KEYS = Object.freeze([
  'status',
  'sourceAuthorityVersion',
  'citizenshipCountryCode',
  'destinationCountryCode',
  'documentType',
  'visaEffect',
  'visaMode',
  'semanticScope',
  'ruleVersion',
  'sourceCheckedAt',
  'verifiedAt',
  'expiresAt',
  'sourceUrls',
] as const)

export const AT_V1_S4_UNAVAILABLE = Object.freeze({
  status: 'unavailable' as const,
  title: 'Derzeit nicht verfügbar',
  message: 'Für diese Staatsangehörigkeit liegt derzeit keine bestätigte amtliche Visumauskunft vor.',
})

const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

export type AtV1S4RejectReason =
  | 'missing_trusted_server_time'
  | 'invalid_trusted_server_time'
  | 'invalid_readback'
  | 'missing_field'
  | 'unknown_field'
  | 'invalid_type'
  | 'authority_version_mismatch'
  | 'semantic_scope_mismatch'
  | 'identity_mismatch'
  | 'contradictory_identity'
  | 'invalid_timestamp'
  | 'future_timestamp'
  | 'source_stale'
  | 'fact_validity_exceeded'
  | 'fact_expired'
  | 'temporal_order_mismatch'
  | 'source_url_mismatch'
  | 'manipulated_runtime'

export type AtV1S4DecodedReadback = Readonly<{
  status: 'accepted'
  sourceAuthorityVersion: typeof AT_V1_S4_SOURCE_AUTHORITY_VERSION
  citizenshipCountryCode: 'CH'
  destinationCountryCode: 'AT'
  documentType: 'passport'
  visaEffect: 'not_required'
  visaMode: 'visa_exempt'
  semanticScope: typeof AT_V1_S4_SEMANTIC_SCOPE
  ruleVersion: number
  sourceCheckedAt: string
  verifiedAt: string
  expiresAt: string
  sourceUrls: typeof AT_V1_S4_SOURCE_URLS
}>

export type AtV1S4InternalProof = Readonly<{
  kind: 'internal_contract_proof'
  sourceAuthorityClaimed: false
  publicationAllowed: false
  productionBatchConfirmed: false
  decoded: AtV1S4DecodedReadback
  sourceAgeMs: number
  factValidityMs: number
  earliestDeadlineAt: string
}>

export type AtV1S4ContractDecision = Readonly<{
  status: 'internal_contract_proof' | 'rejected'
  mode: typeof AT_V1_S4_STATUS
  researchOnly: true
  publicationAllowed: false
  sourceAuthorityClaimed: false
  productionBatchConfirmed: false
  customerAnswer: typeof AT_V1_S4_UNAVAILABLE
  reason: AtV1S4RejectReason | null
  proof: AtV1S4InternalProof | null
  databaseCalls: 0
  networkCalls: 0
}>

function closed(reason: AtV1S4RejectReason): AtV1S4ContractDecision {
  return Object.freeze({
    status: 'rejected',
    mode: AT_V1_S4_STATUS,
    researchOnly: true,
    publicationAllowed: false,
    sourceAuthorityClaimed: false,
    productionBatchConfirmed: false,
    customerAnswer: AT_V1_S4_UNAVAILABLE,
    reason,
    proof: null,
    databaseCalls: 0,
    networkCalls: 0,
  })
}

function proven(
  decoded: AtV1S4DecodedReadback,
  sourceAgeMs: number,
  factValidityMs: number,
  earliestDeadlineAt: string,
): AtV1S4ContractDecision {
  return Object.freeze({
    status: 'internal_contract_proof',
    mode: AT_V1_S4_STATUS,
    researchOnly: true,
    publicationAllowed: false,
    sourceAuthorityClaimed: false,
    productionBatchConfirmed: false,
    customerAnswer: AT_V1_S4_UNAVAILABLE,
    reason: null,
    proof: Object.freeze({
      kind: 'internal_contract_proof',
      sourceAuthorityClaimed: false,
      publicationAllowed: false,
      productionBatchConfirmed: false,
      decoded,
      sourceAgeMs,
      factValidityMs,
      earliestDeadlineAt,
    }),
    databaseCalls: 0,
    networkCalls: 0,
  })
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key)
}

function canonicalUtcMs(value: unknown): number | null {
  if (typeof value !== 'string' || !UTC_INSTANT.test(value)) return null
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) return null
  if (new Date(parsed).toISOString() !== value) return null
  return parsed
}

function trustedServerTimeMs(server: unknown): number | AtV1S4RejectReason {
  if (server === undefined || server === null) return 'missing_trusted_server_time'
  if (!isPlainRecord(server)) return 'invalid_trusted_server_time'
  if (!hasOwn(server, 'trustedServerTime')) return 'missing_trusted_server_time'
  const value = server.trustedServerTime
  if (value === undefined || value === null) return 'missing_trusted_server_time'
  if (value instanceof Date) {
    const ms = value.getTime()
    return Number.isFinite(ms) ? ms : 'invalid_trusted_server_time'
  }
  const parsed = canonicalUtcMs(value)
  return parsed === null ? 'invalid_trusted_server_time' : parsed
}

function exactKeys(record: Record<string, unknown>): AtV1S4RejectReason | null {
  const actual = Object.keys(record)
  for (const key of AT_V1_S4_ACCEPTED_KEYS) {
    if (!hasOwn(record, key)) return 'missing_field'
  }
  for (const key of actual) {
    if (!(AT_V1_S4_ACCEPTED_KEYS as readonly string[]).includes(key)) return 'unknown_field'
  }
  if (actual.length !== AT_V1_S4_ACCEPTED_KEYS.length) return 'unknown_field'
  return null
}

function exactSourceUrls(value: unknown): value is typeof AT_V1_S4_SOURCE_URLS {
  if (!Array.isArray(value) || value.length !== AT_V1_S4_SOURCE_URLS.length) return false
  return AT_V1_S4_SOURCE_URLS.every((url, index) => value[index] === url)
}

function identityReason(record: Record<string, unknown>): AtV1S4RejectReason | null {
  const citizenship = record.citizenshipCountryCode
  const destination = record.destinationCountryCode
  const documentType = record.documentType
  if (typeof citizenship !== 'string' || citizenship.length === 0
    || typeof destination !== 'string' || destination.length === 0
    || typeof documentType !== 'string' || documentType.length === 0) {
    return 'invalid_type'
  }
  const citizenshipOk = citizenship === 'CH'
  const destinationOk = destination === 'AT'
  const documentOk = documentType === 'passport'
  if (citizenshipOk && destinationOk && documentOk) return null
  if ((citizenshipOk && !destinationOk) || (!citizenshipOk && destinationOk)) {
    return 'contradictory_identity'
  }
  return 'identity_mismatch'
}

/** Fail-closed isolated V4 readback admission. Never publishes or claims authority. */
export function decodeAtV1S4V4Readback(
  readback: unknown,
  server: unknown,
): AtV1S4ContractDecision {
  try {
    const now = trustedServerTimeMs(server)
    if (typeof now !== 'number') return closed(now)

    if (!isPlainRecord(readback)) return closed('invalid_readback')
    const keys = exactKeys(readback)
    if (keys) return closed(keys)

    if (readback.status !== 'accepted') return closed('invalid_type')
    if (typeof readback.sourceAuthorityVersion !== 'number'
      || !Number.isInteger(readback.sourceAuthorityVersion)) {
      return closed('invalid_type')
    }
    if (readback.sourceAuthorityVersion !== AT_V1_S4_SOURCE_AUTHORITY_VERSION) {
      return closed('authority_version_mismatch')
    }
    if (typeof readback.semanticScope !== 'string') return closed('invalid_type')
    if (readback.semanticScope !== AT_V1_S4_SEMANTIC_SCOPE) {
      return closed('semantic_scope_mismatch')
    }

    const identity = identityReason(readback)
    if (identity) return closed(identity)
    if (readback.visaEffect !== 'not_required' || readback.visaMode !== 'visa_exempt') {
      return closed('invalid_type')
    }
    if (typeof readback.ruleVersion !== 'number'
      || !Number.isInteger(readback.ruleVersion)
      || readback.ruleVersion < AT_V1_S4_RULE_VERSION_MIN
      || readback.ruleVersion > AT_V1_S4_RULE_VERSION_MAX) {
      return closed('invalid_type')
    }
    if (!exactSourceUrls(readback.sourceUrls)) return closed('source_url_mismatch')

    const sourceCheckedAt = canonicalUtcMs(readback.sourceCheckedAt)
    const verifiedAt = canonicalUtcMs(readback.verifiedAt)
    const expiresAt = canonicalUtcMs(readback.expiresAt)
    if (sourceCheckedAt === null || verifiedAt === null || expiresAt === null) {
      return closed('invalid_timestamp')
    }
    if (sourceCheckedAt > now || verifiedAt > now) return closed('future_timestamp')
    if (sourceCheckedAt > verifiedAt || verifiedAt >= expiresAt) {
      return closed('temporal_order_mismatch')
    }

    const sourceAgeMs = now - sourceCheckedAt
    const factValidityMs = expiresAt - verifiedAt
    const sourceDeadlineMs = sourceCheckedAt + AT_V1_S4_MAX_AGE_MS
    const earliestDeadlineMs = Math.min(sourceDeadlineMs, expiresAt)

    if (factValidityMs > AT_V1_S4_MAX_AGE_MS) return closed('fact_validity_exceeded')
    if (expiresAt > sourceDeadlineMs) return closed('fact_validity_exceeded')
    if (sourceAgeMs >= AT_V1_S4_MAX_AGE_MS) return closed('source_stale')
    if (now >= expiresAt) return closed('fact_expired')
    if (now >= earliestDeadlineMs) {
      return closed(sourceAgeMs >= AT_V1_S4_MAX_AGE_MS ? 'source_stale' : 'fact_expired')
    }

    const decoded: AtV1S4DecodedReadback = Object.freeze({
      status: 'accepted',
      sourceAuthorityVersion: AT_V1_S4_SOURCE_AUTHORITY_VERSION,
      citizenshipCountryCode: 'CH',
      destinationCountryCode: 'AT',
      documentType: 'passport',
      visaEffect: 'not_required',
      visaMode: 'visa_exempt',
      semanticScope: AT_V1_S4_SEMANTIC_SCOPE,
      ruleVersion: readback.ruleVersion,
      sourceCheckedAt: readback.sourceCheckedAt as string,
      verifiedAt: readback.verifiedAt as string,
      expiresAt: readback.expiresAt as string,
      sourceUrls: AT_V1_S4_SOURCE_URLS,
    })
    return proven(
      decoded,
      sourceAgeMs,
      factValidityMs,
      new Date(earliestDeadlineMs).toISOString(),
    )
  } catch {
    return closed('manipulated_runtime')
  }
}

export function atV1S4CustomerPublicationAllowed(): boolean {
  return false
}

export function atV1S4SourceAuthorityClaimed(): boolean {
  return false
}

export function atV1S4ProductionBatchConfirmed(): boolean {
  return false
}

export function atV1S4DatabaseCallCount(): 0 {
  return 0
}

export function atV1S4NetworkCallCount(): 0 {
  return 0
}

export function projectAtV1S4PublicAnswer(
  _decision?: AtV1S4ContractDecision | unknown,
): typeof AT_V1_S4_UNAVAILABLE {
  void _decision
  return AT_V1_S4_UNAVAILABLE
}
