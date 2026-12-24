# 2FA: Rollout-Vorschlag zur TL-/PO-Entscheidung

Stand: 24. Dezember 2026. Zu PR #1376, TL-Punkt B01. **Nichts davon ist aktiviert oder ausgeführt.**

## Ergebnis

Ein reiner Code-Deploy ist für fast alle Konten sicher, aber **nicht für Konten, deren Authenticator-App schon verloren ist**. Sie verlieren ihre bisherigen, ungewollten Wege über «Abbrechen» und über Google, Apple oder einen E-Mail-Link und bekommen keinen unterstützten Ersatz. Wiederherstellungscodes helfen ihnen nicht, weil man sie mit funktionierender App im Voraus erstellen muss.

**Empfehlung: Option A.** Zuerst zählen, dann die Infrastruktur, dann der Deploy. Für schon verlorene Faktoren vorher einen Weg beschliessen.

## Was der Deploy mit ausgeschalteten Schaltern ändert

| Änderung | Klasse | Betrifft |
|---|---|---|
| «Abbrechen» im 2FA-Dialog meldet die AAL1-Sitzung ab. Bisher blieb sie offen und das Konto zugänglich. | **Verschärfung** | Konten mit 2FA |
| «Abbrechen» in der Admin-2FA-Prüfung meldet ab und führt zur Admin-Anmeldung. Bisher blieb die AAL1-Sitzung für Kundenseiten offen. | **Verschärfung** | Administratoren |
| Nach Google, Apple oder E-Mail-Link fragt Jetnity bei 2FA zuerst nach dem zweiten Faktor. Bisher ging es direkt ins Konto. | **Verschärfung** | Konten mit 2FA |
| Lässt sich die 2FA-Prüfung nach richtigem Passwort nicht starten, wird abgemeldet. Bisher blieb die Sitzung hinter der Fehlermeldung offen. | **Verschärfung** | vor allem Konten mit 2FA; bei einer Störung auch andere, dann erneut anmelden |
| Passwort-Reset fragt bei 2FA zuerst nach dem zweiten Faktor. Bisher erschien das Formular und der Auth-Server lehnte das Passwort ab. | **Reparatur**, keine neue Hürde | Konten mit 2FA |
| Scheitert die Abmeldung, bleibt das sichtbar und wiederholbar. | Reparatur | Konten mit 2FA |
| «Abbrechen» ist während der laufenden Prüfung gesperrt. | Reparatur | Konten mit 2FA |
| Seite `/auth/zwei-faktor` existiert. Ohne Durchsetzung führt nur die Rückkehr von Google, Apple oder E-Mail-Link dorthin. | neu | Konten mit 2FA |
| Proxy, Server Actions, Datenexport | unverändert, solange die Datenbank antwortet. **Antwortet sie gar nicht, brauchen Konten mit 2FA so lange den zweiten Faktor** (B02-R1). | Konten mit 2FA, nur bei einer Störung |
| Wiederherstellungs-API | `PREPARED_DISABLED` | niemand |
| Admin-Guard und Admin-AAL2 | unverändert | niemand |

Weiterhin offen, bis die Durchsetzung freigegeben ist: Wer neu lädt oder eine Seite direkt aufruft, statt zu bestätigen, behält die AAL1-Sitzung. Das gilt nach jeder Anmeldeart.

## Nachweis für bestehende Konten

Gleiche Schritte gegen `main` (`4bf25ac8d`, gemessen am 24. Dezember vor dem letzten Merge) und den neuen Stand (nach dem Merge von `7a74b4da4` erneut gemessen), Schalter aus. Lokaler Auth-Server GoTrue v2.200.0, PostgREST und PostgreSQL 16, echter Browser, nur synthetische Konten.

| Fall | `main` | neuer Stand | Bewertung |
|---|---|---|---|
| 2FA mit App: Anmelden | AAL2, Konto offen | gleich | sicher |
| 2FA mit App: Passwort-Reset | neues Passwort wird abgelehnt | fragt nach 2FA, Passwort gilt | besser |
| 2FA mit App: E-Mail-Link | nicht gemessen; der Code ging direkt ins Konto | fragt nach 2FA, danach AAL2 | besser |
| Admin: «Abbrechen» in der 2FA-Prüfung | nicht gemessen; der Code schloss nur den Dialog | abgemeldet, auch auf dem Auth-Server | besser |
| Ohne 2FA: E-Mail-Link | nicht gemessen | direkt weiter | sicher |
| Ohne 2FA: Anmelden und Reset | funktioniert | gleich | sicher |
| Gast: `/reisen`, `/planen`, `/account`, `/admin`, APIs | 200 bzw. Anmeldung bzw. 401 | gleich | sicher |
| Konto ohne Adminrolle: `/admin`, `/api/admin/users` | abgewiesen | gleich | sicher |
| **App verloren: «Abbrechen»** | **Sitzung bleibt, Konto offen** | **abgemeldet** | **Weg fällt weg** |
| App verloren: schon angemeldet | Konto offen | gleich | der Deploy meldet niemanden ab |
| App verloren: Neuladen im Dialog | Konto offen | gleich | Lücke, kein Weg, auf den man verweisen darf |
| App verloren: Passwort-Reset | abgelehnt | abgelehnt | war schon eine Sackgasse |
| App verloren: Faktor selbst entfernen | `insufficient_aal` | gleich | war schon unmöglich |

Nicht prüfbar war, ob und wie viele solche Konten es in Production gibt. Dafür liegt `scripts/db/mfa-wiederherstellung-1/bestand.sql` bereit: liest nur, braucht keine Installation, gibt zwei Zahlen aus.

## Warum der Support die Lücke nicht schliesst

`docs/V1_SUPPORT_PROCESS_RUNBOOK_2026-09-18.md` verbietet dem Support, Faktoren zu entfernen, 2FA per E-Mail auszuschalten oder den 2FA-Status zu nennen. Das Admin-Runbook gilt ausdrücklich nicht für Kunden. Die Oberfläche verspricht deshalb keine Hilfe durch den Support, sondern sagt, dass die eingerichtete App nötig ist.

## Optionen

| | A: Infrastruktur zuerst (empfohlen) | B: Code-only sofort | C: PR teilen |
|---|---|---|---|
| Ablauf | `bestand.sql` → `install.sql` und `nachpruefung.sql` → Deploy mit Wiederherstellungs-Schalter | Deploy, Rest später | Zuerst Codes und Reset, «Abbrechen» erst später |
| Neue App-Verluste | Codes stehen ab dem Deploy bereit | kein Weg bis zur Installation | Codes stehen bereit |
| Schon verlorene Apps | brauchen den Entscheid unten | ausgesperrt | behalten den Umweg vorläufig |
| Sicherheit | «Abbrechen»-Lücke sofort zu | sofort zu | bekannte Lücke bleibt länger offen |
| Nachteil | Production-Migration vor dem Deploy | Risiko nur annehmbar, wenn `konten_mit_2fa` 0 ist | verschiebt das Problem nur: Diese Konten können auch dann keine Codes erstellen |

Zeigt `bestand.sql` **0 Konten mit 2FA**, ist auch B ohne Risiko für bestehende Konten.

## Zu entscheiden

1. **PO:** Darf `bestand.sql` einmal lesend gegen Production laufen?
2. ~~Option A, B oder C?~~ **Entschieden (TL, 24. Dezember 2026): Option A vor dem Production-Deploy ist verbindlich.**
3. **PO, falls es Konten mit 2FA gibt:** Wie kommt jemand mit schon verlorener App zurück? Nötig wäre ein identitätsgeprüfter Ablauf, der einen Faktor entfernt, samt Änderung des Support-Runbooks. Das ist ein eigener Auth-Block. Ohne ihn bleibt nur die bewusste Annahme, dass diese Konten verschlossen sind.
4. **TL:** Ist es richtig, dass ein nicht prüfbarer Nachweis die Pflicht hält, statt sie auszusetzen? **Mit B02-R1 vom TL entschieden: Sie hält.** Offen ist nur die Folge daraus: Bei einem Datenbankausfall gilt sie auch vor der Freigabe und nach einem Widerruf.
5. **PO, erst vor `freigabe.sql`:** Wie viele Konten ohne Codes sind höchstens erlaubt? Vorgabe ist 0.
6. **TL:** `freigabe.sql` schaltet jetzt allein ein, die Variable sichert nur ab. Einverstanden?
7. **TL:** `mfa_aal2_durchsetzung` ist mit dem öffentlichen Schlüssel lesbar. Einverstanden?
8. **TL:** Ein benutzter Code darf einen unterbrochenen Vorgang 24 Stunden lang fortsetzen. Einverstanden mit der Frist?
