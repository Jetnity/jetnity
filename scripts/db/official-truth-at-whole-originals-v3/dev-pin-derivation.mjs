// Independent pin derivation for the Dev-only successor.
// The authorized predecessor packages do not contain pg_get_functiondef or
// pg_get_constraintdef bytes, membership option rows, or MA1 row text.
// Observed catalog hashes are not an input and are not a pin.

export function deriveDevPins() {
  return {
    status: 'NOT_RUN',
    stop: 'PIN_DERIVATION_NOT_RUN',
    adoptedObservedHashes: false,
    trustOnFirstUse: false,
    syntheticTestPins: 'unchanged_separate_contract',
    hostedTargetAllowed: false,
    devServerIdentity: 'STOP',
    bg1Successor: 'BG1_V16_DOES_NOT_COVER_NEW_PRIVATE_CATALOG',
    missing: [
      'pg_get_functiondef bytes for public.official_v3_guard_alarm_status_v1 on BG1 V16',
      'pg_get_functiondef bytes for official_v3_guard_private.alarm_status_v1 on BG1 V16',
      'pg_get_constraintdef bytes for jetnity_source_dispatch_private.observations_v1_check',
      'canonical membership rows with admin, inherit, set and grantor',
      'canonical MA1 row text',
      'server system identifier bound to the dev project',
    ],
  }
}
