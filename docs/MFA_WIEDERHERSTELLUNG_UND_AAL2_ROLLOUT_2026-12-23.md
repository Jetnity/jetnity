# 2FA: Wiederherstellungscodes und serverseitige AAL2-Durchsetzung

Stand: 24. Dezember 2026. Audit P1 #3.

Status: Code vorbereitet, beide Variablen leer, SQL **nicht installiert**. Die Aktivierung ist eine eigene PO-Entscheidung (Production-Migration, Änderung an Auth/MFA/AAL).

Dazu gehören:

- [`MFA_ROLLOUT_VORSCHLAG_TL_PO_2026-12-24.md`](MFA_ROLLOUT_VORSCHLAG_TL_PO_2026-12-24.md): was schon der Deploy ändert, Nachweis für bestehende Konten, Optionen zur Entscheidung.
- [`MFA_SICHERHEITS_EVIDENCE_MATRIX_2026-12-24.md`](MFA_SICHERHEITS_EVIDENCE_MATRIX_2026-12-24.md): Garantien, Nachweise und Grenzen.

## Was ab dem Deploy sofort gilt

Auch mit ausgeschalteten Schaltern: «Abbrechen» bei der 2FA-Prüfung meldet ab, auch in der Administration. Der Passwort-Reset verlangt bei aktiver 2FA zuerst den zweiten Faktor, ebenso die Anmeldung über Google, Apple oder einen E-Mail-Link. Für Konten, die ihre Authenticator-App schon verloren haben, gibt es dann **keinen unterstützten Weg** mehr ins Konto. Auch der Support kann ihn nicht herstellen. **Darum nicht deployen, bevor der Rollout-Vorschlag entschieden ist.**

## Aktivierungsvertrag (B02-R1)

**Regel: Die Durchsetzung endet nur mit einem Beleg.** Er heisst entweder «widerrufen» oder «nie freigegeben». Alles andere, also Ausfall, fehlende oder vertippte Variable, falscher Schlüssel, gelöschte Zeile, fehlendes Paket oder ältere Sicherung, hält sie.

| Angabe | Quelle | Wer setzt sie | Wirkung |
|---|---|---|---|
| Freigabe und Widerruf | Zeilen in `mfa_wiederherstellung_private.freigabe`, gelesen über `mfa_aal2_durchsetzung()` | nur der Datenbank-Eigentümer mit `freigabe.sql` und `widerruf.sql` | schaltet die Durchsetzung ein und aus |
| Anker | `JETNITY_MFA_AAL2_ENFORCEMENT` mit der Kennung aus `freigabe.sql` | Deploy | belegt die Freigabe, wenn die Datenbank nichts mehr davon weiss. Schaltet nichts ein |
| Wiederherstellung gewollt | `JETNITY_MFA_RECOVERY_CODES` (`true` oder `1`), Supabase-URL, `SUPABASE_SERVICE_ROLE_KEY` | Deploy | nur für Codes |
| Installation | Katalogprüfung `abweichungen()`, gelesen über `mfa_wiederherstellung_vertrag()` | `install.sql` | nur für Codes |

### Zustandsmatrix der Durchsetzung

| Die Datenbank sagt | Anker leer, `false`, `0` | `true`, `1` | Kennung | beschädigt |
|---|---|---|---|---|
| freigegeben | **an** `AKTIV` | **an** `AKTIV` | **an** `AKTIV` | **an** `AKTIV` |
| widerrufen | aus `WIDERRUFEN` | aus `WIDERRUFEN` | aus `WIDERRUFEN` | **an** `NACHWEIS_VERLOREN` |
| widerrufen oder nie, kennt die Kennung aber nicht | – | – | **an** `NACHWEIS_VERLOREN` | – |
| nie freigegeben | aus `PREPARED_DISABLED` | aus `BLOCKIERT` | **an** `NACHWEIS_VERLOREN` | **an** `NACHWEIS_VERLOREN` |
| nicht installiert (`PGRST202`) | aus `PREPARED_DISABLED` | aus `BLOCKIERT` | **an** `NACHWEIS_VERLOREN` | **an** `NACHWEIS_VERLOREN` |
| keine oder unlesbare Antwort | **an** `NICHT_PRUEFBAR` | **an** `NICHT_PRUEFBAR` | **an** `NICHT_PRUEFBAR` | **an** `NICHT_PRUEFBAR` |

Der Wiederherstellungs-Schalter, der Dienstschlüssel und der Zustand der Installation kommen darin nicht vor: Sie ändern nichts an der Durchsetzung. `lib/auth/mfa-rollout.test.ts` prüft jede Zelle.

### Widerruf oder Ausfall

`widerruf.sql` trägt einen Zeitpunkt in die Zeile ein und löscht sie nie. Die Antwort «widerrufen» gibt es also nur, wenn jemand als Eigentümer widerrufen hat. Eine leere Tabelle, eine fehlende Tabelle und eine fehlende Funktion sehen anders aus. Mit gesetzter Kennung zählt ein Widerruf ausserdem nur, wenn die Datenbank genau diese Freigabe kennt.

### Was man dafür wissen muss

- **`freigabe.sql` ist der Einschalter**, ohne weiteren Deploy. Früher brauchte es zusätzlich die Variable. Dann hätte aber eine verlorene Variable die Pflicht beendet, ohne dass es jemand merkt.
- **Zwischen `freigabe.sql` und dem Deploy mit der Kennung** gibt es nur ein Gedächtnis. Geht in dieser Zeit die Zeile verloren, endet die Pflicht. Darum die Kennung sofort eintragen. Bis dahin steht `Anker KEINER` im Serverprotokoll.
- **Leeren der Variable ist kein Widerruf.** Der Notausgang ist `widerruf.sql`.
- **Vor der Freigabe** fragt die App ebenfalls, höchstens einmal in 30 Sekunden je Serverinstanz und Bündel. Antwortet die Datenbank gar nicht, brauchen Konten mit 2FA so lange den zweiten Faktor, auch vor der Freigabe und nach einem Widerruf. «Nie freigegeben» lässt sich dann nicht belegen. Gäste und Konten ohne 2FA merken nichts, die Bestätigung mit der App geht weiter.
- `mfa_aal2_durchsetzung` ist **als einzige Funktion des Pakets mit dem öffentlichen Schlüssel lesbar**. Sonst würde ein fehlender Dienstschlüssel den Nachweis verhindern. Sie nennt nur den Stand und ob eine mitgegebene Kennung bekannt ist. Der Supabase-Advisor wird sie als öffentlich ausführbare `SECURITY DEFINER`-Funktion melden; das ist beabsichtigt.
- Ein neues 2FA-Konto ohne Codes hebt die Freigabe nicht auf. Sonst könnte jede Neueinrichtung die Pflicht für alle ausschalten.
- Die Kennung ist kein Geheimnis, wird aber nicht protokolliert. Abweichungen stehen als `[mfa-rollout]` im Serverprotokoll.
- Ergebnisse gelten je Serverinstanz 30 Sekunden, eine Störung 5 Sekunden. Die Frist ist 3 Sekunden.
- Die Admin-Pflicht zu AAL2 hängt an keiner dieser Angaben. `admin-guard.ts` und `admin-aal.ts` sind unverändert.

Grenzen: Wer Eigentümer der Datenbank ist, kann einen Widerruf auch fälschen. `abweichungen()` prüft Form und Rechte, nicht die Funktionsrümpfe. Zeigt die Supabase-URL auf ein anderes Projekt, gibt es dort auch keine gültigen Sitzungen.

### Wiederherstellungscodes

`PREPARED_DISABLED` (Schalter aus), `BLOCKIERT` (Konfiguration oder Installation fehlt oder weicht ab), `NICHT_PRUEFBAR` (keine klare Antwort) oder `AKTIV`. Nur bei `AKTIV` liest oder schreibt die App Codes. Wer seine App verloren hat, wartet sonst bis zur Behebung.

## Aktivierung

Alle Dateien liegen in `scripts/db/mfa-wiederherstellung-1/`.

1. PO-Go einholen, Sicherung bestätigen, `bestand.sql` lesen und den Rollout-Vorschlag entscheiden.
2. `install.sql`, danach `nachpruefung.sql`. Beide müssen fehlerfrei laufen. Das ist rein additiv und noch ohne Wirkung.
3. `JETNITY_MFA_RECOVERY_CODES=true` und deployen. Mit einem Testkonto Codes erstellen und einen einlösen.
4. Nutzer mit 2FA bitten, unter Konto → Sicherheit Codes zu erstellen.
5. `rollout-bereitschaft.sql` lesen. `installation_abweichungen` und `davon_ohne_codes` sollen 0 sein.
6. `freigabe.sql`. **Schaltet die Durchsetzung ein.** Bricht ab, solange etwas fehlt. Ein Rest über 0 ist eine eigene PO-Entscheidung; die erlaubte Zahl wird festgehalten.
7. Sofort danach die ausgegebene Kennung als `JETNITY_MFA_AAL2_ENFORCEMENT` eintragen und deployen. Ein zweiter Aufruf von `freigabe.sql` gibt dieselbe Kennung noch einmal aus.

Zurück: `widerruf.sql` beendet die Durchsetzung ohne Deploy nach rund 30 Sekunden. Für einen Rückbau danach beide Variablen leeren und deployen, erst dann `rollback.sql`. **Bleibt die Kennung stehen, wenn das Paket weg ist, gilt die Pflicht wieder**, weil das von einem Datenverlust nicht zu unterscheiden ist. `rollback.sql` bricht ab, solange eine Freigabe gilt, und löscht alle Codes.

## Wiederherstellungscodes

- 10 Codes zu 16 Zeichen (80 Bit Zufall). Gespeichert wird nur scrypt mit eigenem Salz je Satz. Der Klartext geht nie an die Datenbank und erscheint einmal in der Antwort auf das Erstellen.
- Erstellen verlangt AAL2 und eine TOTP-Bestätigung, die höchstens 10 Minuten alt ist. Ein neuer Satz entwertet den alten. Von mehreren gleichzeitigen Aufrufen bekommt nur einer Codes; die anderen melden den Konflikt.
- Einlösen prüft und entwertet in einer Anweisung. 10 Versuche je Konto in 15 Minuten.
- **Einlösen schaltet 2FA aus.** Nur der Auth-Server kann eine Sitzung auf AAL2 heben. Darum werden nach dem Entwerten alle anderen Sitzungen beendet, die Faktoren entfernt und die übrigen Codes gelöscht. Die Oberfläche sagt das und verweist auf die neue Einrichtung.

### Gesamtvertrag über Datenbank, Auth-Server und Sitzungen (B03-R1)

Codes liegen in unserer Datenbank, Faktoren und Sitzungen beim Auth-Server. **Es gibt keine gemeinsame Transaktion, und wir behaupten auch keine.** Zugesagt ist das hier:

1. **Kein falscher Erfolg.** «Wiederhergestellt» erscheint nur, wenn das Abmelden der anderen Sitzungen bestätigt ist und ein neues Lesen beim Auth-Server keinen bestätigten Faktor mehr zeigt.
2. **Kein Faktor fällt vor dem bestätigten Abmelden.** Sonst wäre eine fremde Sitzung, die am zweiten Faktor hängt, freigeschaltet.
3. **Derselbe Code führt zu Ende**, 24 Stunden lang, auch nach neuer Anmeldung. Entwertet wird er nur einmal. Vorher war ein Code nach einem Teilfehler verbraucht; war es der letzte, war das Konto verloren.
4. **Entfernt wird nur, was vor dem Entwerten bestand.** Eine inzwischen neu eingerichtete App bleibt, und die Meldung sagt dann, dass 2FA an bleibt.

| Schritt | System | Scheitert er | Antwort verloren | Danach |
|---|---|---|---|---|
| Faktoren lesen | Auth | nichts geschehen, `ausfall` | gleich | derselbe Code |
| Versuch zählen | DB | nichts geschehen, `ausfall` | ein Versuch gezählt | derselbe Code |
| Code entwerten | DB | nichts geschehen, `ausfall` | Code entwertet, `ausfall` | derselbe Code nimmt auf |
| Andere Sitzungen beenden | Auth | 2FA bleibt an, `abschluss_offen` | Sitzungen beendet, 2FA an, `abschluss_offen` | derselbe Code |
| Faktor entfernen | Auth | 2FA bleibt an, `abschluss_offen` | das Nachlesen zeigt, ob er weg ist | derselbe Code oder fertig |
| Nachlesen | Auth | Ergebnis unbekannt, `abschluss_offen` | gleich | derselbe Code; ist alles weg, kommt `kein_faktor` |
| Restliche Codes löschen | DB | Erfolg stimmt trotzdem: Ohne passenden Faktor gelten sie nicht | gleich | fertig |

| Gleichzeitig | Ergebnis |
|---|---|
| Derselbe Code mehrfach | wird einmal entwertet; die übrigen Aufrufe nehmen denselben Vorgang auf oder melden «ungültig» |
| Verschiedene Codes | beide führen denselben Vorgang aus, jeder Schritt darf mehrfach laufen |
| Neue App während des Einlösens | bleibt, `faktor_neu` |
| Neue Codes während des Einlösens | der neue Satz bleibt; ein offener Vorgang mit altem Code lässt sich nicht mehr aufnehmen |
| Einlösen während des Erstellens | keine Codes, `kein_faktor` |
| Zwei Sitzungen lösen zugleich ein | beide können die andere beenden; dann neu anmelden |

Grenzen:

- Wer das Passwort und einen in den letzten 24 Stunden benutzten Code kennt, kann einen **unterbrochenen** Vorgang fortsetzen. Nach einem abgeschlossenen geht das nicht mehr. Neue Codes beenden die Frist sofort.
- «Vor dem Entwerten» vergleicht die Uhr des Auth-Servers mit der Uhr der Datenbank. Weichen sie ab, verschiebt sich die Grenze um diese Zeit.
- Zwischen dem Abmelden und dem Entfernen kann sich jemand mit dem Passwort neu anmelden. Danach schützt ohnehin nur das Passwort, bis 2FA neu eingerichtet ist.
- Zwei offene Tabs nacheinander: Der zuletzt erstellte Satz gilt, auch wenn der erste noch angezeigt wird.

**Architekturkorrektur zur TL-Prüfung:** Die Datenbank merkt sich mit `eingeloest_um` den Beginn eines Vorgangs, und `mfa_wiederherstellung_einloesen` gibt ihn 24 Stunden lang zurück. Verworfen sind: direkt in `auth.*` schreiben (wäre atomar, wird von Supabase aber nicht unterstützt), Code erst nach dem Entfernen entwerten (dann gälte er bei gleichzeitigen Aufrufen mehrfach) und ein Hintergrundauftrag (braucht neue Infrastruktur und den Dienstschlüssel ohne anwesenden Nutzer).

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
- Solange die Durchsetzung nicht freigegeben ist, umgeht ein Neuladen oder ein direkter Seitenaufruf statt der 2FA-Bestätigung die Prüfung. Das gilt nach jeder Anmeldeart. Die Administration ist davon nicht betroffen.
- Wer das Passwort kennt, kann das Versuchslimit aufbrauchen und das Einlösen um 15 Minuten verzögern.
- Admin-Konten können ebenfalls Codes nutzen. Danach haben sie keinen Admin-Zugang, bis 2FA neu eingerichtet ist.
- `DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` sind wegen paralleler PRs nicht nachgeführt. Die Entscheidung steht bis dahin hier.
