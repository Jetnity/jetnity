-- UNEXECUTED post-commit revocation template. A separate go must name an existing sealed batch.
-- Replay inserts the same evidence again and stops on the unique key. Bodies are not updated or deleted.
BEGIN;
SET LOCAL statement_timeout = '5s';
-- SELECT official_v3_at_private.revoke_sealed_evidence_v3(:batch_id, :evidence_id, :reason);
ROLLBACK;
