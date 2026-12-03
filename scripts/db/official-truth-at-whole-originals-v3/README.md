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

`passage-contract.mjs` and `passage_rules_v3` use `section-structure-v2`. A kept span is a UTF-8 byte range in the original HTML (`raw-html-v1`), base 0, end exclusive, and its SHA-256 is the SHA-256 of those raw bytes. `official-html-v1` remains the normal form used to find an Article 32 sentence. Before the scan, the input stops at 8'388'608 UTF-8 bytes. The scan also stops at 500'000 tags, 96 raw `§` tokens and 30 real `h2.onlyScreenreader` starts. Thirty-one real starts and 97 raw tokens are `passage_search_limit`. Sixty-five cross-references in a table cell do not displace five real sections. A plain `<p>§` is not a real start.

K5-01 binds one `h2.onlyScreenreader` followed by an `h5` for `§ 2`, `§ 3`, `§ 4`, `§ 5` or `§ 10`, and only the Absatz or list that belongs to that section. `Vgl. § 3` and `Hinweis zu § 3` do not hold. The next `§` does not end the section. Each rule is a fixed AND of the required partial statements. A missing or contradictory part fails that rule. `Meldepflicht gilt nicht` can be the statutory exception. Negating the exception itself fails. There is no general allowlist of `nicht`, `kein` or `not`.

K5-02 holds only the three windows `h2#Fristen` to `h2#ZuständigeStelle`, `h2#Verfahrensablauf` to `h2#ErforderlicheUnterlagen`, and `h2#Kosten` to `h2#ZusätzlicheInformationen`. A contents `h3`, a jump link, a title or a script is not a boundary. K5-03 holds only inside the one `div#content` whose `h1` contains both `Fremdenverkehrsabgabe` and `Meldepflicht`. A national Ortstaxe sentence is a separate fail. K6-01 holds only between `h2#header-einreise-sktv4d` and `h2#header-aufenthalt-xquymn` when the minor paragraph is a recommendation, with an informal consent and copies, and the previous paragraph is the travel document. A negated recommendation fails. K6-02 holds the whole `p.norm` elements 6.1, 6.2 and 6.3 inside the one `div#anx_VII` titled `ANNEX VII`. A cross-reference inside 6.1 does not cut that element. Annex VIII points do not count. Point 6.3 may contain `not` as the protection duty. `does not apply`, `shall not`, `is not required`, `not be checked` and `not checked` still fail. Article 32 stays a separate rule. `Article 32ä` and `Article 320` are not Article 32. Two accepted Article 32 sections return `k6_02_section_ambiguous`.

Each rule holds only when its one ordered statement is present in the visible text of its bound section. The statement names the subject, the duty or recommendation, the deadline with its direction and number, the conditions and limits, the scope and, where relevant, the exception. A different number, direction, binding degree, place or condition does not hold. Comments, scripts and script strings are not visible text. A keyword alone does not hold. An explicitly denied group condition does not hold, while the statutory exception `Meldepflicht gilt nicht` still does. The registration deadline needs `Anmeldung`, three days, and `nach der Unterkunftnahme`. A deadline before accommodation does not hold, and a voluntary signature does not hold. A negated electronic register does not hold. An Austria-wide generalisation of the Vienna Ortstaxe, in the formulations `österreichweit`, `bundesweit`, `Bundesländer`, `ganz Österreich`, `für ganz Österreich`, `in Österreich gilt` and `einheitlich in Österreich`, is a separate fail. A recommendation without `Einverständniserklärung` does not hold. A second minor paragraph that contradicts the first is `k6_01_minor_section_conflict`. Annex points 6.1, 6.2 and 6.3 must each be complete. Tags and text inside an HTML comment are ignored, including an apparent annex. JavaScript and SQL return the same diagnostic object, the same offsets and the same span bytes. A structural hold is still `passage_identity_not_verified`. `legal=NOT_RUN` and `approvalPin=null`. That hold is not a legal approval and not a retest of the private originals. K4 has no passage contract. Work raw windows are not pins.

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
| `preflight.sql` | 12791 | `510f748f8a3982e0f3760de1b8914638f699fa24b63c04b13d9766b94e4e70fb` |
| `install.sql` | 129902 | `05e4c20dd0d698f1ad6de717abda4e0bb7f160ab0968fe889195bbcde7740caf` |
| `install-commit.sql` | 129939 | `f20770cc35ffbca3a6633318a0eb3bdfd47d870b5c0e73c226cf6b91aa773ea3` |
| `predecessor-inventory.sql` | 13549 | `42e09829abd57984b19b9bc340944df9e6156438227191862c9a2f0deb0495f7` |
| `dev-preflight-read.sql` | 1000 | `3f34132960d72e6bfe6a94d83bcf2dd785efa4168a173326f8f7e7345cf40b2e` |
| `dev-install-successor.sql` | 1855 | `57d295e8298e5d021e9ab6afb0232973287f5b3fafce2a92c3ea58f242a0d535` |
| `dev-install-successor-commit.sql` | 1874 | `b2567292293eeef0b016f8e749f9ab716dfe211cfbe0f494c81daf6bae6d8f53` |
| `dev-pin-derivation.mjs` | 1083 | `b27b78058e6e3dd92626e810cef5559c0e8cf7d3e74dff9790fd0c90edd1a437` |
| `postcheck.sql` | 716 | `690eb98643427dd82d16b23e9d546d760ff94221c002753ac57b280449ef975c` |
| `import-rollback.sql` | 546 | `80a2e17b8234226373f8216643341f6b711b793a7ee6d79ec46947dc1daad5e7` |
| `revoke-batch.sql` | 350 | `117a974a303608fc537d2ddb7074ca57d3d1717ab927cfe3fbc8d27e0f6ad9fa` |
| `synthetic-pin-substitution.sql` | 2415 | `3cc1df223d1272bdd1de8d09e631d1b915efe38f980de295d0fbc8249106e6d8` |
| `passage-contract.mjs` | 41346 | `a6f1ef834d4ceb3adfd850c7f679411667451ae6ce5ccd7e9348ae6a7b364ca5` |
| `intake-client.mjs` | 6578 | `2fefa1a05678f221491a25c30f7f2a3521b2792000e337ece6cb74908e2064dc` |
| `socket-query.mjs` | 5641 | `5cae80c883143a0a825a88a39dc3c735d07d7b1219d8fc26a2d04f04ef7ef2bd` |
| `verify-passage-windows.mjs` | 2876 | `a241eadf58ab04eec43808ef04d3986cd9451ff825f4fb2931108f3a6f2e407e` |

## Capacity and cost

The disposable test still compares two temporary bodies of 262'144 bytes. The ten pinned lengths, summing to 7'756'026 bytes, are then inserted into logged copies of `whole_originals_v3`, including its generated columns and indexes. The copies live in schema `capacity_probe` and are dropped in the same session. They are not `whole_originals_v3` and they are not a hosted write. The incompressible copy produces a larger TOAST relation than the repeated copy. Heap, TOAST, index size, total relation size and the WAL LSN difference are read separately. The WAL difference is larger than the logical sum. A safe storage reserve is not proven. That measurement is not a capacity, recovery or cost approval. The internal 256 MiB bound is unchanged. A previously noted reserve of 62'862'189 bytes is not a capacity pass. The dispatcher limit stays 1'048'576. Hosted billing, backup and growth remain `OFFEN` and are a STOP before any install go. No new service is booked. The planning sum 7'756'026 + 340'857 = 8'096'883 counts the retained dispatcher copy of K4-03 and is not a hosted measurement.

## Product-Owner confirmation still required, separately

- Commit the empty v3 tables in Development with `install-commit.sql`.
- Import the ten private bodies through `intake-client.mjs` after the hash check.
- Confirm hosted capacity, including WAL and backup, for 7'756'026 logical bytes plus the existing K4-03 dispatcher copy.
- A revocation, if needed, uses `revoke_sealed_evidence_v3` for one sealed batch and one evidence id.
- Do not treat any of that as a visitor publication or as a 6/6 profile. K4 stays open. Real K5/K6 passages stay `NOT_RUN` until the Work retest above.
