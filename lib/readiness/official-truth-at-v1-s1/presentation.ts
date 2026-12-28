// Shared isolated presentation for /einreise and Workspace «Einreise & Visum».
// Positive research display requires the isolated harness access token.
// Regular visitor paths never import this module.

import {
  AT_V1_S1_TEST_DATA_MARK,
  AT_V1_S1_UNAVAILABLE,
  evaluateAtV1S1Research,
  type AtV1S1ResearchDecision,
} from './decision'

export const AT_V1_S1_SURFACES = Object.freeze(['einreise', 'workspace'] as const)
export type AtV1S1Surface = (typeof AT_V1_S1_SURFACES)[number]

export const AT_V1_S1_ISOLATED_ACCESS = Object.freeze({
  isolatedHarness: true,
  controlledTestTime: true,
  testDataMark: AT_V1_S1_TEST_DATA_MARK,
})

export type AtV1S1Presentation = Readonly<{
  surface: AtV1S1Surface
  status: 'unavailable' | 'research_visa_not_required'
  researchOnly: true
  publicationAllowed: false
  title: string
  message: string
  statement: string | null
  checkedAt: string | null
  validityNotice: string | null
  officialSources: readonly string[] | null
  testDataMark: string | null
  decision: AtV1S1ResearchDecision
}>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isolatedAccess(access: unknown): boolean {
  return isRecord(access)
    && access.isolatedHarness === true
    && access.controlledTestTime === true
    && access.testDataMark === AT_V1_S1_ISOLATED_ACCESS.testDataMark
}

function closedView(
  surface: AtV1S1Surface,
  decision: AtV1S1ResearchDecision,
): AtV1S1Presentation {
  return Object.freeze({
    surface,
    status: 'unavailable',
    researchOnly: true,
    publicationAllowed: false,
    title: AT_V1_S1_UNAVAILABLE.title,
    message: AT_V1_S1_UNAVAILABLE.message,
    statement: null,
    checkedAt: null,
    validityNotice: null,
    officialSources: null,
    testDataMark: null,
    decision,
  })
}

function researchView(
  surface: AtV1S1Surface,
  decision: AtV1S1ResearchDecision,
): AtV1S1Presentation {
  return Object.freeze({
    surface,
    status: 'research_visa_not_required',
    researchOnly: true,
    publicationAllowed: false,
    title: 'Forschungsbefund, keine Kundenauskunft',
    message: 'Isolierter RESEARCH_ONLY-Durchstich. Die Angabe gilt nur im Testharness.',
    statement: decision.statement,
    checkedAt: decision.checkedAt,
    validityNotice: decision.validityNotice,
    officialSources: decision.officialSources,
    testDataMark: AT_V1_S1_ISOLATED_ACCESS.testDataMark,
    decision,
  })
}

function presentSurface(
  surface: AtV1S1Surface,
  decision: AtV1S1ResearchDecision,
  access: unknown,
): AtV1S1Presentation {
  if (!isolatedAccess(access)) return closedView(surface, decision)
  if (decision.status !== 'research_visa_not_required'
    || decision.publicationAllowed !== false
    || !decision.statement
    || !decision.checkedAt
    || !decision.validityNotice
    || !decision.officialSources) {
    return closedView(surface, decision)
  }
  return researchView(surface, decision)
}

/** Both surfaces consume the same deterministic decision. */
export function presentAtV1S1Surfaces(
  scope: unknown,
  evidence: unknown,
  now: unknown,
  access: unknown,
): Readonly<{
  decision: AtV1S1ResearchDecision
  einreise: AtV1S1Presentation
  workspace: AtV1S1Presentation
}> {
  const decision = evaluateAtV1S1Research(scope, evidence, now)
  return Object.freeze({
    decision,
    einreise: presentSurface('einreise', decision, access),
    workspace: presentSurface('workspace', decision, access),
  })
}
