# AT whole originals v3 — unexecuted candidate

This package is not a migration and it is not installed. Development execution waits for a separate Product-Owner confirmation for each step. Nothing here changes `whole_originals_v2`, the dispatcher, existing RLS, roles, Auth or BG1.

## Exact byte total

The ten official originals sum to **7'756'026** bytes:

34105 + 47183 + 340857 + 73207 + 335916 + 282028 + 366035 + 196844 + 277931 + 5801920 = 7756026.

K6-02 is the only body allowed at 5'801'920 bytes. There is no global size increase. K4-05 and the five RIS control pages are not stored here. K4-03 is the same body already held by the dispatcher; provenance is `dispatcher_observation_identical_body_plus_work_fetch`, and the dispatcher row is not deleted or rewritten. Work manifest SHA-256 `4564a9b4b8b40f4970b4bd410894831f80170102f9ad7ea31e08d82e12d965cc`.

## What the database enforces

`intake_batch_v3` takes all ten bodies in one call. A deferred constraint seals the batch only when all ten pin rows match, the recomputed SHA-256 matches, and the byte sum is 7'756'026. A partial insert rolls back at commit. A second batch or a repeated evidence id stops. The seal time is written by the trigger, not by the caller. Update and delete of bodies, pins, seals and revocations are refused.

`k5_k6_from_store_v3` is the only K5/K6 fact path. It reads the sealed batch, recomputes the digest, and accepts a slot only when the contiguous passage windows below are present. Revocation closes the slot that depends on that evidence, including a historical `as_of`, and does not close the other slot. K4 stays unavailable.

## Passage windows Work retests on the private bytes

Do not print the bodies. With the archive mounted only in the local process:

```sh
node scripts/db/official-truth-at-whole-originals-v3/verify-passage-windows.mjs
```

Without `OFFICIAL_TRUTH_K4_K6_ARCHIVE` the script prints `NOT_RUN private_archive_not_mounted`. A missing needle is fail-closed. The same windows are in `passage_window_v3`:

| Evidence | Window must contain, in one stretch |
| --- | --- |
| K5-01 | `§ 2`/`§2` and `drei Tage` (900) |
| K5-01 | `§ 3`/`§3` and `drei Tagen` (900) |
| K5-01 | `§ 5`/`§5`, `24 Stunden`, `zwei Monate`, `Gästeverzeichnis`, `Familienverbund`, `Reisegruppe` (2500) |
| K5-01 | `§ 10`/`§10`, `Gästeverzeichnis`, `sieben Jahre` (1200) |
| K5-02 | `gebührenfrei`, `Meldezettel`, `Unterschrift` (1500) |
| K5-03 | `Gästeverzeichnis`, `Ortstaxe`, `Fremdenverkehrsabgabe` (1500) |
| K6-01 | `Reisedokument`, `empfohlen` (1800) |
| K6-02 | `Anhang VII` or `Annex VII`, plus `6.1`, `6.2`, `6.3` (4000) |
| K6-02 | `Artikel 32` or `Article 32`, plus `Binnengrenz` (1500) |

K6-02 also requires the exact URL `https://eur-lex.europa.eu/eli/reg/2016/399`. Local tax rates, a current internal-border control status, and any notary or two-parent duty stay open. Real passage presence on the Work bytes is `NOT_RUN` until that command is run. The disposable PostgreSQL test uses clearly synthetic bodies of the same lengths and is not a legal pass.

## Order, still not executed

1. `preflight.sql` — read only. Reports PG17, the current user, v2 present, v3 absent, the dispatcher, the guard, database size, and `hosted_billing_backup_wal_capacity = OFFEN`.
2. `install.sql` — CREATE only, then `ROLLBACK`.
3. `install-commit.sql` — the same objects, ending in `COMMIT`. Separate go.
4. `intake-client.mjs` — reads the private archive, checks the ten pins, and does not connect unless `OFFICIAL_TRUTH_V3_SOCKET` is set. `--commit` also requires `OFFICIAL_TRUTH_V3_IMPORT_COMMIT=po-go`. Without the archive it prints `NOT_RUN`.
5. `import-rollback.sql` — empty rollback probe, no bodies in the file.
6. `postcheck.sql` — read-only counts after install.
7. `readback.sql` — before install, no v3 relation. `readback-after-install.sql` calls `read_at_v1`, the same adapter path.
8. `revoke-batch.sql` — template, ends in `ROLLBACK`. A revocation names one sealed batch and one evidence id.

`synthetic-pin-substitution.sql` is only for the disposable test. It refuses without `official_truth.v3_synthetic_test=disposable-pg17-not-a-work-original`. It does not belong in a hosted session.

## File pins

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `preflight.sql` | 1019 | `798e0c640fbcff6d9297fe963e1e1d7d65ba3da5d7fb75d0f8888496630b67bd` |
| `install.sql` | 30949 | `204aba1107e051ea713a3753153aa97958b9aa8b4deb98555fb91ae3fcabc71b` |
| `install-commit.sql` | 30986 | `8dddfcb8b0b7c563870a6f40ba4982fc9410db5b7ec8e59db6951b792bd914d7` |
| `postcheck.sql` | 716 | `690eb98643427dd82d16b23e9d546d760ff94221c002753ac57b280449ef975c` |
| `import-rollback.sql` | 368 | `6d5959e5f08632cb65f508c9f0492e859de7b9d1fe7ce21ee4ab8faa85a83fa8` |
| `revoke-batch.sql` | 350 | `117a974a303608fc537d2ddb7074ca57d3d1717ab927cfe3fbc8d27e0f6ad9fa` |
| `synthetic-pin-substitution.sql` | 2415 | `3cc1df223d1272bdd1de8d09e631d1b915efe38f980de295d0fbc8249106e6d8` |
| `intake-client.mjs` | 3617 | `0555a0d2dd8b0f7242e8f86ea4c0708991f6b0f1361802acad939f4e372c87e6` |
| `verify-passage-windows.mjs` | 3643 | `6dd984710868247b63307080a18105301bfd6655b0505746f88329306cad7571` |

## Capacity and cost

The disposable test stored a synthetic 5'801'920 byte filler that TOAST compressed below the logical 7'756'026 byte sum. That measurement is not the hosted peak, because the real SGK HTML will not compress like a repeated filler. Hosted billing, backup and WAL peak are `OFFEN`. No new service is booked. No cost guarantee.

## Product-Owner confirmation still required, separately

- Commit the empty v3 tables in Development with `install-commit.sql`.
- Import the ten private bodies through `intake-client.mjs` after the hash check.
- Confirm hosted capacity, including WAL and backup, for 7'756'026 logical bytes plus the existing K4-03 dispatcher copy.
- A revocation, if needed, uses `revoke_sealed_evidence_v3` for one sealed batch and one evidence id.
- Do not treat any of that as a visitor publication or as a 6/6 profile. K4 stays open. Real K5/K6 passages stay `NOT_RUN` until the Work retest above.
