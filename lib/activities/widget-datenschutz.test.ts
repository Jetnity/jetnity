import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activityWidgetErlaubt } from '@/lib/activities/widget-datenschutz'
import { readCmpApi } from '@/lib/privacy/privacybee-cmp/schnappschuss'

function snapshot(analytics: boolean, explicit = true) {
  const consents: Record<string, boolean> = {
    SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true, ANALYTICS_STORAGE: analytics,
    AD_STORAGE: true, AD_USER_DATA: true, AD_PERSONALIZATION: true, PERSONALIZATION_STORAGE: true,
  }
  return readCmpApi({ getConsent: (name: string) => consents[name], getAllConsents: () => consents, hasExplicitConsent: () => explicit })
}
test('activity widgets always require explicit PrivacyBee consent', () => {
  assert.equal(activityWidgetErlaubt(readCmpApi(undefined)), false)
  assert.equal(activityWidgetErlaubt(readCmpApi({})), false)
})
test('refusal, withdrawal, pending and broken reads cannot be turned into agreement', () => {
  assert.equal(activityWidgetErlaubt(snapshot(true)), true)
  assert.equal(activityWidgetErlaubt(snapshot(false)), false)
  assert.equal(activityWidgetErlaubt(snapshot(true, false)), false)
  assert.equal(activityWidgetErlaubt({ status: 'unusable', reason: 'inconsistent_read' }), false)
})
