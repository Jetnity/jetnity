-- UNEXECUTED import probe. The intake client supplies the ten bodies in the same transaction.
-- This file contains no original bytes. Running it alone rolls back an empty transaction.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';
-- SELECT official_v3_at_private.intake_batch_v3(batch_id, ten bytea arguments from the client);
ROLLBACK;
