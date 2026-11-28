# Throughput A — unapplied V3 read contract

Dev-only candidate for Draft #1325. It does not install itself, does not open a
visitor flag, and does not qualify a research row as a legal fact.

The historical 26 topics stay in the existing research locator. The six core
slots and four optional hints are the #1323 launch projection
(`beb3e4015bd59215e1ce9daf51408756cc7f4d78`). #1324
(`587751fe3ec25c4556e7d25539b3aed7df228181`) supplies the manual care ids
`K1_visa` … `Z4_customs` as aliases of those same ten slots.

`predecessor-fixture.sql` is a local stand-in for the unqualified invariants of
`jetnity_global_research_private`, `jetnity_source_registry_private` and
`jetnity_release_review_private`, plus CH→AT / CH→DE / MA1 / BG1 markers.
It is not a replay of the hosted installers and it is not applied anywhere but
the disposable PostgreSQL 17 test. `candidate.sql` refuses to alter those
objects and records their definitions so a later change fails closed.

Reproduction, from the repository root, with local PostgreSQL 17 binaries and
no hosted connection variables passed to the cluster:

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 \
  lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts
```

Measured locally on 28 November 2026: 2 passed, 0 failed. Hosted installation,
preview, original retrieval and G1–G5 were not run.
