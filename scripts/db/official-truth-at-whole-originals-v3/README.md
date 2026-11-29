# AT whole originals v3 — unexecuted candidate

This package is not a migration and it is not installed. Development execution waits for a separate Product-Owner confirmation. The files end in `ROLLBACK` or are read-only.

## Exact byte total

The ten official originals, using the Work byte counts, sum to **7'756'026** bytes:

34105 + 47183 + 340857 + 73207 + 335916 + 282028 + 366035 + 196844 + 277931 + 5801920 = 7756026.

The figure 7'756'035 is 9 bytes higher. The contract uses 7'756'026. Work manifest SHA-256 `4564a9b4b8b40f4970b4bd410894831f80170102f9ad7ea31e08d82e12d965cc`.

K6-02 is the only body allowed at 5'801'920 bytes. There is no global size increase. K4-05 and the five RIS control pages are not stored here. K4-03 is the same body already held by the dispatcher; provenance is `dispatcher_observation_identical_body_plus_work_fetch`, and the dispatcher row is not deleted or rewritten.

## Order

1. `preflight.sql` — read only.
2. `install.sql` — CREATE only, then `ROLLBACK`. A later go replaces that rollback with a commit after the postcheck.
3. Intake is `intake_one_v3(batch, evidence, body)`. The caller supplies bytes, never a URL or a hash. The function stops on conflict. It does not upsert.
4. `read_at_v1` calls `k5_k6_from_store_v3` only when that function exists. The static `readback.sql` does not.
5. A revocation row closes K5 and K6 for every `as_of`, including the historical windows. Original bytes stay in place. Update and delete stay refused.

## File pins

- `preflight.sql`: 694 bytes, SHA-256 `ac6330d6b7a44321a2760d73ec894ef07308a202c24e1d028c42cf7ca6fe3976`
- `install.sql`: 12'959 bytes, SHA-256 `d992d80e35ad8705e44fe705afe49ae39d5ed619ca764b699987b24f9b25a2ae`
- Predecessor `whole_originals_v2` candidate: 3'835 bytes, SHA-256 `b858e78f309273fda0ae7a17666f311eaef3780f3062e109f65959dd1d3961f1`. That file is not modified.

No hosted install, no hosted write, and no import of the private archive. Positive K5/K6 text from the real bodies is `NOT_RUN` here. G1 stays closed.

## Product-Owner confirmation still required

- Commit the empty v3 tables in Development.
- Import the ten private bodies through `intake_one_v3` in one transaction of exactly ten rows.
- Confirm capacity, including WAL, for 7'756'026 bytes plus the existing K4-03 dispatcher copy.
- Do not treat that confirmation as a visitor publication or as a 6/6 profile. K4 stays open.
