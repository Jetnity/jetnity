# Professioneller Admin-Bereich, Slice 2

Stand: 24. Dezember 2026. Auftrag: TL-Entwicklungsauftrag Update 13. Status: Draft, wartet auf die unabhängige Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 13».

Dieses Dokument ist die Slice-2-Quelle. `DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` sind wegen paralleler Arbeit unverändert. Grundlage bleibt ADR-0280 und die Restpunkte aus Slice 1.

Keine Installation, keine Aktivierung, keine gehostete Datenbankabfrage, CHF 0.

## Dateikorridor

Erlaubt und verwendet:

- `app/(admin)/layout.tsx`
- `app/(admin)/admin/users/actions.ts`
- `app/(admin)/admin/payments/page.tsx`
- `app/(admin)/admin/security/page.tsx`
- `app/api/admin/**/route.ts`
- `components/admin/users/user-mutation-copy.ts`
- `lib/admin/kontostatus-schutz.ts`
- `lib/admin/kontostatus-schutz-server.ts`
- `lib/admin/*.test.ts` für Slice 2
- `lib/auth/aal2-abdeckung.test.ts` nur die begründete Inventarliste, kein Auth-Vertrag
- `lib/admin/content/cms-editor-2/runtime.test.ts`
- `lib/admin/payments/refund-journal-route.test.ts`
- `lib/admin/user-admin-action.test.ts`
- `lib/readiness/official-truth-at-method-v1/at-ch-v3-human-release.test.ts`
- `scripts/admin-professional-slice-1/synthetic-supabase.mjs`
- `scripts/admin-professional-slice-2/audit.mjs`
- `scripts/admin-refund-journal/route-stubs.mjs`
- `scripts/admin-refund-journal/route-harness.ts`
- `scripts/db/admin-security-events-audit-1/10-prepare-unapplied.sql`
- `scripts/db/admin-security-events-audit-1/20-rollback-unapplied.sql`
- `docs/JETNITY_ADMIN_PROFESSIONAL_SLICE_2_2026-12-24.md`

Unverändert, verbindlich:

- `proxy.ts`
- `lib/auth/*` ausser der Inventarliste in `aal2-abdeckung.test.ts`
- `DECISIONS.md`, `ROADMAP.md`, `docs/ACTIVE_WORK_STATUS.md`
- Abo-Datenmodell, KI-Kontingente, Stripe-Fachverträge
- `scripts/db/profile-authority-integrity-1/**`
- `supabase/migrations/**`

## B01 Kontosperrung

Bisher werteten Anmeldung und Admin-Zugang `profiles.status` nicht aus. Slice 2 schützt den Administrationsbereich serverseitig:

- Nach `requireAdminPage` / `requireAdminApi` wird der eigene gespeicherte Status gelesen.
- Nur genau `active` lässt zu.
- `banned`, `disabled`, `pending`, fehlend und unbekannt lehnen ab.
- Ein Lesefehler ist 503 bzw. `lookup-failed`, kein stilles Durchlassen.
- Rolle, Eigentum, AAL2 und Notzugang bleiben bei den bestehenden Guards.
- Notzugang ohne Profilzeile bleibt der bisherige UI-Pfad. Ein vorhandener, nicht aktiver Status sperrt auch den Notzugang.

B01-R1 Notzugangsvertrag, isoliert in `lib/admin/notzugang-vertrag.test.ts`:

- `ADMIN_ALLOWED_EMAILS` öffnet nur die Oberfläche. `reachesDatabase` bleibt falsch. `adminWriteErlaubt` lehnt `break-glass` ab.
- AAL2 bleibt Pflicht. AAL1 und ein AAL-Ausfall lehnen den Notzugang ab.
- Fehlende Profilzeile bleibt der bestehende UI-Pfad. `banned`, `disabled`, `pending`, unbekannt und Lesefehler sperren auch den Notzugang.
- Der Statusschutz läuft nach `requireAdminPage`. `proxy.ts` und `lib/auth/*` bleiben unverändert.
- Rolle, AAL2 und Eigentum werden nicht abgeschwächt.

Entsperren und Übergang:

- Nur ein höherer Rang darf den Status setzen. Der Inhaber darf jedes fremde Konto. Das eigene Konto bleibt unveränderbar.
- Entsperren setzt `active`. Danach gelten wieder Rolle und AAL2.
- Es wurden keine tatsächlichen Konten gesperrt.

STOP: Anmeldung, Session-Widerruf und Pfade ausserhalb des Administrationsbereichs bleiben unverändert. Eine Durchsetzung in `proxy.ts` oder `lib/auth/*` wäre ein eigener Technical-Lead-Entscheid.

## B02 Datenbank-Rangschutz

`profil_rollenwechsel_pruefen` in den Migrationen verhindert den eigenen Statuswechsel und verlangt mindestens Moderation. Den Zielrang prüft diese Funktion bei Statuswechsel nicht.

Das separate Paket `scripts/db/profile-authority-integrity-1/` ist weiter `UNAPPLIED` und liegt nicht in `supabase/migrations`. Seine Funktion `profil_autoritaet_integritaet_pruefen_v1` prüft den Zielrang bei Statuswechsel und Löschung.

Isolierte Quellnachweise: `lib/admin/rangschutz-quelle.test.ts`. Native PostgreSQL-Nachweise des Pakets bleiben CI-Sache des unveränderten Pakets.

Der tatsächliche gehostete Installationsstand ist separat zu bestätigen. Production wurde hier nicht abgefragt und nicht installiert.

## B03 Dauerhafte Auditierung

Inventar:

- `public.security_events` ist der bestehende Vertrag (`type`, `ip`, `user_id`, `extra`, `created_at`, `metadata`).
- Admin-APIs lesen die Tabelle. Es gibt keinen Anwendungs-Insert.
- Slice-1-Aktionen schreiben nur Konsole `[admin-rollen]` / `[admin-konten]`.
- Kontolöschung entfernt Zeilen über `user_id`.

Vorbereitung, unangewendet: `scripts/db/admin-security-events-audit-1/10-prepare-unapplied.sql`.
Rückbau, unangewendet: `scripts/db/admin-security-events-audit-1/20-rollback-unapplied.sql`.

B03-R1, isoliert in `lib/admin/security-events-audit.native.test.ts` gegen den aktuellen Vertrag:

- Tabelle `public.security_events` mit `type`, `ip`, `user_id`, `extra`, `created_at`, `metadata`.
- `authenticated` darf lesen, nicht schreiben. `anon` hat kein Tabellenrecht. Die Triggerfunktion ist für `anon`, `authenticated` und `service_role` nicht ausführbar.
- Der handelnde Administrator ist `(SELECT auth.uid())` und steht als `actor_id` in `extra`.
- Fehlt dieser Nachweis, schlägt die Profiländerung mit `admin_audit_actor_missing` fehl. Es entsteht keine Zeile ohne Akteur.
- Profiländerung und Audit-Zeile liegen in derselben Datenbanktransaktion. Ein Rollback nimmt beides zurück.
- Unveränderte Rolle oder Status und Änderungen anderer Spalten erzeugen keine zweite Zeile. Ein gemeinsamer Rollen- und Statuswechsel erzeugt genau zwei fachlich getrennte Zeilen.
- `extra` enthält nur `actor_id`, `from` und `to`. Keine E-Mail, kein Anzeigename, keine Geheimnisse.
- Installation und Rückbau sind eigene unangewendete Dateien. Der Rückbau entfernt Trigger und Funktion und lässt bestehende `security_events`-Zeilen stehen.
- Keine zweite Audit-Tabelle, kein TypeScript-Insert.
- Dieselbe Datenbanktransaktion wie das Profil-Update. Das ist keine Atomarität mit Auth oder anderen Systemen.
- Konsolenzeilen bleiben, bis ein späterer Installationsauftrag das Paket anwendet.
- Das Paket bleibt `UNAPPLIED`. Keine gehostete Installation.

## B04 Payment-/Security-Berechtigungen

Die APIs verlangten bereits `betrieb-lesen` bzw. `betrieb-eingreifen`. Die Seiten Zahlungen und Security verlangen jetzt dieselbe Fähigkeit wie ihr Navigationseintrag: `betrieb-lesen`.

Keine neuen Abo- oder Zahlungsfunktionen. Keine Änderung der Zahlungsfachverträge aus Abosystem Slice 1.

## B05 getSession-Warnungen

Ursprung: `loadAdminAal()` in `lib/auth/admin-guard.ts` erzeugt einen eigenen Server-Client und ruft `mfa.getAuthenticatorAssuranceLevel()` auf. Die Bibliothek liest dafür `getSession()` und danach `session.user.factors`. Auf einem frischen Client ist `suppressGetSessionWarning` noch falsch, deshalb kann die Server-Warnung erscheinen.

Der Admin-Guard prüft die Identität weiter mit `getUser()`. Admin-Seiten und Admin-APIs rufen `getSession()` nicht auf. Warnungen werden nicht unterdrückt.

STOP: Eine Änderung an `loadAdminAal()`, `proxy.ts` oder `lib/auth/*` ist ein eigener Technical-Lead-Entscheid. Slice 2 ändert diese Dateien nicht.

## B06 Prüfung

Restauftrag B01-R1 / B03-R1 / B06-R1 folgt nach dem regulären Merge von `origin/main` `e7b484a333b3df302f5dfb733138031aca4fe355`. Die Originalprotokolle dieses Restauftrags liegen unter `/opt/cursor/artifacts/` und sind an den neuen Exact-Head gebunden.

Vorher lokal auf Head `70b083b6f48fb2c9be6d447f5bb2acb5a151f034` nachgewiesen, bevor der erste Dokumentationsstand ergänzt wurde:

- Slice-2-Einheitstests inkl. Verdrahtung, Seitenrecht, getSession-Ursprung, Rangschutz, `security_events`, Mutationscopy, Benutzeraktion, CMS-Laufzeit, Refund-Journal, AAL2-Inventar und Official-Truth-Methodenmock: 93 bestanden, 0 fehlgeschlagen.
- Native Nachweise, die im ersten lokalen `test:core` an fehlenden PostgreSQL-Binaries bzw. an gesetzten `SUPABASE_ACCESS_TOKEN`/`SUPABASE_PROJECT_REF` scheiterten, danach mit lokalem PostgreSQL 16 und ohne diese Verbindungsvariablen: 41 bestanden, 0 fehlgeschlagen.
- `scripts/admin-professional-slice-1/audit.mjs`: 148 von 148 bestanden.
- `scripts/admin-professional-slice-2/audit.mjs`: 23 von 23 bestanden, Chromium und WebKit, Light/Dark, 390 und 1280, Tastatur-Escape im Sperrdialog.
- Typecheck grün. Lint: 0 Fehler, 231 bestehende Warnungen. `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug` grün. Production-Build grün.
- Lokales `test:core` mit PostgreSQL 16 und ohne `SUPABASE_ACCESS_TOKEN`/`SUPABASE_PROJECT_REF`: 12089 bestanden, 2 fehlgeschlagen, 4 übersprungen. Die zwei Fehlschläge liegen ausserhalb dieses Slices und ändern keine Slice-2-Datei: `cancelled canonical trip read cannot initiate a legacy fallback query` scheitert auf dieser VM auch auf unverändertem `main` `e4e9898ae`; `mounted workspace route contract` scheiterte einmal an einem Sidebar-Klick und bestand danach isoliert mit 8 von 8. Exact-Head-CI und Vercel folgen nach dem Push.
- `main` ist während der Arbeit auf `e7b484a333b3df302f5dfb733138031aca4fe355` vorgerückt. Die neuen Main-Dateien überschneiden sich nicht mit dem Slice-2-Korridor.

SQL bleibt unangewendet. Native Safari, physische Geräte, gehostete Konten und Production-Datenbank: NOT_RUN.

## Restgrenzen

1. Anmeldung und Sitzungen ausserhalb der Administration werten `banned` weiter nicht aus. Das bleibt ein offener Folgeauftrag. STOP für `proxy.ts` / `lib/auth/*`.
2. Gehosteter Installationsstand von `profile-authority-integrity-1` ist unbestätigt.
3. Das Audit-SQL ist unangewendet. Bis zur Installation bleibt die Konsole die einzige Schreibspur der Benutzeraktionen.
4. `getSession`-Warnungen im Admin-AAL-Pfad bleiben, bis ein Auth-Entscheid den zentralen Guard ändert.
5. Sieben ältere Admin-Prüfskripte aus Slice 1 bleiben fachfremd und unrepartiert.

## Nächster Schritt

Unabhängige Exact-Head-Abnahme. Kein Ready, kein Merge, kein Deploy durch den Agenten.
