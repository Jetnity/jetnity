// RESEARCH_ONLY preparation for the first CH→AT product slice.
// This module never publishes a customer fact, never grants legal approval,
// and never replaces the existing Owner+AAL2 method or visitor guards.

export const AT_CH_PRODUCT_V1_CHECKED_AT = '2026-12-23T14:50:54.759Z' as const
export const AT_CH_PRODUCT_V1_MAX_AGE_MS = 86_400_000
export const AT_CH_PRODUCT_V1_STATUS = 'RESEARCH_ONLY' as const
export const AT_CH_PRODUCT_V1_PRODUCT_RELEASE_GRANTED: boolean = false

export const AT_CH_PRODUCT_V1_SCOPE = Object.freeze({
  citizenshipCountryCode: 'CH',
  destinationCountryCode: 'AT',
  documentType: 'swiss_passport',
  purpose: 'tourist_short_stay',
  stay: 'up_to_three_months',
  route: 'direct_entry',
} as const)

export const AT_CH_PRODUCT_V1_VALIDITY_NOTICE =
  'Forschungsbefund vom 23.12.2026, gebunden an die genannten Originalbytes. Keine Kundenauskunft, keine Einreisegarantie und keine rechtliche Freigabe. Official Truth bleibt RESEARCH_ONLY bis zur gesonderten Owner+AAL2-Produktfreigabe.' as const

export const AT_CH_PRODUCT_V1_UNAVAILABLE = Object.freeze({
  status: 'unavailable' as const,
  title: 'Derzeit nicht verfügbar',
  message: 'Für diese Staatsangehörigkeit liegt derzeit keine bestätigte amtliche Visumauskunft vor.',
})

const BMI_ENTRY = 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html'
const BMI_VISA = 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html'
const BERN = 'https://www.bmeia.gv.at/oeb-bern/reise-nach-oesterreich/einreise-und-aufenthalt/wie-stelle-ich-einen-antrag/'

export const AT_CH_PRODUCT_V1_CURRENT_SOURCES = Object.freeze([
  Object.freeze({
    id: 'bmi-general-entry',
    url: BMI_ENTRY,
    bytes: 91655,
    sha256: '6d47d0c66def2a636b6fb6d3f07011476364a667068770b047426134386a4eb8',
    previousSha256: 'ab2b735bf53e21a83c447fe9cfefabd7ffc54406f68793d01acac421fd6c301e',
    previousBytes: 91655,
    identity: 'changed' as const,
    editorialMarker: 'Letzte Aktualisierung: 15. September 2026',
  }),
  Object.freeze({
    id: 'bmi-visa-nationality-matrix',
    url: BMI_VISA,
    bytes: 499104,
    sha256: '987dcc9513a7cac0d59a6f1a6f8738fafd81e334cc152b2a2b5b782f17084fbb',
    previousSha256: 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778',
    previousBytes: 498415,
    identity: 'changed' as const,
    editorialMarker: '(Stand: 2. Dezember 2026)',
  }),
  Object.freeze({
    id: 'bmeia-bern-how-to-apply',
    url: BERN,
    bytes: 172428,
    sha256: '3393b2e24e41e1090324982ec42db99bc137c03f7f6fabd918abb9a72fda77b3',
    previousSha256: 'b8ae6ea71f8ca44556ec30be7921de9c18c26211da1a6175d9b5c0bda85aabc8',
    previousBytes: 172428,
    identity: 'changed' as const,
    editorialMarker: null,
  }),
] as const)

export const AT_CH_PRODUCT_V1_RESEARCH_FINDINGS = Object.freeze([
  Object.freeze({
    id: 'visa',
    sourceId: 'bmi-general-entry',
    quote: 'EU-, EWR- und Schweizer Staatsangehörige sind freizügigkeitsberechtigt und benötigen für die Einreise nach Österreich kein Visum.',
  }),
  Object.freeze({
    id: 'visa-matrix',
    sourceId: 'bmi-visa-nationality-matrix',
    quote: 'Schweiz / EU-Visumpflicht: EU-Freizügigkeit',
  }),
  Object.freeze({
    id: 'visa-bern',
    sourceId: 'bmeia-bern-how-to-apply',
    quote: 'Staatsangehörige von EU/EWR-Staaten und der Schweiz brauchen zur Einreise nach Österreich kein Visum.',
  }),
  Object.freeze({
    id: 'document',
    sourceId: 'bmi-general-entry',
    quote: 'Bei der Grenzkontrolle müssen sie grundsätzlich einen gültigen Reisepass oder Personalausweis vorlegen. Ein Führerschein ist kein Reisedokument.',
  }),
  Object.freeze({
    id: 'stay',
    sourceId: 'bmi-general-entry',
    quote: 'Ein Aufenthalt in Österreich von bis zu drei Monaten ist ohne weitere Voraussetzungen möglich. Die für Drittstaatsangehörige geltenden Anforderungen – etwa der Nachweis des Reisezwecks, ausreichender finanzieller Mittel oder die Einhaltung der 90/180-Tage-Regel – kommen nicht zur Anwendung.',
  }),
] as const)

export type AtChProductV1SourceObservation = Readonly<{
  id: string
  url: string
  bytes: number
  sha256: string
}>

export type AtChProductV1Evidence = Readonly<{
  citizenshipCountryCode: string
  destinationCountryCode: string
  documentType: string
  purpose: string
  stay: string
  route: string
  checkedAt: string
  validityNotice: string
  sources: readonly AtChProductV1SourceObservation[]
  ownerAal2Released: boolean
  approvedCopyPresent: boolean
  researchQuotes: readonly string[]
}>

export type AtChProductV1Decision = Readonly<{
  status: 'unavailable'
  researchOnly: true
  publicationAllowed: false
  customerAnswer: typeof AT_CH_PRODUCT_V1_UNAVAILABLE
  reason:
    | 'scope_mismatch'
    | 'missing_evidence'
    | 'expired_evidence'
    | 'contradictory_evidence'
    | 'source_identity_mismatch'
    | 'unreleased'
    | 'research_only'
  researchFindings: typeof AT_CH_PRODUCT_V1_RESEARCH_FINDINGS | null
  checkedAt: typeof AT_CH_PRODUCT_V1_CHECKED_AT | null
  validityNotice: typeof AT_CH_PRODUCT_V1_VALIDITY_NOTICE | null
}>

const utcInstant = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/

function closed(
  reason: AtChProductV1Decision['reason'],
  research: boolean,
): AtChProductV1Decision {
  return Object.freeze({
    status: 'unavailable',
    researchOnly: true,
    publicationAllowed: false,
    customerAnswer: AT_CH_PRODUCT_V1_UNAVAILABLE,
    reason,
    researchFindings: research ? AT_CH_PRODUCT_V1_RESEARCH_FINDINGS : null,
    checkedAt: research ? AT_CH_PRODUCT_V1_CHECKED_AT : null,
    validityNotice: research ? AT_CH_PRODUCT_V1_VALIDITY_NOTICE : null,
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function scopeMatches(evidence: Record<string, unknown>): boolean {
  return evidence.citizenshipCountryCode === AT_CH_PRODUCT_V1_SCOPE.citizenshipCountryCode
    && evidence.destinationCountryCode === AT_CH_PRODUCT_V1_SCOPE.destinationCountryCode
    && evidence.documentType === AT_CH_PRODUCT_V1_SCOPE.documentType
    && evidence.purpose === AT_CH_PRODUCT_V1_SCOPE.purpose
    && evidence.stay === AT_CH_PRODUCT_V1_SCOPE.stay
    && evidence.route === AT_CH_PRODUCT_V1_SCOPE.route
}

function sourcesMatch(sources: unknown): boolean {
  if (!Array.isArray(sources) || sources.length !== AT_CH_PRODUCT_V1_CURRENT_SOURCES.length) return false
  return AT_CH_PRODUCT_V1_CURRENT_SOURCES.every((expected, index) => {
    const observed = sources[index]
    return isRecord(observed)
      && observed.id === expected.id
      && observed.url === expected.url
      && observed.bytes === expected.bytes
      && observed.sha256 === expected.sha256
  })
}

function quotesMatch(quotes: unknown): boolean {
  if (!Array.isArray(quotes) || quotes.length !== AT_CH_PRODUCT_V1_RESEARCH_FINDINGS.length) return false
  return AT_CH_PRODUCT_V1_RESEARCH_FINDINGS.every((finding, index) => quotes[index] === finding.quote)
}

function currentTimeMs(now: unknown): number | null {
  if (!(now instanceof Date)) return null
  const current = now.getTime()
  return Number.isFinite(current) ? current : null
}

/** Fail-closed admission. Complete research evidence still cannot publish. */
export function evaluateAtChProductV1(
  evidence: unknown,
  now: unknown,
): AtChProductV1Decision {
  try {
    if (!isRecord(evidence)) return closed('missing_evidence', false)
    if (!isNonEmptyString(evidence.citizenshipCountryCode)
      || !isNonEmptyString(evidence.destinationCountryCode)
      || !isNonEmptyString(evidence.documentType)
      || !isNonEmptyString(evidence.purpose)
      || !isNonEmptyString(evidence.stay)
      || !isNonEmptyString(evidence.route)) {
      return closed('missing_evidence', false)
    }
    if (!scopeMatches(evidence)) return closed('scope_mismatch', false)
    if (typeof evidence.checkedAt !== 'string' || !utcInstant.test(evidence.checkedAt)
      || evidence.checkedAt !== AT_CH_PRODUCT_V1_CHECKED_AT) {
      return closed('missing_evidence', false)
    }
    if (evidence.validityNotice !== AT_CH_PRODUCT_V1_VALIDITY_NOTICE) {
      return closed('missing_evidence', false)
    }
    if (!Array.isArray(evidence.sources) || evidence.sources.some(entry => !isRecord(entry))) {
      return closed('missing_evidence', false)
    }
    if (!sourcesMatch(evidence.sources)) return closed('source_identity_mismatch', false)
    if (!Array.isArray(evidence.researchQuotes)
      || evidence.researchQuotes.some(quote => typeof quote !== 'string')) {
      return closed('missing_evidence', false)
    }
    if (!quotesMatch(evidence.researchQuotes)) return closed('contradictory_evidence', false)
    const checked = Date.parse(evidence.checkedAt)
    const current = currentTimeMs(now)
    if (!Number.isFinite(checked) || current === null || current < checked
      || current - checked >= AT_CH_PRODUCT_V1_MAX_AGE_MS) {
      return closed('expired_evidence', false)
    }
    if (evidence.ownerAal2Released !== true || evidence.approvedCopyPresent !== true
      || AT_CH_PRODUCT_V1_PRODUCT_RELEASE_GRANTED !== true) {
      return closed(evidence.ownerAal2Released === true && evidence.approvedCopyPresent === true
        ? 'research_only' : 'unreleased', true)
    }
    return closed('research_only', true)
  } catch {
    return closed('missing_evidence', false)
  }
}

export function boundAtChProductV1Evidence(
  overrides: Partial<AtChProductV1Evidence> = {},
): AtChProductV1Evidence {
  return {
    citizenshipCountryCode: AT_CH_PRODUCT_V1_SCOPE.citizenshipCountryCode,
    destinationCountryCode: AT_CH_PRODUCT_V1_SCOPE.destinationCountryCode,
    documentType: AT_CH_PRODUCT_V1_SCOPE.documentType,
    purpose: AT_CH_PRODUCT_V1_SCOPE.purpose,
    stay: AT_CH_PRODUCT_V1_SCOPE.stay,
    route: AT_CH_PRODUCT_V1_SCOPE.route,
    checkedAt: AT_CH_PRODUCT_V1_CHECKED_AT,
    validityNotice: AT_CH_PRODUCT_V1_VALIDITY_NOTICE,
    sources: AT_CH_PRODUCT_V1_CURRENT_SOURCES.map(source => ({
      id: source.id, url: source.url, bytes: source.bytes, sha256: source.sha256,
    })),
    ownerAal2Released: false,
    approvedCopyPresent: false,
    researchQuotes: AT_CH_PRODUCT_V1_RESEARCH_FINDINGS.map(finding => finding.quote),
    ...overrides,
  }
}

/** Production customer publication stays closed in this preparation.
 * The extra non-Dev Austria route lock is global: it is not limited to
 * Swiss passports and does not invent Owner+AAL2 or approved-copy release. */
export function atChProductV1CustomerPublicationAllowed(): boolean {
  return false
}
