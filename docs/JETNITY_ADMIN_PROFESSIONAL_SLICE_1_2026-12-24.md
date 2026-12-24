# Professioneller Admin-Bereich, Slice 1

Stand: 24. Dezember 2026. Auftrag: TL-Entwicklungsauftrag Update 13. Status: Draft, wartet auf die unabhängige TL-Exact-Head-Abnahme.

Dieses Dokument enthält Plan, Ergebnis und Restpunkte. `ARCHITECTURE.md`, `DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` sind bewusst nicht geändert, weil der offene Draft #1376 sie ebenfalls ändert.

## Plan und Grenzen

- Vorhandene Rollenautorität (`lib/auth/roles.ts`), vorhandener Guard (`lib/auth/admin-guard.ts`) und vorhandene Datenbankregeln werden nur benutzt.
- Keine Änderung an Datenbank, RLS, RPC, Rollen, ENV, Auth, Login- oder MFA-Oberflächen. Keine neue Abhängigkeit, keine laufenden Kosten.
- Der Wortlaut von Audit-P1-#2 war in den durchsuchten Quellen nicht auffindbar. Der Befund ist aus dem Auftragstext A01 und dem Code rekonstruiert.

## A01 Rangregel und Aktionsschutz

`runUserAdminAction()` in `lib/admin/user-admin-action.ts` prüft vor jeder Rollen- oder Statusänderung in dieser Reihenfolge: Schreibrecht des Zugangs, Rolle, Eingabe, Selbstschutz, frisch gelesenes Zielkonto, Rangregel, veralteter Stand. Identität, AAL2 und eigene Rolle liefert unverändert `requireAdminPage()`.

- Neu: Der Schreibvorgang ist an die geprüfte Rolle und den geprüften Status gebunden. Ändert sich das Zielkonto dazwischen, wird nichts geschrieben.
- Neu: Ein Zielkonto mit unbekannter Rolle oder unbekanntem Status wird immer abgelehnt.
- Neu: Als gespeichert gilt nur eine zurückgelieferte, passende Zeile.
- Vom Browser kommt der angezeigte Stand mit. Er kann eine Änderung nur verhindern.
- Moderation und Betrieb dürfen kanonisch Konten verwalten, aber nur unter dem eigenen Rang. Das ist unverändert.

## A02 Struktur

Dieselbe Navigation, jetzt in sechs Gruppen (`groupAdminNav()`). Zwölf Seiten haben eigene Seitentitel. Das mobile Menü gibt den Fokus zurück, und seine letzten Einträge sind erreichbar. Neue Bereiche brauchen einen Eintrag mit `group`.

## A03 Betriebsübersicht

`lib/admin/operational-value.ts` unterscheidet fünf Zustände: gemessen, keine Einträge, nicht verfügbar, nicht aktiviert, nicht geprüft. Ein fehlendes Feld wird nicht mehr zu 0. Es werden dieselben Quellen wie bisher gelesen.

## A04 Benutzerverwaltung

Eigene Rolle, vergebbare Rollen und änderbare Konten stehen über der Liste. Die Bestätigung nennt Konto, alten und neuen Wert. Erfolg wird erst gemeldet, wenn die neu gelesene Liste ihn zeigt. Suche, Filter, Seitenwechsel und angezeigte Datenfelder sind unverändert.

Beim Prüfen gefunden und behoben: Der Fokus fiel beim Öffnen der Bestätigung gelegentlich auf die Seite. Rollen im Dunkelthema hatten zu wenig Kontrast. Bei 200 % Schrift ragten Kopfleiste und Tabelle über den Rand.

## A05 Nachvollziehbarkeit

Jede Änderung schreibt Protokollzeilen `[admin-rollen]` oder `[admin-konten]` mit gemeinsamer Vorgangskennung, Konto-Kennungen, Rollen, Status und Ergebnis. Keine Namen, E-Mail-Adressen oder Tokens.

**Befund:** Auf `main` fehlte im Production-Build die Zeile über erfolgreiche Änderungen, weil `removeConsole` direkte `console.info`-Aufrufe entfernt. Ein Vergleichsbuild von `cfab7861c` enthält nur die Ablehnungszeile. Jetzt bleibt die Zeile erhalten.

**Lücke:** `security_events` hat keinen Schreibweg für diese Aktionen, und Serverprotokolle sind nur so lange verfügbar, wie der Hoster sie aufbewahrt. Vorschlag für einen Folgeauftrag: ein Datenbank-Trigger, der Rollen- und Statusänderungen in derselben Transaktion in den vorhandenen Vertrag schreibt, mit Regeln für Aufbewahrung und Kontolöschung.

## Prüfung

- `lib/admin/user-admin-action.test.ts`: echte Server-Actions mit echtem Guard gegen einen synthetischen Client. Alle Rollenkombinationen, Lesefehler, veralteter Stand, Änderung zwischen Prüfung und Schreiben.
- `scripts/admin-professional-slice-1/audit.mjs`: gebaute Anwendung in Chromium 140 und Playwright-WebKit 26 mit synthetischem Auth- und Datenersatz. 148 von 148 Fällen bestanden. Enthält zehn nachgestellte Server-Action-Aufrufe je Browser ohne jede Schreibanfrage, dazu die Matrix aus Breiten, Hell/Dunkel und 200 % Schrift.
- Der synthetische Ersatz prüft keine Datenbankregeln.

## Restpunkte

1. Der Kontostatus `banned` wird in den durchsuchten Anmelde- und Admin-Pfaden nicht ausgewertet. Der Dialog sagt das. Eigener Sicherheitsauftrag empfohlen.
2. Der Zielrang bei Statusänderungen wird in der Datenbank durch das separat installierte Paket `profile-authority-integrity-1` geschützt, nicht durch `supabase/migrations`. Eine Neuinstallation nur aus den Migrationen hätte diesen zweiten Schutz nicht. Production wurde hier nicht abgefragt.
3. Die Seiten Zahlungen und Security verlangen im Seiten-Guard nicht die Fähigkeit, die ihr Navigationseintrag nennt. Nicht geändert, weil das eine Rechteänderung wäre.
4. Sieben ältere Admin-Prüfskripte brechen auf `main` und hier an denselben Stellen ab: `admin-mission-control-polish-audit`, `admin-operations-polish-audit`, `admin-navigation-search-1-hydrated`, `admin-users-search-navigation-1-verify`, `admin-user-created-timestamp-honesty-1-verify`, `admin-system-health-ui-audit`, `admin-provider-ops-ui-audit`. Nicht repariert, weil fachfremd.
5. In WebKit zieht die Schriftfarbe bei reduzierter Bewegung nach dem Themenwechsel manchmal kurz nach. Der Endzustand stimmt.

## NOT_RUN

Native Safari, physische Geräte, gehostete Konten, Production-Datenbank. Native PostgreSQL-Nachweise laufen nur in der CI.

## Nächster Schritt

TL-Exact-Head-Abnahme. Kein Ready, kein Merge, kein Deploy durch den Agenten.
