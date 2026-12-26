# MFA-P0.1 – Katalogdelta und Kanalqualifikation

Isolierter nativer Nachweis. Keine gehostete Datenbank, keine Production-Zugangsdaten, CHF 0.

Das SQL-Paket `scripts/db/mfa-wiederherstellung-1/` und der native Test `lib/auth/wiederherstellung-native.test.ts` bleiben unverändert. Dieser Ordner startet denselben Wegwerf-Cluster über `scripts/db/official-truth-integrated-pilot-1/local-cluster.ts`.

```bash
env -u SUPABASE_ACCESS_TOKEN -u SUPABASE_PROJECT_REF \
  -u NEXT_PUBLIC_SUPABASE_URL -u NEXT_PUBLIC_SUPABASE_ANON_KEY \
  node --import ./scripts/server-only-test-register.mjs --import tsx \
  scripts/mfa-p01-katalog-kanal/lauf.ts
```

Ausgabe: `scripts/mfa-p01-katalog-kanal/evidence/` und `/opt/cursor/artifacts/mfa-p01-katalog-kanal/`.
