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

`passage-contract.mjs`, `binding-check.mjs` and `passage_rules_v3` share `passage-binding-v1`. There are two modes. Candidate mode checks a presented package against the raw original bytes and returns `technical_candidate_not_authorized` when the bytes match. That is not an authorization. Authorized mode uses only the embedded contract. The only embedded contract is the synthetic one. Real passage pins stay at zero, so K5 and K6 stay `passage_binding_open`. Caller hashes and metadata are not trusted expected values. JavaScript and PostgreSQL check the same fields. A kept span is a UTF-8 byte range (`raw-html-v1`), base 0, end exclusive. The input stops at 8'388'608 UTF-8 bytes. No CRLF conversion and no re-encoding is applied before a hash. K4 has no passage contract.

The five whole-file pins for K5-01, K5-02, K5-03, K6-01 and K6-02 sum to 6'924'758 bytes. A work proof needs `proofMode=work` and the embedded candidate manifest. Counts alone are not that manifest. `WORK_CANDIDATE_PACKAGE_SHA256` is `f7bbbb519140a02b070f0474efbd2e01a541c4ee241a510bf470f77e1a7fa5ad`. That pin is the canonical identity of the candidate object. The shared comparison is `compareCandidatePin`. A different work package, including the repository's synthetic full package, is `candidate_identity_mismatch` against this pin. The positive synthetic work-shaped path lives only in a temporary test copy: that copy replaces the expected pin with the synthetic package hash `c217f1b577d8055e1defd1ecc92173f7e63bc95d0056072fb2682f394e432319` and does not change these files. That run is `synthetic`, `workOriginalProof` is false, and the gap is `technical_candidate_not_authorized`. A caller-supplied hash is not the expected pin. The match is not a legal approval. `verify-binding-precheck.mjs` hashes the three named checker files against the TL pin before it starts `verify-binding-candidate.mjs`. That runner imports `binding-check.mjs` only after the same check. The checked head is the checkout that contains those files. The local proof hashes the three executed checker files beside the script. An empty, incomplete or extra pin list does not match. `OFFICIAL_TRUTH_CHECKER_DIR` does not select another directory. Head and pin-file integrity come from the local TL manifest `OFFICIAL_TRUTH_TL_MANIFEST` and are checked before the checker runs. That manifest is not stored in the commit. A synthetic run is marked `synthetic` and sets `workOriginalProof` to false. Exit 0 is the complete technical measurement: the synthetic full path, or a non-synthetic run whose five originals, 6'924'758 bytes, 45 parts, 16 rules, 109 assignments, integrity, checker files and manifest all hold. The measured canonical hash is reported separately from `expectedCandidatePin`, which is the fixed work pin. A match is `technical_candidate_not_authorized` with `legal=NOT_RUN` and `approvalPin=null`. It is not a legal approval. Exit 2 is a deviation. Exit 3 is `NOT_RUN`. Python checks the full original byte count and SHA-256, not only the passage slices. A byte changed outside every passage is `original_changed` in JavaScript, SQL and Python. SQL checks JSON types before casting, so a numeric string is not a number. Duplicate JSON keys are compared after decoding, including a Unicode escape of the same key. The canonical partial rules are `k5_03_ortstaxe_sentence` with scope `wien-local` and `k6_01_minor_consent_passage` with scope `header-einreise-sktv4d` and modality `recommendation`. Both stay `PARTIAL_HOLD`. A short or long alias cannot pass. Omitting `inventory` is not a mode. Annex VII parts P40, P41 and P42 are `[4335092, 4335398)`, `[4335497, 4336119)` and `[4336218, 4336564)`. The same ranges shifted by 1'656 bytes are refused as `crlf_normalization_refused`. `archiveRetrievedAt` keeps its fractional seconds. `sqlRetrievedAt` is the second-precision catalog pin. The checker requires the documented truncation and does not collapse the two fields. Authorized pin count remains 0.

The contract can later carry the evidence id and rule id, the official source, original URL, legal state and retrieval date, the SHA-256 and byte count of the whole original, one document section, the ordered raw ranges, the SHA-256 and byte count of each passage, the scope, duty or recommendation, deadlines, conditions and exceptions, the required partial evidence, the review status and the Technical Lead decision reference. Until those pins exist, the domain boundaries stay open: K5-01 keeps every deadline, direction, condition and exception; K5-02 keeps deadlines, the registration form, signatures and the fee-free statement as separate evidence; K5-03 keeps the Vienna local tax inside its proven local scope; K6-01 keeps minor consent as a recommendation in the proven context; K6-02 keeps Annex VII and Article 32 as separate bindings. No pin in this file is a reading of a private original.

A changed original, a wrong range, a wrong digest, a missing part, a swapped or duplicated passage, a wrong scope, a forged or stale contract and a changed source all return HOLD and require a new professional review. There is no automatic re-approval. The one synthetic positive, `SYNTHETIC-BINDING-1`, returns `technical_binding_not_legal_approval` with `legal=NOT_RUN`, `approvalPin=null` and `originalIdentity=SYNTHETIC_NOT_AN_ORIGINAL`. Presenting the contract JSON is `contract_presentation_is_not_a_document`. JavaScript and SQL return the same diagnostic object. A technical match is not a legal approval.

Work retest, read-only, no database and no printed body:

```sh
node scripts/db/official-truth-at-whole-originals-v3/verify-passage-windows.mjs
```

Without `OFFICIAL_TRUTH_K4_K6_ARCHIVE` the result is `NOT_RUN private_archive_not_mounted`. This order did not run it against the private archive. An open binding is not a pass: while K5 and K6 stay `passage_binding_open`, a mounted archive exits 2. The lines name the evidence, the section, the rule, HOLD, `legal=NOT_RUN` and an empty span. They do not print the passage. `legal_pass=0` and `real_original_extraction=NOT_RUN` stay. The disposable test uses synthetic HTML. It is not a reading of the private originals.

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
| `install.sql` | 192139 | `f69a8c87db028f36fca2cc0f324140bd8311439747ff9f2ab704c5a0c9a4e021` |
| `install-commit.sql` | 192176 | `93039acc62ba53ca1740229fd05d77c3169daad6dbc5d2d55c230b692d44efd7` |
| `predecessor-inventory.sql` | 13549 | `42e09829abd57984b19b9bc340944df9e6156438227191862c9a2f0deb0495f7` |
| `dev-preflight-read.sql` | 1000 | `3f34132960d72e6bfe6a94d83bcf2dd785efa4168a173326f8f7e7345cf40b2e` |
| `dev-install-successor.sql` | 1855 | `57d295e8298e5d021e9ab6afb0232973287f5b3fafce2a92c3ea58f242a0d535` |
| `dev-install-successor-commit.sql` | 1874 | `b2567292293eeef0b016f8e749f9ab716dfe211cfbe0f494c81daf6bae6d8f53` |
| `dev-pin-derivation.mjs` | 1083 | `b27b78058e6e3dd92626e810cef5559c0e8cf7d3e74dff9790fd0c90edd1a437` |
| `postcheck.sql` | 716 | `690eb98643427dd82d16b23e9d546d760ff94221c002753ac57b280449ef975c` |
| `import-rollback.sql` | 546 | `80a2e17b8234226373f8216643341f6b711b793a7ee6d79ec46947dc1daad5e7` |
| `revoke-batch.sql` | 350 | `117a974a303608fc537d2ddb7074ca57d3d1717ab927cfe3fbc8d27e0f6ad9fa` |
| `synthetic-pin-substitution.sql` | 2415 | `3cc1df223d1272bdd1de8d09e631d1b915efe38f980de295d0fbc8249106e6d8` |
| `passage-contract.mjs` | 50904 | `13cd7516c5d1cbf31c30945b0917355d4d92a573b10a8b0b5c5de47b208ccc86` |
| `binding-check.mjs` | 39132 | `2fe6a5da117c164d8e50076a3eb12d0e45b8f55492d506918436397817ed8563` |
| `verify-binding-candidate.mjs` | 10372 | `b421913668948b4bed0f6a2deb0c970b28cdf2629157f1c5b865eefebc6dea19` |
| `verify-binding-candidate.py` | 21865 | `91c1bf739732e8fef1a692f7e03e97ad358cdea027e7f60f9541be492c1aaa17` |
| `intake-client.mjs` | 6578 | `2fefa1a05678f221491a25c30f7f2a3521b2792000e337ece6cb74908e2064dc` |
| `socket-query.mjs` | 5641 | `5cae80c883143a0a825a88a39dc3c735d07d7b1219d8fc26a2d04f04ef7ef2bd` |
| `verify-passage-windows.mjs` | 3069 | `2a320b293c2cfc39457602abdade570059c87af081a9fd8f5cdfb948238f9d9e` |

## Capacity and cost

The disposable test still compares two temporary bodies of 262'144 bytes. The ten pinned lengths, summing to 7'756'026 bytes, are then inserted into logged copies of `whole_originals_v3`, including its generated columns and indexes. The copies live in schema `capacity_probe` and are dropped in the same session. They are not `whole_originals_v3` and they are not a hosted write. The incompressible copy produces a larger TOAST relation than the repeated copy. Heap, TOAST, index size, total relation size and the WAL LSN difference are read separately. The WAL difference is larger than the logical sum. A safe storage reserve is not proven. That measurement is not a capacity, recovery or cost approval. The internal 256 MiB bound is unchanged. A previously noted reserve of 62'862'189 bytes is not a capacity pass. The dispatcher limit stays 1'048'576. Hosted billing, backup and growth remain `OFFEN` and are a STOP before any install go. No new service is booked. The planning sum 7'756'026 + 340'857 = 8'096'883 counts the retained dispatcher copy of K4-03 and is not a hosted measurement.

## Product-Owner confirmation still required, separately

- Commit the empty v3 tables in Development with `install-commit.sql`.
- Import the ten private bodies through `intake-client.mjs` after the hash check.
- Confirm hosted capacity, including WAL and backup, for 7'756'026 logical bytes plus the existing K4-03 dispatcher copy.
- A revocation, if needed, uses `revoke_sealed_evidence_v3` for one sealed batch and one evidence id.
- Do not treat any of that as a visitor publication or as a 6/6 profile. K4 stays open. Real K5/K6 passages stay `NOT_RUN` until the Work retest above.
