// Synthetische Stripe-ähnliche Daten. Keine echten Kennungen, keine Geheimnisse.

export const TEST_KONTO = '11111111-1111-4111-8111-111111111111'
export const TEST_KONTO_FREMD = '22222222-2222-4222-8222-222222222222'
export const TEST_GEHEIMNIS = 'whsec_synthetisch_nur_fuer_lokale_pruefung'
export const TEST_ABO = 'sub_synthetisch_1'
export const TEST_KUNDE = 'cus_synthetisch_1'
export const TEST_PERIODE_START = 1_796_083_200 // 2026-12-01T00:00:00Z
export const TEST_PERIODE_ENDE = 1_798_761_600 // 2027-01-01T00:00:00Z
export const TEST_JETZT_MS = Date.parse('2026-12-15T12:00:00.000Z')
export const TEST_ANBIETER_STAND = '2026-12-15T12:00:00.000Z'

export function stripeAboObjekt(teile: Record<string, unknown> = {}) {
  return {
    id: TEST_ABO,
    object: 'subscription',
    customer: TEST_KUNDE,
    status: 'active',
    cancel_at_period_end: false,
    pause_collection: null,
    current_period_start: TEST_PERIODE_START,
    current_period_end: TEST_PERIODE_ENDE,
    ...teile,
  }
}

export function stripeAboStand(teile: Partial<{
  id: string
  customer: string | null
  status: string
  cancelAtPeriodEnd: boolean
  pauseCollection: boolean
  currentPeriodStart: number
  currentPeriodEnd: number
}> = {}) {
  return {
    id: TEST_ABO,
    customer: TEST_KUNDE,
    status: 'active',
    cancelAtPeriodEnd: false,
    pauseCollection: false,
    currentPeriodStart: TEST_PERIODE_START,
    currentPeriodEnd: TEST_PERIODE_ENDE,
    ...teile,
  }
}

export function stripeEreignis(teile: { id?: string; type?: string; object?: Record<string, unknown> } = {}) {
  return {
    id: teile.id ?? 'evt_synthetisch_1',
    object: 'event',
    type: teile.type ?? 'customer.subscription.updated',
    created: Math.floor(TEST_JETZT_MS / 1000),
    data: { object: teile.object ?? stripeAboObjekt() },
  }
}
