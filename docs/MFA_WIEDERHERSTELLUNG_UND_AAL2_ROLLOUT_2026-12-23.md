# 2FA: Wiederherstellungscodes und serverseitige AAL2-Durchsetzung

Stand: 23. Dezember 2026. Audit P1 #3.

Status: Code vorbereitet, beide Schalter aus, SQL **nicht installiert**. Die Aktivierung ist eine eigene PO-Entscheidung (Production-Migration, Änderung an Auth/MFA/AAL).

## Was ab dem Deploy sofort gilt

- «Abbrechen» im 2FA-Dialog meldet die AAL1-Sitzung ab. Dasselbe passiert, wenn sich die 2FA-Prüfung nicht starten lässt. Schlägt die Abmeldung fehl, bleibt das sichtbar und wiederholbar.
- Der Passwort-Reset verlangt bei aktiver 2FA zuerst den zweiten Faktor. Der Auth-Server lehnt ein neues Passwort bei AAL1 sonst mit `insufficient_aal` ab.

**Folge:** Wer die Authenticator-App verloren hat, kam bisher über «Abbrechen» trotzdem ins Konto. Dieser Umweg ist zu. Bis Schritt 3 hilft nur der Support. Installation und Schalter 1 sollten deshalb rasch auf den Deploy folgen.

## Schalter

Beide nur serverseitig, nur `true` oder `1` schaltet ein. Vertrag in `lib/auth/mfa-rollout.ts`.

| Variable | Wirkung | Bedingung |
|---|---|---|
| `JETNITY_MFA_RECOVERY_CODES` | Codes erstellen und einlösen | Supabase-URL und `SUPABASE_SERVICE_ROLE_KEY` |
| `JETNITY_MFA_AAL2_ENFORCEMENT` | AAL2 für `/account`, `/reisen`, `/planen`, Konto-Aktionen und Datenexport | Wiederherstellung ist `AKTIV` |

Zustände: `PREPARED_DISABLED` (aus), `BLOCKIERT` (an, Bedingung fehlt, wirkt wie aus), `AKTIV`.

Der Vertrag kennt nur die Umgebung, nicht die Datenbank. Ist Schalter 1 an, aber `install.sql` fehlt, antwortet die Route mit `NICHT_INSTALLIERT` und die Oberfläche mit «derzeit nicht verfügbar». Schalter 2 würde dann trotzdem greifen. **Deshalb Schalter 2 nie vor Schritt 5 setzen.**

## Aktivierung

1. PO-Go einholen, Sicherung bestätigen.
2. `scripts/db/mfa-wiederherstellung-1/install.sql`, danach `nachpruefung.sql`. Beide müssen fehlerfrei laufen.
3. `JETNITY_MFA_RECOVERY_CODES=true` und neu deployen. Mit einem Testkonto Codes erstellen und einen einlösen.
4. Nutzer mit 2FA bitten, unter Konto → Sicherheit Codes zu erstellen.
5. `rollout-bereitschaft.sql` lesen. `davon_ohne_codes` soll 0 sein; jeder Rest braucht eine bewusste PO-Entscheidung. Diese Konten kommen mit ihrer App weiterhin hinein, aber ohne App nicht.
6. `JETNITY_MFA_AAL2_ENFORCEMENT=true` und neu deployen.

Zurück in umgekehrter Reihenfolge: Schalter 2 aus, Schalter 1 aus, erst dann `rollback.sql`. Jeder Schalter wirkt für sich ohne Datenverlust; erst `rollback.sql` löscht die Codes.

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
- Server Actions und Lesewege prüfen zusätzlich selbst (`zweiterFaktorFehlt`), weil sich eine Action auch über eine offene Seite aufrufen lässt.

## Offene Risiken

- **Direkter Datenzugriff:** Mit einem AAL1-Token lässt sich die Supabase-REST-Schnittstelle weiterhin direkt ansprechen. Das schliessen erst RLS-Regeln mit `aal`-Bezug. Eigener Block mit PO-Freigabe.
- Solange Schalter 2 aus ist, umgeht ein Neuladen im 2FA-Dialog die Prüfung, und die Anmeldung über Google oder Apple fragt nicht nach dem zweiten Faktor.
- Wer das Passwort kennt, kann das Versuchslimit aufbrauchen und das Einlösen um 15 Minuten verzögern.
- Admin-Konten können ebenfalls Codes nutzen. Danach haben sie keinen Admin-Zugang, bis 2FA neu eingerichtet ist.
- Die Anzeigesprache (`lib/account/ui-einstellungen-1/server.ts`) prüft den zweiten Faktor nicht selbst.
- `DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` sind wegen paralleler PRs nicht nachgeführt. Die Entscheidung steht bis dahin hier.
