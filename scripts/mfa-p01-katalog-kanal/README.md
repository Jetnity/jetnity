# MFA-P0.1 – Katalogdelta und Kanalqualifikation

Isolierter nativer Nachweis. Keine gehostete Datenbank, keine Production-Zugangsdaten, CHF 0.

Das SQL-Paket `scripts/db/mfa-wiederherstellung-1/` und der native Test `lib/auth/wiederherstellung-native.test.ts` bleiben unverändert. Dieser Ordner startet denselben Wegwerf-Cluster über `scripts/db/official-truth-integrated-pilot-1/local-cluster.ts`.

R1 prüft zwei Ausgangskonstellationen auf PostgreSQL 16 und 17:

- A: `auth.users` ohne Trigger (`relhastriggers=false`)
- B: `auth.users` mit bestehendem Trigger (`relhastriggers=true`)

R2 trennt die Kanalqualifikation in eigene Prüfvorgänge. Ein nicht bestätigter oder abweichender Katalog setzt `STOP`, sperrt weitere `install.sql`-Aufrufe und beendet genau diesen Vorgang. Der ordnungsgemässe Rückbau läuft danach in einem neuen Cluster. Das Aufrufprotokoll reicht bis zum tatsächlichen Vorgangsende.

```bash
env -u SUPABASE_ACCESS_TOKEN -u SUPABASE_PROJECT_REF \
  -u NEXT_PUBLIC_SUPABASE_URL -u NEXT_PUBLIC_SUPABASE_ANON_KEY \
  node --import ./scripts/server-only-test-register.mjs --import tsx \
  scripts/mfa-p01-katalog-kanal/lauf.ts
```

Ausgabe: `scripts/mfa-p01-katalog-kanal/evidence/`. Der Stand `28b9eabc` liegt unter `evidence/archiv-28b9eabc/`. Der R1-Stand `1dd37953` liegt unter `evidence/archiv-1dd37953/`.
