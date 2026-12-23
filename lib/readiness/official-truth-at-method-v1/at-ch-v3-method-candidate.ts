// CH→AT only: code-owned proposed V3 method revision 3.
// Successor of revision 2. December originals are bound here. Revision 2 and
// all November pins remain immutable. This is NOT Owner approval, NOT a DB
// method, and NOT an HRS/BG1/customer publication.
import 'server-only'
import { sha256Hex } from '@/lib/readiness/digest'
import { readV3MethodRevisionDraft } from '../official-truth-product-v3/contract'
import { readMa1MethodBinding } from '../official-truth-product-v3/method/contract'
import { AT_OFFICIAL_PUBLICATIONS } from '../official-truth-at-source-reader/publications'

const METHOD_ID = 'jetnity-destination-primary-at-visa' as const
const sourceEditions = Object.freeze([
  Object.freeze({ id: 'bmi-visa-nationality-matrix', bytes: 499104,
    sha256: '987dcc9513a7cac0d59a6f1a6f8738fafd81e334cc152b2a2b5b782f17084fbb',
    watchState: 'changed' as const, edition: '2026-12-02' }),
  Object.freeze({ id: 'bmi-general-entry', bytes: 91655,
    sha256: '6d47d0c66def2a636b6fb6d3f07011476364a667068770b047426134386a4eb8',
    watchState: 'changed' as const, edition: null }),
  Object.freeze({ id: 'bmeia-bern-how-to-apply', bytes: 172428,
    sha256: '3393b2e24e41e1090324982ec42db99bc137c03f7f6fabd918abb9a72fda77b3',
    watchState: 'changed' as const, edition: null }),
])
const sourcePins = Object.freeze(AT_OFFICIAL_PUBLICATIONS.map((publication, index) => {
  const entry = sourceEditions[index]
  if (!entry || entry.id !== publication.id || entry.bytes < 1 || entry.bytes > 524288
    || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw Error('at_ch_v3_source_identity')
  return Object.freeze({ publicationId: entry.id, url: publication.url,
    originalBytes: entry.bytes, originalSha256: entry.sha256,
    observedEdition: entry.edition, watchState: entry.watchState })
}))
const proposal = readV3MethodRevisionDraft({
  schema: 3 as const,
  method: { methodId: METHOD_ID, revision: 3 },
  predecessor: { methodId: METHOD_ID, revision: 2 },
  status: 'NOT_APPROVED' as const,
  createdAt: '2026-12-23T16:09:06.051Z',
  primaryPolicy: 'one_clear_qualified_destination_primary' as const,
  counterCheckPolicy: 'when_available' as const,
  conflictPolicy: 'positive_method_valid_resolution' as const,
  operatingProposal: {
    primaryMaxAgeSeconds: 3600, checkIntervalSeconds: 3600,
    optionalAttemptLimit: 1, optionalTimeBudgetMilliseconds: 10000,
    attemptPlanRevision: 3,
  },
})
if (!proposal.ok) throw Error('at_ch_v3_method_draft_invalid')
const packageText = JSON.stringify({
  schema: 1, kind: 'jetnity_at_ch_v3_source_method_unapproved_candidate',
  destination: 'AT', citizenship: 'CH', requirement: 'visa',
  document: 'ordinary_valid_swiss_passport', route: 'direct_entry',
  stay: 'up_to_three_months', purpose: 'tourist_short_stay',
  effect: 'no_visa_required', sourcePins, draft: proposal.value,
  predecessorRevision: 2,
  novemberPinsRemainImmutable: true,
  decemberRequalification: '2026-12-23T16:09:06.051Z',
  immutableOriginals: true,
  forbidden: ['other_passports', 'other_topics', 'transit', 'outdated_source',
    'method_revision_2_silent_pin_replacement', 'unqualified_source_publication',
    'method_approval_as_product_approval'],
  assertion: 'NOT_STAGED_NOT_APPROVED_NOT_INSTALLED_NOT_PUBLISHED',
})
const binding = readMa1MethodBinding(proposal.value,
  new TextEncoder().encode(packageText), sha256Hex(packageText))
if (!binding.ok) throw Error('at_ch_v3_method_binding_invalid')

/** Shape-only selection. Does NOT establish a source, owner or method receipt. */
export function atChV3ScopeMatches(value: Readonly<{
  citizenshipCountryCode: string; destinationCountryCode: string;
  requirementType: string; documentType: string; route: string;
}>): boolean {
  return value.citizenshipCountryCode === 'CH'
    && value.destinationCountryCode === 'AT'
    && value.requirementType === 'visa'
    && value.documentType === 'passport'
    && value.route === 'direct_entry'
}

export const AT_CH_METHOD_V3_CANDIDATE = Object.freeze({
  status: 'DRAFT_NOT_STAGED' as const,
  sourceQualificationWritten: false as const,
  ownerMethodStaged: false as const,
  ownerMethodApproved: false as const,
  bg1ProtectedSuccessorInstalled: false as const,
  publisherRebound: false as const,
  positiveCustomerFacts: 0 as const,
  sourcePins, method: proposal.value, binding: binding.value,
  sourceDecisionScope: 'CH citizen with valid Swiss passport, direct entry to AT, tourist stay up to three months, visa only' as const,
  predecessorRevision: 2 as const,
})
