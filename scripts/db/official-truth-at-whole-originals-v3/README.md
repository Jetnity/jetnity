# AT whole originals v3 — unexecuted candidate

This package is not a migration and it is not installed. Development execution waits for a separate Product-Owner confirmation for each step. Nothing here changes `whole_originals_v2`, the dispatcher, existing RLS, roles, Auth or BG1.

## Exact byte total

The ten official originals sum to **7'756'026** bytes:

34105 + 47183 + 340857 + 73207 + 335916 + 282028 + 366035 + 196844 + 277931 + 5801920 = 7756026.

K6-02 is the only body allowed at 5'801'920 bytes. There is no global size increase. K4-05 and the five RIS control pages are not stored here. K4-03 is the same body already held by the dispatcher; provenance is `dispatcher_observation_identical_body_plus_work_fetch`, and the dispatcher row is not deleted or rewritten. Work manifest SHA-256 `4564a9b4b8b40f4970b4bd410894831f80170102f9ad7ea31e08d82e12d965cc`.

## What the database enforces

`intake_batch_v3` takes all ten bodies in one call. A deferred constraint seals the batch only when all ten pin rows match, the recomputed SHA-256 matches, and the byte sum is 7'756'026. A partial insert rolls back at commit. A second batch or a repeated evidence id stops. The seal time is written by the trigger, not by the caller. Update and delete of bodies, pins, seals and revocations are refused.

`k5_k6_from_store_v3` is the only K5/K6 fact path. It reads the sealed batch and recomputes the digest. A structurally complete section still leaves the slot `unavailable` with `passage_identity_not_verified`, because no passage digest has been verified on the private originals. `available_research` is not reached from a synthetic body. Revocation closes the slot that depends on that evidence, including a historical `as_of`, and does not close the other slot. K4 stays unavailable. `fullProfile` stays 0.

## Passage rules

`passage-contract.mjs` and `passage_rules_v3` normalize first, and they do it the same way: multiline script, style, noscript, nav, header and footer are removed, the listed entities are decoded, an opening `h1`–`h6` becomes the heading mark `¶`, then tags, unicode spaces and `§` numbering are collapsed. A heading search uses that mark, so a later mention of the same word is not a second section. Annex VII and Article 32 are located by their own headings, with an absolute cursor (`base + relative − 1`), a finite bound, and a stop when two material sections match.

A structural hold is one complete sentence inside that section. It is not a legal pass. The result is `HOLD` plus the gap `passage_identity_not_verified`, `legal=NOT_RUN`, and no passage text. The opposite fails: a lone Ortstaxe sentence, a negated or passport-validity consent, Annex numbers without the rule words, and Article 32 when control is `not reintroduced` or the provisions `do not apply`. K4 has no passage contract.

Work retest, read-only, no database and no printed body:

```sh
node scripts/db/official-truth-at-whole-originals-v3/verify-passage-windows.mjs
```

Without `OFFICIAL_TRUTH_K4_K6_ARCHIVE` the result is `NOT_RUN private_archive_not_mounted`. This order did not run it against the private archive. A later line can be `HOLD` or `FAIL`; neither is a legal pass. `legal_pass=0` and `real_original_extraction=NOT_RUN` stay. The disposable test uses synthetic HTML of the pinned lengths. It is not a reading of the private originals.

## Order, still not executed

1. `preflight.sql` — read only, 5 seconds. It raises `PREFLIGHT_STOP` unless PG17, the `postgres` role, a delegating BG1 function that returns `current`, the v2 constraint on `whole_originals_v2` with its definition pin, forced RLS, owner `postgres`, the immutability trigger enabled on that table, the absence of the new v3 tables and functions, no execute grant of `read_at_v1` to `ot_throughput_visitor` when that role exists, and the dispatcher check `observations_v1_check` on `observations_v1` containing `1048576` are all present. The same constraint name on another table does not pass. A live catalog run is `NOT_RUN`. The disposable test records one positive `PREFLIGHT_PASS` only after that catalog is pinned, and that pass is not a hosted preflight.
2. `install.sql` — CREATE only, then `ROLLBACK`.
3. `install-commit.sql` — the same objects, ending in `COMMIT`. Separate go.
4. `intake-client.mjs` — hash only. It prints `NOT_RUN` or `HASH_READY_NOT_EXECUTED`, including with `--commit`, and does not open a database. `runBoundIntake` binds the ten bodies through `socket-query.mjs` on a disposable local socket that the test process registered. An environment label and a directory listing are not a server identity. `hostedTargetAllowed` stays false: hosted intake is `STOP` (`dev_server_identity_not_verifiable`) until a trusted Development binding exists outside the caller. The socket client accepts only trust authentication, bounds the frame length and the idle time, drains to ReadyForQuery, and refuses an unknown transaction status instead of retrying a commit. Server errors are reduced to a short code. It does not import `pg`.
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
| `preflight.sql` | 4507 | `53fd1127f8a0caf12a214c830db45622c6d3d678da9e5c050fc9da68802b14c5` |
| `install.sql` | 51331 | `dfaae63929ef5dc91ac8d1b7d1ef0b618ed09e52249e0c09814e4e175996a2bc` |
| `install-commit.sql` | 51368 | `8311e7f2b9d1475684a09d255f48af5fd36fa511bfbe38f51f8fc5c347076a21` |
| `postcheck.sql` | 716 | `690eb98643427dd82d16b23e9d546d760ff94221c002753ac57b280449ef975c` |
| `import-rollback.sql` | 546 | `80a2e17b8234226373f8216643341f6b711b793a7ee6d79ec46947dc1daad5e7` |
| `revoke-batch.sql` | 350 | `117a974a303608fc537d2ddb7074ca57d3d1717ab927cfe3fbc8d27e0f6ad9fa` |
| `synthetic-pin-substitution.sql` | 2415 | `3cc1df223d1272bdd1de8d09e631d1b915efe38f980de295d0fbc8249106e6d8` |
| `passage-contract.mjs` | 10659 | `81abce4f3cdcd74f58e81c0781491aa6c25163a6cd469c48fe0d408cbbca275f` |
| `intake-client.mjs` | 5287 | `0de6812b338d1ee84133e5828d3aceb9fed96ba65f21838f878f5b080c891899` |
| `socket-query.mjs` | 4396 | `d0e9b9150bf17e4591d5e0988f689501fcd5763384264b8b94349de9ef7d22e6` |
| `verify-passage-windows.mjs` | 2796 | `4a83e6e4241f2fe6023d04c4bc9408e19d81696ac2adaa011f5c5e836e916770` |

## Capacity and cost

The disposable test stored a synthetic 5'801'920 byte filler that TOAST compressed below the logical 7'756'026 byte sum. That measurement is not the hosted peak, because the real SGK HTML will not compress like a repeated filler. Hosted billing, backup, WAL peak, TOAST and index growth are `OFFEN`. That open point is a STOP before any install go. No new service is booked. No cost guarantee. The planning sum 7'756'026 + 340'857 = 8'096'883 counts the retained dispatcher copy of K4-03 and is not a hosted measurement.

## Product-Owner confirmation still required, separately

- Commit the empty v3 tables in Development with `install-commit.sql`.
- Import the ten private bodies through `intake-client.mjs` after the hash check.
- Confirm hosted capacity, including WAL and backup, for 7'756'026 logical bytes plus the existing K4-03 dispatcher copy.
- A revocation, if needed, uses `revoke_sealed_evidence_v3` for one sealed batch and one evidence id.
- Do not treat any of that as a visitor publication or as a 6/6 profile. K4 stays open. Real K5/K6 passages stay `NOT_RUN` until the Work retest above.
