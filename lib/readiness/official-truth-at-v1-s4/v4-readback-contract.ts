// Isolated AT-V1-S4-D1 V4 readback decoder.
// Judges only the syntactic and temporal fitness of a synthetic V4 readback.
// A successful decode is an internal contract proof. It never claims source
// authority, publication rights or a confirmed production batch.
// Input admission inspects own keys and property descriptors once. That check
// covers ordinary objects with accessors, hidden keys or symbols. It does not
// claim to recognise every manipulated runtime object, including arbitrary Proxies.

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
const ACCEPTED_KEY_SET = new Set<string>(AT_V1_S4_ACCEPTED_KEYS)
const SOURCE_URL_INDEX_KEYS = Object.freeze(['0', '1', '2'] as const)

export type AtV1S4RejectReason =
  | 'missing_trusted_server_time'
  | 'invalid_trusted_server_time'
  | 'invalid_readback'
  | 'missing_field'
  | 'unknown_field'
  | 'non_data_property'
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

type CapturedReadback = Readonly<{
  status: unknown
  sourceAuthorityVersion: unknown
  citizenshipCountryCode: unknown
  destinationCountryCode: unknown
  documentType: unknown
  visaEffect: unknown
  visaMode: unknown
  semanticScope: unknown
  ruleVersion: unknown
  sourceCheckedAt: unknown
  verifiedAt: unknown
  expiresAt: unknown
  sourceUrls: unknown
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

function isPlainRecord(value: unknown): value is Record<PropertyKey, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function isDataDescriptor(
  descriptor: PropertyDescriptor | undefined,
): descriptor is PropertyDescriptor & { value: unknown } {
  return descriptor !== undefined
    && descriptor.get === undefined
    && descriptor.set === undefined
    && Object.prototype.hasOwnProperty.call(descriptor, 'value')
}

function captureEnumerableDataValue(
  target: object,
  key: PropertyKey,
): { ok: true; value: unknown } | { ok: false; reason: AtV1S4RejectReason } {
  const descriptor = Object.getOwnPropertyDescriptor(target, key)
  if (!descriptor) return { ok: false, reason: 'missing_field' }
  if (!isDataDescriptor(descriptor) || descriptor.enumerable !== true) {
    return { ok: false, reason: 'non_data_property' }
  }
  return { ok: true, value: descriptor.value }
}

function captureExactDataRecord(
  value: unknown,
  allowedKeys: readonly string[],
): { ok: true; snapshot: Record<string, unknown> } | { ok: false; reason: AtV1S4RejectReason } {
  if (!isPlainRecord(value)) return { ok: false, reason: 'invalid_readback' }
  const ownKeys = Reflect.ownKeys(value)
  const allowed = new Set(allowedKeys)
  for (const key of ownKeys) {
    if (typeof key !== 'string' || !allowed.has(key)) {
      return { ok: false, reason: 'unknown_field' }
    }
  }
  if (ownKeys.length !== allowedKeys.length) return { ok: false, reason: 'missing_field' }

  const snapshot: Record<string, unknown> = {}
  for (const key of allowedKeys) {
    const captured = captureEnumerableDataValue(value, key)
    if (!captured.ok) return captured
    snapshot[key] = captured.value
  }
  return { ok: true, snapshot }
}

function captureSourceUrls(
  value: unknown,
): { ok: true; urls: readonly [unknown, unknown, unknown] } | { ok: false; reason: AtV1S4RejectReason } {
  if (!Array.isArray(value)) return { ok: false, reason: 'source_url_mismatch' }
  const ownKeys = Reflect.ownKeys(value)
  for (const key of ownKeys) {
    if (typeof key !== 'string') return { ok: false, reason: 'source_url_mismatch' }
    if (key !== 'length' && !(SOURCE_URL_INDEX_KEYS as readonly string[]).includes(key)) {
      return { ok: false, reason: 'source_url_mismatch' }
    }
  }

  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, 'length')
  if (!isDataDescriptor(lengthDescriptor) || lengthDescriptor.value !== 3) {
    return { ok: false, reason: 'source_url_mismatch' }
  }

  const urls: unknown[] = []
  for (const key of SOURCE_URL_INDEX_KEYS) {
    const captured = captureEnumerableDataValue(value, key)
    if (!captured.ok) return { ok: false, reason: 'source_url_mismatch' }
    urls.push(captured.value)
  }
  return { ok: true, urls: [urls[0], urls[1], urls[2]] }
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

  const ownKeys = Reflect.ownKeys(server)
  if (!ownKeys.includes('trustedServerTime')) return 'missing_trusted_server_time'
  for (const key of ownKeys) {
    if (key !== 'trustedServerTime') return 'invalid_trusted_server_time'
  }

  const captured = captureEnumerableDataValue(server, 'trustedServerTime')
  if (!captured.ok) {
    return captured.reason === 'missing_field'
      ? 'missing_trusted_server_time'
      : 'invalid_trusted_server_time'
  }
  const value = captured.value
  if (value === undefined || value === null) return 'missing_trusted_server_time'
  if (value instanceof Date) {
    const ms = Date.prototype.getTime.call(value)
    return Number.isFinite(ms) ? ms : 'invalid_trusted_server_time'
  }
  const parsed = canonicalUtcMs(value)
  return parsed === null ? 'invalid_trusted_server_time' : parsed
}

function identityReason(snapshot: CapturedReadback): AtV1S4RejectReason | null {
  const citizenship = snapshot.citizenshipCountryCode
  const destination = snapshot.destinationCountryCode
  const documentType = snapshot.documentType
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

function capturedReadback(value: unknown): CapturedReadback | AtV1S4RejectReason {
  const captured = captureExactDataRecord(value, AT_V1_S4_ACCEPTED_KEYS)
  if (!captured.ok) return captured.reason
  const snapshot = captured.snapshot
  for (const key of AT_V1_S4_ACCEPTED_KEYS) {
    if (!ACCEPTED_KEY_SET.has(key) || !Object.prototype.hasOwnProperty.call(snapshot, key)) {
      return 'missing_field'
    }
  }
  return Object.freeze({
    status: snapshot.status,
    sourceAuthorityVersion: snapshot.sourceAuthorityVersion,
    citizenshipCountryCode: snapshot.citizenshipCountryCode,
    destinationCountryCode: snapshot.destinationCountryCode,
    documentType: snapshot.documentType,
    visaEffect: snapshot.visaEffect,
    visaMode: snapshot.visaMode,
    semanticScope: snapshot.semanticScope,
    ruleVersion: snapshot.ruleVersion,
    sourceCheckedAt: snapshot.sourceCheckedAt,
    verifiedAt: snapshot.verifiedAt,
    expiresAt: snapshot.expiresAt,
    sourceUrls: snapshot.sourceUrls,
  })
}

/** Fail-closed isolated V4 readback admission. Never publishes or claims authority. */
export function decodeAtV1S4V4Readback(
  readback: unknown,
  server: unknown,
): AtV1S4ContractDecision {
  try {
    const now = trustedServerTimeMs(server)
    if (typeof now !== 'number') return closed(now)

    const snapshot = capturedReadback(readback)
    if (typeof snapshot === 'string') return closed(snapshot)

    if (snapshot.status !== 'accepted') return closed('invalid_type')
    if (typeof snapshot.sourceAuthorityVersion !== 'number'
      || !Number.isInteger(snapshot.sourceAuthorityVersion)) {
      return closed('invalid_type')
    }
    if (snapshot.sourceAuthorityVersion !== AT_V1_S4_SOURCE_AUTHORITY_VERSION) {
      return closed('authority_version_mismatch')
    }
    if (typeof snapshot.semanticScope !== 'string') return closed('invalid_type')
    if (snapshot.semanticScope !== AT_V1_S4_SEMANTIC_SCOPE) {
      return closed('semantic_scope_mismatch')
    }

    const identity = identityReason(snapshot)
    if (identity) return closed(identity)
    if (snapshot.visaEffect !== 'not_required' || snapshot.visaMode !== 'visa_exempt') {
      return closed('invalid_type')
    }
    if (typeof snapshot.ruleVersion !== 'number'
      || !Number.isInteger(snapshot.ruleVersion)
      || snapshot.ruleVersion < AT_V1_S4_RULE_VERSION_MIN
      || snapshot.ruleVersion > AT_V1_S4_RULE_VERSION_MAX) {
      return closed('invalid_type')
    }

    const capturedUrls = captureSourceUrls(snapshot.sourceUrls)
    if (!capturedUrls.ok) return closed(capturedUrls.reason)
    if (capturedUrls.urls[0] !== AT_V1_S4_SOURCE_URLS[0]
      || capturedUrls.urls[1] !== AT_V1_S4_SOURCE_URLS[1]
      || capturedUrls.urls[2] !== AT_V1_S4_SOURCE_URLS[2]) {
      return closed('source_url_mismatch')
    }

    const sourceCheckedAt = canonicalUtcMs(snapshot.sourceCheckedAt)
    const verifiedAt = canonicalUtcMs(snapshot.verifiedAt)
    const expiresAt = canonicalUtcMs(snapshot.expiresAt)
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
      ruleVersion: snapshot.ruleVersion,
      sourceCheckedAt: snapshot.sourceCheckedAt as string,
      verifiedAt: snapshot.verifiedAt as string,
      expiresAt: snapshot.expiresAt as string,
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
