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

`passage-contract.mjs` and `passage_rules_v3` normalize first, and they do it the same way: multiline script, style, noscript, nav, header and footer are removed, the listed entities are decoded, an opening `h1`–`h6` becomes the heading mark `¶`, then tags, unicode spaces and `§` numbering are collapsed. A heading search uses that mark, so a later mention of the same word is not a second section. Before any mark is kept, the input stops at 8'388'608 UTF-8 bytes and a label stops at 96 raw tokens. The 30 real-candidate limit is unchanged. A `§` start is a real norm section only when it is not an Absatz citation, not a cross-reference, and not a contents entry. Sixty-five cross-references do not displace five real sections. Thirty-one real sections still stop. Two real starts of the same section do not hold. Annex VII and Article 32 use the same class, with an absolute cursor (`base + relative − 1`), the same finite bound, and a stop when two material sections match. K5-02, K5-03 and K6-01 still need the sanitized opening element, its anchor attribute and the next source boundary. Until that skeleton exists they stay section-absent. That is `section-structure-v1` with status HOLD. It is not an invented heading and not a keyword search.

A structural hold is one affirmative sentence inside that section. A negation anywhere in the sentence is not a hold, including after the required words. That same check applies to the ordinary sentence path, to Article 32, and to Annex VII points 6.1, 6.2 and 6.3. `Eine Anmeldung binnen drei Tagen ist nicht erforderlich` fails, `Die Ortstaxe richtet sich nicht nach lokalem Recht` still fails, and `the relevant provisions do not apply` fails Article 32. The result of a hold is still `passage_identity_not_verified`, `legal=NOT_RUN` in JavaScript and SQL, no rule text and no approval pin. The word boundary is `boundary-v1`: ASCII letters and digits, underscore, and ÄÖÜäöü. `not_applicable` is one word. `Article 32ä` is not Article 32. `6.10` is not `6.1`. Spans stay in rule order and must be strictly monotonic; an overlap is `overlapping_order`. Each material rule carries one or more ordered spans. The coordinate unit is `utf8-byte`, the base is 0, and the end is exclusive. The bytes recovered from those offsets are the passage, and their SHA-256 is the span digest. A second copy of the same passage, or a passage that cannot be found, is `ambiguous_span` or `multiple` and stays FAIL on the ordinary rule id. Annex VII 6.1, 6.2 and 6.3 are three spans, not one joined section. The diagnostic digest is `diagnostic_not_approval_pin` and is not a legal proof. Original URL, edition, retrieval time and body SHA stay `NOT_RUN` until a later check of the private bytes. Two Annex or Article matches produce one `k6_02_section_ambiguous` result. The store reports every failing sub-rule. `Article 320` is not Article 32. 29 and 30 paragraph candidates are evaluated; the 31st is `passage_search_limit` on both sides. K4 has no passage contract.

Work retest, read-only, no database and no printed body:

```sh
node scripts/db/official-truth-at-whole-originals-v3/verify-passage-windows.mjs
```

Without `OFFICIAL_TRUTH_K4_K6_ARCHIVE` the result is `NOT_RUN private_archive_not_mounted`. This order did not run it against the private archive. Each later line names the evidence, the section, the rule, HOLD or FAIL, `legal=NOT_RUN`, the diagnostic role, the digest and the byte count. It does not print the passage. `legal_pass=0` and `real_original_extraction=NOT_RUN` stay. The disposable test uses synthetic HTML of the pinned lengths. It is not a reading of the private originals.

## Order, still not executed

1. `preflight.sql` — read only, 5 seconds. It raises `PREFLIGHT_STOP` unless PG17, the `postgres` role, the BG1 function digest, the full v2 constraint, trigger and trigger-function digests, forced RLS, owner `postgres`, the absence of the new v3 tables and functions, no execute grant of `read_at_v1` to `ot_throughput_visitor` when that role exists, and the dispatcher constraint digest on `observations_v1` are all present. Those digests are synthetic PG17 pins of this disposable catalog. A live Development catalog pin is `STOP`/`NOT_RUN`. The same constraint name on another table does not pass. A positive `PREFLIGHT_PASS` in the disposable test is not a hosted preflight.
2. `install.sql` — CREATE only, then `ROLLBACK`.
3. `install-commit.sql` — the same objects, ending in `COMMIT`. Separate go.
4. `intake-client.mjs` — hash only. It prints `NOT_RUN` or `HASH_READY_NOT_EXECUTED`, including with `--commit`, and does not open a database. `hostedTargetAllowed` stays false. `DEV_SERVER_IDENTITY` is `STOP`: an environment label, a caller-chosen directory, or a local socket is not a Development server. `bindIsolatedTestSocket` exists only while Node is running a test, and only for a real socket under the temporary directory. It is not an intake authorization. The socket client checks CommandComplete and ReadyForQuery for the statement (`BEGIN` stays in a transaction, `COMMIT` and `ROLLBACK` return to idle). A wrong or missing acknowledgement is `TX_STATUS_UNKNOWN` and is not retried. The disposable proof answers `BEGIN`, `SET`, `SET`, `SELECT`, `SET`, `SELECT` correctly, then drops the connection on the one `COMMIT`. A separate probe answers `BEGIN` with `SELECT` and never reaches `COMMIT`. The server-side outcome of that dropped `COMMIT` stays unknown. A closed session refuses the next query. Server errors are reduced to a short code. Whether the server itself logs parameter bytes is `OFFEN`, because that was not checked on a hosted database. The client does not import `pg`.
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
| `preflight.sql` | 12424 | `462f5eab4cf671d6310d771d644957cfe9f8899f20f7bc1a5c8bfdecda5c703d` |
| `install.sql` | 87437 | `bb56d22741df72ad8cbb16afafc40b28f2b4bb56fc3f1ee5539c98cb77202761` |
| `install-commit.sql` | 87474 | `e5b24d693c7fc8025c5684c8d4d8b0c1331f5dc65c9de4c08dec13391992c225` |
| `predecessor-inventory.sql` | 13479 | `5076f4be26f74b7e80a20cbe50f4c0d25d00f1abf0ca18a012545188f04dec91` |
| `dev-preflight-read.sql` | 1000 | `3f34132960d72e6bfe6a94d83bcf2dd785efa4168a173326f8f7e7345cf40b2e` |
| `dev-install-successor.sql` | 4174 | `b0ea8fb8b70604417651704c6236b3ea6b8a421b5a44214cc645be4c0736e281` |
| `dev-install-successor-commit.sql` | 4193 | `b8b0881bdcac981184aa46b9a504ff19ca5f59afb9fe7383b712d660b24fe861` |
| `dev-pin-derivation.mjs` | 1083 | `b27b78058e6e3dd92626e810cef5559c0e8cf7d3e74dff9790fd0c90edd1a437` |
| `postcheck.sql` | 716 | `690eb98643427dd82d16b23e9d546d760ff94221c002753ac57b280449ef975c` |
| `import-rollback.sql` | 546 | `80a2e17b8234226373f8216643341f6b711b793a7ee6d79ec46947dc1daad5e7` |
| `revoke-batch.sql` | 350 | `117a974a303608fc537d2ddb7074ca57d3d1717ab927cfe3fbc8d27e0f6ad9fa` |
| `synthetic-pin-substitution.sql` | 2415 | `3cc1df223d1272bdd1de8d09e631d1b915efe38f980de295d0fbc8249106e6d8` |
| `passage-contract.mjs` | 22981 | `95117a7242e336a533e2fd9aa079229267ab463d7bba360c46994e9d3b08ba84` |
| `intake-client.mjs` | 6578 | `2fefa1a05678f221491a25c30f7f2a3521b2792000e337ece6cb74908e2064dc` |
| `socket-query.mjs` | 5641 | `5cae80c883143a0a825a88a39dc3c735d07d7b1219d8fc26a2d04f04ef7ef2bd` |
| `verify-passage-windows.mjs` | 2876 | `a241eadf58ab04eec43808ef04d3986cd9451ff825f4fb2931108f3a6f2e407e` |

## Capacity and cost

The disposable test stored a synthetic 5'801'920 byte filler that TOAST compressed below the logical 7'756'026 byte sum. That measurement is not the hosted peak, because the real SGK HTML will not compress like a repeated filler. Hosted billing, backup, WAL peak, TOAST and index growth are `OFFEN`. That open point is a STOP before any install go. No new service is booked. No cost guarantee. The planning sum 7'756'026 + 340'857 = 8'096'883 counts the retained dispatcher copy of K4-03 and is not a hosted measurement.

## Product-Owner confirmation still required, separately

- Commit the empty v3 tables in Development with `install-commit.sql`.
- Import the ten private bodies through `intake-client.mjs` after the hash check.
- Confirm hosted capacity, including WAL and backup, for 7'756'026 logical bytes plus the existing K4-03 dispatcher copy.
- A revocation, if needed, uses `revoke_sealed_evidence_v3` for one sealed batch and one evidence id.
- Do not treat any of that as a visitor publication or as a 6/6 profile. K4 stays open. Real K5/K6 passages stay `NOT_RUN` until the Work retest above.
