# 2FA: Sicherheits-Evidence-Matrix

Stand: 24. Dezember 2026. Zu PR #1376, TL-Punkte B03, B02-R1 und B03-R1. Selbstbericht des Implementierers, kein unabhängiger PASS.

Alle Nachweise stammen aus isolierten Umgebungen mit synthetischen Konten. Keine Prüfung lief gegen eine gehostete Datenbank.

**Ebene** sagt, wer die Garantie gibt: **App** (Next-Server), **DB** (PostgreSQL), **Auth** (Supabase Auth). Eine App-Garantie gilt nicht für jemanden, der an der App vorbei direkt mit Supabase spricht.

**Nachweis:**

- `N` `lib/auth/wiederherstellung-native.test.ts`, echtes PostgreSQL 16
- `W` `lib/auth/wiederherstellung.test.ts`
- `R` `lib/auth/mfa-rollout.test.ts`
- `P` `lib/auth/proxy-aal2.test.ts`, echter Proxy gegen lokalen Auth-Server
- `S` `lib/auth/sitzung-aal.test.ts`
- `B` `lib/auth/zwei-faktor-ablauf-browser.test.ts`, echter Browser
- `A` `lib/auth/aal2-abdeckung.test.ts`, ruft die Lesewege auf und prüft jede Datei, die eine Sitzung öffnet
- `C` `lib/auth/callback-abschluss.test.ts`
- `E` lokaler Durchlauf mit GoTrue v2.200.0, PostgREST, PostgreSQL 16 und Production-Build. 133 Prüfungen, alle bestanden, davon 34 zu B02-R1 und B03-R1. **Nicht im Repository und nicht in der CI.**

## 1. Wiederherstellungscodes

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| 10 Codes, je 80 Bit Zufall | App | W | – |
| Gespeichert wird nur scrypt mit Salz je Satz | App; DB erzwingt die Form des Hashes | W, N, E | Die DB kann nicht prüfen, ob ein Hash aus einem guten Code stammt |
| Der Klartext erscheint genau einmal | App | W, B, E | Was der Nutzer danach damit macht |
| Erstellen nur mit AAL2 und TOTP-Bestätigung der letzten 10 Minuten | App (Zeitpunkt aus dem Token des Auth-Servers) | W, E | Die RPC selbst prüft das nicht; nur `service_role` darf sie aufrufen |
| Jeder Code wird genau einmal entwertet | DB (eine Anweisung prüft und entwertet) | N, E | Derselbe Code kann seinen eigenen, unterbrochenen Vorgang 24 Stunden lang fortsetzen, siehe Abschnitt 7 |
| Ein neuer Satz entwertet den alten | DB | N | – |
| Höchstens 10 Versuche in 15 Minuten je Konto, gezählt vor dem Hash | DB zählt, App fragt vorher | N, W, E | Wer das Passwort kennt, kann das Einlösen so verzögern |
| Falsch, fehlend und veraltet sehen gleich aus | App | W | Antwortzeiten sind nicht gemessen; ohne Satz entfällt der Hash. Voraussetzung ist eine Anmeldung mit Passwort |
| Codes gelten nur mit einem Faktor, der beim Erstellen da war | App | W | – |

## 2. Passwort-Reset

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| Ein Reset-Link allein ändert bei aktiver 2FA kein Passwort | **Auth** (`insufficient_aal`), App fragt vorher | E, B | – |
| Mit TOTP gilt das neue Passwort und 2FA bleibt an | Auth | E, B | – |
| Mit einem Code gilt das neue Passwort und 2FA ist danach aus | App und Auth | E, B | Danach schützt nur das Passwort, bis 2FA neu eingerichtet ist |
| Abbrechen beendet die Reset-Sitzung | App | B | – |
| Ist der Stand nicht lesbar, erscheint kein Formular | App | B | – |
| Ohne 2FA unverändert | App | B, E | – |

## 3. Sitzungslebenszyklus

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| «Abbrechen» beendet die Sitzung im Browser und auf dem Server: Anmeldung, 2FA-Seite, Passwort-Reset und Administration | App löst aus, Auth beendet | B, E | Wer neu lädt statt abzubrechen, behält die AAL1-Sitzung. Bis zur Freigabe öffnet sie Kundenseiten |
| Nach Google, Apple oder E-Mail-Link kommt zuerst der zweite Faktor | App (Schritt im Browser, keine Sperre) | B, C, E (E-Mail-Link) | Google und Apple selbst sind nicht geprüft, sie nutzen dieselbe Rückkehrseite. Gesperrt ist der direkte Aufruf erst mit der Freigabe |
| Scheitert die Abmeldung, wird das gesagt | App | B | Bis zur Wiederholung bleibt die Sitzung offen |
| Einlösen beendet zuerst **bestätigt** alle anderen Sitzungen, dann entfernt es Faktoren | App ordnet, Auth beendet | W, E | Bricht es dazwischen ab, bleibt 2FA an. Die Bibliotheksfunktion `signOut` meldete 401, 403 und 404 als Erfolg; die App ruft deshalb die Admin-Schnittstelle auf |
| Eine TOTP-Bestätigung beendet andere AAL1-Sitzungen des Kontos | Auth | E | Verhalten von GoTrue v2.200.0 |
| Ein erneuertes Token geht mit der Umleitung an den Browser | App | P | – |
| Keine Umleitungsschleife | App | P, E | – |
| Abgemeldetes Token | Auth lehnt es ab | E | **PostgREST nimmt es bis zum Ablauf weiter an** (gemessen: 200). Das gilt schon heute und unabhängig von diesem PR |

## 4. Rollen und AAL2

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| Admin braucht immer AAL2, in jedem Rollout-Zustand | App (`admin-guard.ts`) **und** DB (`aktuelles_admin_aal2()`) | R, P, bestehende `admin-aal*`-Tests; beide Dateien und alle Migrationen unverändert | – |
| Konto mit 2FA kommt mit AAL1 nicht auf `/account`, `/reisen`, `/planen`, in Aktionen und Export | **nur App**, nur mit Freigabe | P, S, A, E | **Direkter REST-Zugriff mit AAL1 bleibt möglich.** Genauer Umfang in Abschnitt 9 |
| Jeder Server-Leseweg prüft auch ohne Proxy davor und meldet einen Fehler statt einer leeren Liste | App, nur mit Freigabe | A | – |
| Eine neue Datei mit Sitzung und ohne Prüfung fällt auf | App (Test) | A | Ausnahmen stehen mit Grund in einer Liste. Der Test liest Quelltext und beweist nicht, dass jeder Pfad einer Datei prüft |
| Behauptungen im Cookie zählen nicht | App (Faktoren aus `getUser()`) | P, S | – |
| Unlesbarer Stand ist nie Zugang | App | S, P | – |
| Konten ohne 2FA unverändert | App | P, E | – |
| Gäste unverändert, auch bei Störung | App | P, E | – |
| Admin-Konten können Codes einlösen | App | – | Danach kein Admin-Zugang, bis 2FA neu eingerichtet ist |
| Anzeigesprache speichern verlangt den zweiten Faktor | App, nur mit Freigabe | A | Lesen bleibt offen, die Anmeldeseite braucht die Sprache. Direkt am Auth-Server lässt sich `user_metadata` mit AAL1 weiter ändern (gemessen: 200) |

## 5. SQL- und RLS-Berechtigungen

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| Kein direkter Zugriff auf die Tabellen für `anon`, `authenticated`, `service_role` | DB (Schema- und Tabellenrechte, RLS ohne Policy) | N | Der Eigentümer sieht Hashes und Salze |
| Besucher können keine der sechs Wiederherstellungs-RPCs aufrufen | DB | N, E | – |
| Die siebte, `mfa_aal2_durchsetzung`, darf nur `anon` aufrufen. Sie nennt den Stand der Freigabe, keine Kennung, Zahl oder Person | DB | N | Jeder kann erfahren, ob die Durchsetzung gilt |
| Die App kann keine Freigabe erteilen, ändern oder löschen | DB | N | – |
| `SECURITY DEFINER` nur mit leerem `search_path` | DB | N | – |
| Eine Abweichung an Schema, Tabellen, Spalten, Bedingungen, Rechten, Eigentümer oder Funktionsform fällt auf | DB meldet, App sperrt Codes | N (19 Abweichungen), R, E | Funktionsrümpfe sind nicht geprüft |
| Welches Konto gemeint ist, kommt nie aus der Anfrage | **nur App** | E | Wer den Dienstschlüssel hat, kann jedes Konto angeben |
| Bestehende Tabellen, Policies und Rollen bleiben unberührt | DB | `install.sql` legt nur eigene Objekte an | – |

## 6. Datenschutz und Geheimnisschutz

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| Kein Klartext-Code in der DB | App | E, W | – |
| Kein Klartext-Code in App-, Auth-, REST- und DB-Protokoll | App | E, W (Quelltext) | Protokolle des Hosters sind nicht geprüft |
| Vor dem zweiten Faktor keine Angabe zur Zahl der Codes | App | W, E | – |
| Antworten sind `no-store`; fremde Herkunft wird abgelehnt | App | W, E | – |
| Dienstschlüssel nur auf dem Server | App (`server-only`) | Build | – |
| `bestand.sql`, `rollout-bereitschaft.sql` und Freigabe enthalten nur Zahlen | DB | N | – |
| Kontolöschung löscht die Codes mit | DB (Kaskade) | N | – |

Gespeichert werden je Konto: Salz, Hashes, Erstellzeit, Versuchszähler und Zeitpunkt der Einlösung.

## 7. Parallelität und atomare Zustandsänderungen

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| 8 gleichzeitige Einlösungen desselben Codes: genau eine entwertet, alle nennen denselben Beginn | DB (Zeilensperre) | N; über HTTP mit 5: E | – |
| 12 gleichzeitige Versuche: genau 10 zugelassen | DB | N | – |
| Gleichzeitig erstellte Sätze: genau einer bekommt Codes, und die gelten | DB | N, W, E | Zwei offene Tabs nacheinander: Nur der zuletzt erstellte Satz gilt |
| Verspätetes Löschen trifft nie einen neueren Satz | DB | N, W | – |
| Acht gleichzeitige Freigaben ergeben eine | DB (eindeutiger Index) | N | – |
| Installation und Rückbau ganz oder gar nicht | DB (eine Transaktion) | N (Rückbau mit fremder Abhängigkeit) | – |
| Einlösen, Abmelden und Entfernen sind **nicht** gemeinsam atomar | zwei Systeme | – | Keine Zusage. Stattdessen gelten die nächsten vier Zeilen |
| Jeder Schritt scheitert einmal oder seine Antwort geht verloren: kein falscher Erfolg, derselbe Code führt zu Ende | App und DB | W (jeder Schritt davor und danach), E (12 Fälle mit echtem Auth-Server) | 24 Stunden |
| Erfolg erst nach neuem Lesen beim Auth-Server | App | W, E | – |
| Nie fällt ein Faktor, solange eine andere Sitzung nicht bestätigt beendet ist | App | W, E | Eine neue Anmeldung dazwischen ist möglich |
| Eine danach eingerichtete App wird nie entfernt | App (Zeitvergleich) | W, B | Uhren von Auth-Server und DB |
| Zählen und Freigeben | DB | N | Ein Konto, das genau dazwischen 2FA einrichtet, ist nicht mitgezählt |
| Viele Anfragen zugleich ergeben eine Vertragsabfrage | App | R | Je Serverinstanz und Bündel eine |

## 8. Installations- und Rücknahmevertrag

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| Umgebungsvariablen allein schalten nichts ein | App | R, P, E | Eine eingetragene Kennung ohne Freigabe hält die Pflicht, weil sie als Spur eines Datenverlusts gilt |
| Installieren allein gibt nichts frei | DB | N, E | – |
| Freigabe nur bei fehlerfreier Installation und erlaubtem Rest | DB | N, E | Die erlaubte Zahl gibt ein Mensch ein |
| Zweiter Installationslauf behält Codes und Freigabe | DB | N | – |
| Freigabe und Widerruf wirken ohne Deploy in rund 30 Sekunden | App | R, E | Bis dahin gilt der alte Stand |
| Störung oder falscher Schlüssel hebt die Pflicht nicht auf | App | R, P, E | Wer die App verloren hat, wartet so lange. Gilt auch vor der Freigabe und nach einem Widerruf |
| Fehlende, geleerte oder vertippte Variablen heben sie nicht auf | App | R, P, E | – |
| Gelöschte Zeile, fehlende Tabelle, Funktion oder ältere Sicherung heben sie nicht auf | App (Kennung in der Umgebung) und DB | R, P, N, E | Nur mit eingetragener Kennung. Zwischen `freigabe.sql` und diesem Deploy gibt es nur ein Gedächtnis |
| Ein Widerruf ist von jedem Ausfall unterscheidbar | DB (Zeitpunkt in der Zeile, nie löschen) | N, R, E | Wer Eigentümer ist, kann ihn fälschen |
| Bestätigte Sitzungen und TOTP überstehen die Störung | App und Auth | P, E | Hängt die Datenbank ganz, sind auch die Reisedaten nicht lesbar |
| Rückbau verlangt zuerst den Widerruf und lässt nichts zurück | DB | N | Codes sind danach ungültig |

## 9. Genaue Restgrenze: Supabase direkt mit AAL1

Wer E-Mail und Passwort eines Kontos mit 2FA kennt, holt sich beim Auth-Server ein AAL1-Token und spricht PostgREST ohne Jetnity-Server an. Kein Code in diesem Repository kann das verhindern. Es braucht eine Datenbank-Migration.

Grundlage ist das Schema aus den Migrationen in `supabase/migrations/`, lokal angewendet und aus `pg_policies` und den Funktionsrechten gelesen. Die gehostete Datenbank wurde nicht abgefragt.

**Lesbar mit AAL1, nur eigene Zeilen (16 Tabellen, gemessen: alle 200).** Die Policies vergleichen `user_id` mit `auth.uid()` und fragen nicht nach `aal`:

- Konto: `profiles`, `account_travellers`, `account_traveller_citizenships`, `account_traveller_documents`, `account_visits`, `saved_offers`
- Reise: `trips`, `trip_stages`, `trip_days`, `trip_items`, `trip_travellers`, `trip_traveller_citizenships`, `trip_traveller_documents`, `trip_readiness_items`, `trip_item_commercial_provenance`, `trip_item_flight_event_provenance`

**Schreibbar mit AAL1:** dieselben Tabellen ausser `account_visits` und den beiden `…_provenance` (gemessen an `account_travellers`: 201).

**RPCs mit AAL1:**

- `SECURITY DEFINER`, umgehen RLS und brauchen eine eigene Prüfung: `account_visit_bestaetigen` (gemessen: 200), `account_visit_aendern`, `account_visit_widerrufen`, `official_truth_application_pilot_run_v1`.
- `SECURITY INVOKER`, wären durch neue Policies mitgeschützt: `reise_anlegen`, `reise_aendern`, `party_schreiben`, `party_loeschen`, `trip_regulatory_context_save_v1`.

**Nicht betroffen:**

- Fremde Konten: 0 Zeilen (gemessen).
- Administration: Die Datenbank verlangt dort selbst AAL2. Ein Owner mit AAL1 sieht 0 fremde Profile und keine Kennzahlen, mit AAL2 beides (lokal gemessen). Laut `docs/AUTH.md` ist diese Regel auch in Production angewendet; das wurde hier nicht erneut geprüft.
- Passwort und E-Mail ändern: Der Auth-Server lehnt mit `insufficient_aal` ab (gemessen).
- Öffentliche Referenzdaten: `airports`, `places`.

**Was die spätere Migration leisten muss** (eigener Block mit PO-Freigabe, hier bewusst kein SQL):

1. Je Tabelle eine `RESTRICTIVE` Policy für `authenticated`: Zugriff nur mit `aal2` im Token oder ohne bestätigten Faktor in `auth.mfa_factors`. Für `authenticated` ist diese Tabelle nicht lesbar, darum braucht es eine kleine geprüfte Hilfsfunktion.
2. Dieselbe Prüfung in den vier `SECURITY DEFINER`-RPCs.
3. Abnahme: AAL1 mit 2FA ergibt 0 Zeilen und abgelehnte Schreibzugriffe; AAL2, Konten ohne 2FA und Gäste bleiben unverändert.
4. Erst nach den Wiederherstellungscodes, aus demselben Grund wie die Freigabe.

Auch danach gilt ein Token nach der Abmeldung bis zu seinem Ablauf weiter (gemessen: 200). Das verkürzt nur eine kürzere Token-Laufzeit oder eine Sitzungsprüfung in der Datenbank.

## Zusammengefasst

- **Von der Datenbank garantiert:** Zugriffsrechte, Einmaligkeit, Versuchslimit, höchstens ein Satz je Konto, Freigabe und Widerruf nur durch den Eigentümer.
- **Vom Auth-Server garantiert:** kein neues Passwort und kein Entfernen eines Faktors mit AAL1, Ende von Sitzungen.
- **Nur von der App garantiert:** 2FA-Pflicht für Kunden, frische TOTP-Bestätigung beim Erstellen, Zuordnung zum Konto.

Die wichtigste offene Grenze bleibt der direkte REST-Zugriff mit AAL1 (Abschnitt 9). Dieser PR schliesst sie nicht.
