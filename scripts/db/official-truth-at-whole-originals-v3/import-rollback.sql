-- UNEXECUTED rollback probe. The intake client binds the ten bodies as bytea
-- parameters and runs this transaction. This file contains no original bytes.
-- SET CONSTRAINTS ALL IMMEDIATE fires the deferred seal before ROLLBACK.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';
SELECT official_v3_at_private.intake_batch_v3(
  'probe-batch-awaiting-go', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT official_v3_at_private.assert_sealed_batch_v3('probe-batch-awaiting-go');
ROLLBACK;
