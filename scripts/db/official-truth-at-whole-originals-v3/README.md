# AT whole originals v3 — unexecuted candidate

This package is not a migration and it is not installed. Development execution waits for a separate Product-Owner confirmation for each step. Nothing here changes `whole_originals_v2`, the dispatcher, existing RLS, roles, Auth or BG1.

## Exact byte total

The ten official originals sum to **7'756'026** bytes:

34105 + 47183 + 340857 + 73207 + 335916 + 282028 + 366035 + 196844 + 277931 + 5801920 = 7756026.

K6-02 is the only body allowed at 5'801'920 bytes. There is no global size increase. K4-05 and the five RIS control pages are not stored here. K4-03 is the same body already held by the dispatcher; provenance is `dispatcher_observation_identical_body_plus_work_fetch`, and the dispatcher row is not deleted or rewritten. Work manifest SHA-256 `4564a9b4b8b40f4970b4bd410894831f80170102f9ad7ea31e08d82e12d965cc`.

## What the database enforces

`intake_batch_v3` takes all ten bodies in one call. A deferred constraint seals the batch only when all ten pin rows match, the recomputed SHA-256 matches, and the byte sum is 7'756'026. A partial insert rolls back at commit. A second batch or a repeated evidence id stops. The seal time is written by the trigger, not by the caller. Update and delete of bodies, pins, seals and revocations are refused.

`k5_k6_from_store_v3` is the only K5/K6 fact path. It reads the sealed batch, recomputes the digest, and accepts a slot only when the contiguous passage windows below are present. Revocation closes the slot that depends on that evidence, including a historical `as_of`, and does not close the other slot. K4 stays unavailable.

## Passage rules

`passage-contract.mjs` and `passage_rules_v3` normalize first: drop script, style, nav, header and footer, decode the listed entities, strip tags, then collapse whitespace and `§` numbering. A rule passes only inside its section, as one sentence or one consecutive sentence pair. A passport-validity recommendation does not satisfy K6-01. K6-02 uses the English Annex VII points 6.1–6.3 and Article 32 (`internal borders`, `reintroduced`). The matched sentences are kept whole. K4 has no passage contract and stays unavailable.

Work retest, read-only, no database and no printed body:

```sh
node scripts/db/official-truth-at-whole-originals-v3/verify-passage-windows.mjs
```

Without `OFFICIAL_TRUTH_K4_K6_ARCHIVE` the result is `NOT_RUN private_archive_not_mounted`. Each line is an evidence id, a section id, and PASS, FAIL or NOT_RUN, plus a passage digest when a section passes. `legal_pass=0` and `real_original_extraction=NOT_RUN` stay even if every technical line is PASS. The disposable test uses synthetic HTML of the pinned lengths. It is not a reading of the private originals.

## Order, still not executed

1. `preflight.sql` — read only, 5 seconds. It raises `PREFLIGHT_STOP` unless PG17, the `postgres` role, a delegating BG1 function that returns `current`, the unchanged v2 constraint, forced RLS and immutability trigger, the absence of every v3 object, and the dispatcher capacity pin `1048576` are all present. A boolean row is not a pass.
2. `install.sql` — CREATE only, then `ROLLBACK`.
3. `install-commit.sql` — the same objects, ending in `COMMIT`. Separate go.
4. `intake-client.mjs` — hash only. It prints `NOT_RUN` or `HASH_READY_NOT_EXECUTED` and does not open a database. `runBoundIntake` binds the ten bodies through `socket-query.mjs` on the local socket, without importing `pg` and without a SQL file. It runs `SET CONSTRAINTS ALL IMMEDIATE`, calls `assert_sealed_batch_v3`, then rolls back or commits. It refuses a TCP host, a password, a symlink socket, and a target id other than `jetnity-official-truth-v3-postgres`. Commit also requires `OFFICIAL_TRUTH_V3_IMPORT_COMMIT=po-go`.
5. `import-rollback.sql` — the same transaction text, with `$1`–`$10` and no bodies.
6. `postcheck.sql` — read-only counts after install.
7. `readback.sql` — before install, no v3 relation. `readback-after-install.sql` calls `read_at_v1`, the same adapter path.
8. `revoke-batch.sql` — template, ends in `ROLLBACK`. A revocation names one sealed batch and one evidence id.

`synthetic-pin-substitution.sql` is only for the disposable test. It refuses without `official_truth.v3_synthetic_test=disposable-pg17-not-a-work-original`. It does not belong in a hosted session.

## File pins

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `read-core.sql` | 24648 | `9634a3ad66dfc82ca8a1aed390d1b05a5a7266187e3dc4d0af48aa709499506d` |
| `readback.sql` | 25450 | `fc28651854ef413828883cdd73e1a67dd23219670f93031435bde2a5d940549d` |
| `readback-after-install.sql` | 839 | `07552008990e95cc9d3c2e04f8d1e59282ed57993dd829ba661db6b78f19100f` |
| `candidate.sql` | 26782 | `746d61e81fcf7b9541756e9c336218cdf3e492e73da2faec44cb4dca887be47e` |
| `preflight.sql` | 3063 | `61187049396babf43594c37680682c281ea8003277768ab6affe3181293cb28a` |
| `install.sql` | 44945 | `727820fefee390b67d57a9e4b95f03b7f9b23935f979e46a0583aa418f9859cf` |
| `install-commit.sql` | 44982 | `62500ee7f31673599ab45564732bf5527a62bd3510eb19850abc2c99a3efa8ce` |
| `postcheck.sql` | 716 | `690eb98643427dd82d16b23e9d546d760ff94221c002753ac57b280449ef975c` |
| `import-rollback.sql` | 546 | `80a2e17b8234226373f8216643341f6b711b793a7ee6d79ec46947dc1daad5e7` |
| `revoke-batch.sql` | 350 | `117a974a303608fc537d2ddb7074ca57d3d1717ab927cfe3fbc8d27e0f6ad9fa` |
| `synthetic-pin-substitution.sql` | 2415 | `3cc1df223d1272bdd1de8d09e631d1b915efe38f980de295d0fbc8249106e6d8` |
| `passage-contract.mjs` | 7464 | `adafc8f404e0d1b64004dd43b21cab5be1057346c8d65d83701b22778bc51674` |
| `intake-client.mjs` | 4803 | `e7f54ab80ce2c68f854c952512776c78ca126aa74ce41112d9b7a74a6f54d344` |
| `socket-query.mjs` | 3935 | `0365fff5d9fa23ae01863713963b9876a10253ed25212a54a1a413406a3c7e93` |
| `verify-passage-windows.mjs` | 3077 | `539d62a9f0409b87bee7bddeae505533942d5846dbe09bedc11f5abbee2260c4` |

## Capacity and cost

The disposable test stored a synthetic 5'801'920 byte filler that TOAST compressed below the logical 7'756'026 byte sum. That measurement is not the hosted peak, because the real SGK HTML will not compress like a repeated filler. Hosted billing, backup and WAL peak are `OFFEN`. No new service is booked. No cost guarantee.

## Product-Owner confirmation still required, separately

- Commit the empty v3 tables in Development with `install-commit.sql`.
- Import the ten private bodies through `intake-client.mjs` after the hash check.
- Confirm hosted capacity, including WAL and backup, for 7'756'026 logical bytes plus the existing K4-03 dispatcher copy.
- A revocation, if needed, uses `revoke_sealed_evidence_v3` for one sealed batch and one evidence id.
- Do not treat any of that as a visitor publication or as a 6/6 profile. K4 stays open. Real K5/K6 passages stay `NOT_RUN` until the Work retest above.
