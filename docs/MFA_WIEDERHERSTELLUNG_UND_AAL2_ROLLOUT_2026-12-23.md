# 2FA: Wiederherstellungscodes und serverseitige AAL2-Durchsetzung

Stand: 24. Dezember 2026. Audit P1 #3.

Status: Code vorbereitet, beide Schalter aus, SQL **nicht installiert**. Die Aktivierung ist eine eigene PO-Entscheidung (Production-Migration, Änderung an Auth/MFA/AAL).

Dazu gehören:

- [`MFA_ROLLOUT_VORSCHLAG_TL_PO_2026-12-24.md`](MFA_ROLLOUT_VORSCHLAG_TL_PO_2026-12-24.md): was schon der Deploy ändert, Nachweis für bestehende Konten, Optionen zur Entscheidung.
- [`MFA_SICHERHEITS_EVIDENCE_MATRIX_2026-12-24.md`](MFA_SICHERHEITS_EVIDENCE_MATRIX_2026-12-24.md): Garantien, Nachweise und Grenzen.

## Was ab dem Deploy sofort gilt

Auch mit ausgeschalteten Schaltern: «Abbrechen» bei der 2FA-Prüfung meldet ab, auch in der Administration. Der Passwort-Reset verlangt bei aktiver 2FA zuerst den zweiten Faktor, ebenso die Anmeldung über Google, Apple oder einen E-Mail-Link. Für Konten, die ihre Authenticator-App schon verloren haben, gibt es dann **keinen unterstützten Weg** mehr ins Konto. Auch der Support kann ihn nicht herstellen. **Darum nicht deployen, bevor der Rollout-Vorschlag entschieden ist.**

## Aktivierungsvertrag

Drei getrennte Angaben. Keine ersetzt die andere.

| Angabe | Frage | Quelle | Wer setzt sie |
|---|---|---|---|
| Aktivierung | Will der Betrieb es? | `JETNITY_MFA_RECOVERY_CODES`, `JETNITY_MFA_AAL2_ENFORCEMENT` (nur `true` oder `1`), dazu Supabase-URL und `SUPABASE_SERVICE_ROLE_KEY` | Deploy |
| Installation | Stehen Tabellen, RLS, Rechte und Funktionen wie im Paket? | Katalogprüfung `abweichungen()`, gelesen über `mfa_wiederherstellung_vertrag()` | `install.sql` |
| Freigabe | Wurde die Bereitschaft der Konten geprüft? | eine Zeile je Vertragsfassung in `mfa_wiederherstellung_private.freigabe` | nur der Datenbank-Eigentümer mit `freigabe.sql` |

Installation in der App: `INSTALLIERT`, `ABWEICHEND`, `NICHT_INSTALLIERT` oder `NICHT_PRUEFBAR`. Mit beiden Schaltern an ergibt das:

| Installation | Freigabe | Wiederherstellung | Durchsetzung |
|---|---|---|---|
| `INSTALLIERT` | ja | `AKTIV` | `AKTIV` |
| `INSTALLIERT` | nein | `AKTIV` | `BLOCKIERT` |
| `ABWEICHEND` | ja | `BLOCKIERT` | `AKTIV` |
| `ABWEICHEND` | nein | `BLOCKIERT` | `BLOCKIERT` |
| `NICHT_INSTALLIERT` | – | `BLOCKIERT` | `BLOCKIERT` |
| `NICHT_PRUEFBAR` | – | `NICHT_PRUEFBAR` | `NICHT_PRUEFBAR` |

- `PREPARED_DISABLED` (Schalter aus) und `BLOCKIERT` (Schalter an, Voraussetzung fehlt): Das Konto verhält sich wie ohne Schalter.
- `NICHT_PRUEFBAR` (Zeitüberschreitung, 5xx, falscher Dienstschlüssel, unlesbare Antwort): Der zweite Faktor bleibt Pflicht. Sonst würde jede Datenbankstörung ihn aufheben. Bestätigen mit der App geht weiter, weil das nur den Auth-Server braucht. Codes sind so lange nicht nutzbar.
- `ABWEICHEND` mit Freigabe: Die Pflicht bleibt, aber die App schreibt und liest keine Codes in einer Datenbank mit falschen Rechten. Wer seine App verloren hat, wartet bis zur Behebung.
- Die Freigabe ist ein einmaliger, festgehaltener Entscheid. Ein neues 2FA-Konto ohne Codes hebt sie nicht auf, sonst könnte jede Neueinrichtung die Pflicht für alle ausschalten.
- Ist ein Schalter an, aber nicht wirksam, steht das als `[mfa-rollout]` im Serverprotokoll. Nach dem Einschalten darauf achten.
- Gefragt wird nur mit eingeschalteten Schaltern. Für die Durchsetzung zudem nur, wenn eine Sitzung den zweiten Faktor wirklich schuldet. Das Ergebnis gilt je Serverinstanz 30 Sekunden, eine Störung 5 Sekunden, die Frist ist 3 Sekunden.
- Die Admin-Pflicht zu AAL2 hängt an keiner dieser Angaben. `admin-guard.ts` und `admin-aal.ts` sind unverändert.

Grenze: `abweichungen()` prüft Form und Rechte, nicht die Funktionsrümpfe. Wer sie ändern kann, ist Eigentümer der Datenbank und könnte auch die Prüfung ändern.

## Aktivierung

Alle Dateien liegen in `scripts/db/mfa-wiederherstellung-1/`.

1. PO-Go einholen, Sicherung bestätigen, `bestand.sql` lesen und den Rollout-Vorschlag entscheiden.
2. `install.sql`, danach `nachpruefung.sql`. Beide müssen fehlerfrei laufen. Das ist rein additiv und noch ohne Wirkung.
3. `JETNITY_MFA_RECOVERY_CODES=true` und deployen. Mit einem Testkonto Codes erstellen und einen einlösen.
4. Nutzer mit 2FA bitten, unter Konto → Sicherheit Codes zu erstellen.
5. `rollout-bereitschaft.sql` lesen. `installation_abweichungen` und `davon_ohne_codes` sollen 0 sein.
6. `freigabe.sql`. Bricht ab, solange etwas fehlt. Ein Rest über 0 ist eine eigene PO-Entscheidung; die erlaubte Zahl wird festgehalten.
7. `JETNITY_MFA_AAL2_ENFORCEMENT=true` und deployen.

Zurück: `widerruf.sql` beendet die Durchsetzung ohne Deploy nach rund 30 Sekunden. Danach Schalter 2 aus, Schalter 1 aus, erst dann `rollback.sql`. Bis dahin geht kein Code verloren; erst `rollback.sql` löscht sie, und es bricht ab, solange eine Freigabe besteht.

## Wiederherstellungscodes

- 10 Codes zu 16 Zeichen (80 Bit Zufall). Gespeichert wird nur scrypt mit eigenem Salz je Satz. Der Klartext geht nie an die Datenbank und erscheint einmal in der Antwort auf das Erstellen.
- Erstellen verlangt AAL2 und eine TOTP-Bestätigung, die höchstens 10 Minuten alt ist. Ein neuer Satz entwertet den alten.
- Einlösen prüft und entwertet in einer Anweisung. 10 Versuche je Konto in 15 Minuten.
- **Einlösen schaltet 2FA aus.** Nur der Auth-Server kann eine Sitzung auf AAL2 heben. Darum werden nach dem Entwerten alle anderen Sitzungen beendet, die Faktoren entfernt und die übrigen Codes gelöscht. Die Oberfläche sagt das und verweist auf die neue Einrichtung.
- Bricht es nach dem Entwerten ab, bleibt 2FA an und der nächste Code funktioniert.

Verworfen: Supabase-eigene Recovery-Codes (in der verwendeten Auth-Version experimentell; später ein möglicher Ersatz), Codes in `user_metadata` (vom Nutzer lesbar und schreibbar) und eine eigene «2FA erledigt»-Markierung neben dem Auth-Server (zweite Wahrheit, die Datenbankregeln nicht kennen).

## Durchsetzung

- `proxy.ts` liest die Faktoren aus `getUser()` und die Stufe aus dem dabei geprüften Token. `nextLevel` allein zählt nicht, weil es aus dem Cookie stammt.
- Seiten leiten auf `/auth/zwei-faktor?next=…`. Andere Methoden als GET/HEAD und APIs erhalten 403 `aal2-required`. Eine nicht lesbare Stufe ergibt 503, nie Zugang.
- `/login`, `/register`, `/auth/*` und `/api/auth/*` liegen in keinem geschützten Bereich. Darum kann keine Schleife entstehen.
- Gäste und Konten ohne 2FA merken nichts.
- `/admin` und `/api/admin` bleiben beim Admin-Guard, der AAL2 immer verlangt.
- Server Actions und Lesewege prüfen zusätzlich selbst (`lib/auth/zweiter-faktor-pflicht.ts`), weil sich eine Action auch über eine offene Seite aufrufen lässt. `lib/auth/aal2-abdeckung.test.ts` schlägt fehl, wenn eine neue Datei eine Sitzung öffnet und weder prüft noch begründet ausgenommen ist.

## Offene Risiken

- **Direkter Datenzugriff:** Mit einem AAL1-Token lässt sich die Supabase-REST-Schnittstelle weiterhin direkt ansprechen. Das schliesst erst eine Datenbank-Migration (eigener Block mit PO-Freigabe). Tabellen, RPCs, Messwerte und Anforderungen stehen in Abschnitt 9 der Evidence-Matrix.
- Solange Schalter 2 aus ist, umgeht ein Neuladen oder ein direkter Seitenaufruf statt der 2FA-Bestätigung die Prüfung. Das gilt nach jeder Anmeldeart. Die Administration ist davon nicht betroffen.
- Wer das Passwort kennt, kann das Versuchslimit aufbrauchen und das Einlösen um 15 Minuten verzögern.
- Admin-Konten können ebenfalls Codes nutzen. Danach haben sie keinen Admin-Zugang, bis 2FA neu eingerichtet ist.
- `DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` sind wegen paralleler PRs nicht nachgeführt. Die Entscheidung steht bis dahin hier.
