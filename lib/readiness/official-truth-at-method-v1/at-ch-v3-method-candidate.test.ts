import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AT_CH_METHOD_V2_CANDIDATE } from './at-ch-v2-method-candidate'
import { AT_CH_METHOD_V3_CANDIDATE, atChV3ScopeMatches } from './at-ch-v3-method-candidate'
import { readV3MethodRevisionDraft } from '../official-truth-product-v3/contract'
import { readMa1FixedBinding } from '../official-truth-product-v3/method/contract'

const valid = { citizenshipCountryCode: 'CH', destinationCountryCode: 'AT',
  requirementType: 'visa', documentType: 'passport', route: 'direct_entry' }

test('CH→AT method revision 3 binds December originals and leaves revision 2 unchanged', () => {
  const next = AT_CH_METHOD_V3_CANDIDATE
  const previous = AT_CH_METHOD_V2_CANDIDATE
  assert.equal(next.status, 'DRAFT_NOT_STAGED')
  assert.equal(next.predecessorRevision, 2)
  assert.equal(next.sourcePins.length, 3)
  assert.deepEqual(next.sourcePins.map(s => s.originalBytes), [499104, 91655, 172428])
  assert.equal(next.sourcePins[0].originalSha256, '987dcc9513a7cac0d59a6f1a6f8738fafd81e334cc152b2a2b5b782f17084fbb')
  assert.equal(next.sourcePins[1].originalSha256, '6d47d0c66def2a636b6fb6d3f07011476364a667068770b047426134386a4eb8')
  assert.equal(next.sourcePins[2].originalSha256, '3393b2e24e41e1090324982ec42db99bc137c03f7f6fabd918abb9a72fda77b3')
  assert.ok(next.sourcePins.every(s => s.watchState === 'changed'))
  assert.deepEqual(previous.sourcePins.map(s => s.originalBytes), [498415, 91655, 172428])
  assert.equal(previous.sourcePins[0].originalSha256, 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778')
  assert.equal(previous.sourcePins[1].originalSha256, 'ab2b735bf53e21a83c447fe9cfefabd7ffc54406f68793d01acac421fd6c301e')
  assert.equal(previous.sourcePins[2].originalSha256, '2521a95cc70490decb12051b28f1e5d208b9429ffb589e2491b34ca110f62cbe')
  assert.equal(previous.method.method.revision, 2)
})

test('CH→AT candidate method revision 3 is a valid unapproved successor, not an authority receipt', () => {
  const x = AT_CH_METHOD_V3_CANDIDATE
  assert.equal(x.method.method.revision, 3)
  assert.deepEqual(x.method.predecessor, { methodId: 'jetnity-destination-primary-at-visa', revision: 2 })
  assert.equal(x.method.status, 'NOT_APPROVED')
  assert.equal(readV3MethodRevisionDraft(x.method).ok, true)
  assert.equal(readMa1FixedBinding(x.binding).ok, true)
  assert.equal(x.binding.revision, 3)
  assert.equal(x.binding.methodDigest, '714040d9d3d212af5be98b0a291a685bba9c9d6a402a66d02961dd56e720c6b0')
  assert.equal(x.binding.packageDigest, '608a63e7f6969d943aa7f76ef5ed1c23364f95e991d5dbe57c559720be9043da')
  assert.equal(x.ownerMethodStaged, false)
  assert.equal(x.ownerMethodApproved, false)
  assert.equal(x.sourceQualificationWritten, false)
  assert.equal(x.bg1ProtectedSuccessorInstalled, false)
  assert.equal(x.publisherRebound, false)
  assert.equal(x.positiveCustomerFacts, 0)
})

test('no other passports, transit, document classes or topics inherit the CH→AT visa candidate', () => {
  assert.equal(atChV3ScopeMatches(valid), true)
  for (const field of Object.keys(valid) as Array<keyof typeof valid>) {
    assert.equal(atChV3ScopeMatches({ ...valid, [field]: 'INVALID' }), false)
  }
  assert.equal(atChV3ScopeMatches({ ...valid, citizenshipCountryCode: 'DE' }), false)
  assert.equal(atChV3ScopeMatches({ ...valid, route: 'transit' }), false)
  assert.equal(atChV3ScopeMatches({ ...valid, requirementType: 'vaccination' }), false)
})
