-- UNAPPLIED read-only preflight. One SELECT. No DO block, no CREATE, no temporary function.
-- Independent catalog pins are NOT_RUN. A Technical Lead may run this SELECT.
-- Cursor does not execute it against a hosted database. Observed readback hashes are not pins.
-- BG1 V16 does not catalogue the new private v3 objects. A later versioned BG1 successor
-- is required before any hosted install. This statement does not retarget BG1.
SELECT
  'NOT_RUN'::text AS result,
  'PIN_DERIVATION_NOT_RUN'::text AS stop,
  'missing pg_get_functiondef of BG1 V16 public and private alarm, pg_get_constraintdef of observations_v1_check, canonical membership text, canonical MA1 row text, and a server identity bound to the dev project'::text AS missing_evidence,
  false AS hosted_target_allowed,
  'STOP'::text AS dev_server_identity,
  'synthetic_pins_remain_separate'::text AS synthetic_contract,
  false AS adopted_observed_hashes,
  'BG1_V16_DOES_NOT_COVER_NEW_PRIVATE_CATALOG'::text AS bg1_successor;
