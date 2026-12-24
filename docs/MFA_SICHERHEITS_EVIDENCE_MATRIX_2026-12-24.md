# 2FA: Sicherheits-Evidence-Matrix

Stand: 24. Dezember 2026. Zu PR #1376, TL-Punkt B03. Selbstbericht des Implementierers, kein unabhängiger PASS.

Alle Nachweise stammen aus isolierten Umgebungen mit synthetischen Konten. Keine Prüfung lief gegen eine gehostete Datenbank.

**Ebene** sagt, wer die Garantie gibt: **App** (Next-Server), **DB** (PostgreSQL), **Auth** (Supabase Auth). Eine App-Garantie gilt nicht für jemanden, der an der App vorbei direkt mit Supabase spricht.

**Nachweis:**

- `N` `lib/auth/wiederherstellung-native.test.ts`, echtes PostgreSQL 16
- `W` `lib/auth/wiederherstellung.test.ts`
- `R` `lib/auth/mfa-rollout.test.ts`
- `P` `lib/auth/proxy-aal2.test.ts`, echter Proxy gegen lokalen Auth-Server
- `S` `lib/auth/sitzung-aal.test.ts`
- `B` `lib/auth/zwei-faktor-ablauf-browser.test.ts`, echter Browser
- `E` lokaler Durchlauf mit GoTrue v2.200.0, PostgREST, PostgreSQL 16 und Production-Build. 85 Prüfungen, alle bestanden. **Nicht im Repository und nicht in der CI.**

## 1. Wiederherstellungscodes

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| 10 Codes, je 80 Bit Zufall | App | W | – |
| Gespeichert wird nur scrypt mit Salz je Satz | App; DB erzwingt die Form des Hashes | W, N, E | Die DB kann nicht prüfen, ob ein Hash aus einem guten Code stammt |
| Der Klartext erscheint genau einmal | App | W, B, E | Was der Nutzer danach damit macht |
| Erstellen nur mit AAL2 und TOTP-Bestätigung der letzten 10 Minuten | App (Zeitpunkt aus dem Token des Auth-Servers) | W, E | Die RPC selbst prüft das nicht; nur `service_role` darf sie aufrufen |
| Jeder Code gilt einmal | DB (eine Anweisung prüft und entwertet) | N, E | – |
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
| «Abbrechen» beendet die Sitzung im Browser und auf dem Server | App löst aus, Auth beendet | B, E | – |
| Scheitert die Abmeldung, wird das gesagt | App | B | Bis zur Wiederholung bleibt die Sitzung offen |
| Einlösen beendet zuerst alle anderen Sitzungen, dann entfernt es Faktoren | App ordnet, Auth beendet | W, E | Bricht es dazwischen ab, bleibt 2FA an |
| Eine TOTP-Bestätigung beendet andere AAL1-Sitzungen des Kontos | Auth | E | Verhalten von GoTrue v2.200.0 |
| Ein erneuertes Token geht mit der Umleitung an den Browser | App | P | – |
| Keine Umleitungsschleife | App | P, E | – |
| Abgemeldetes Token | Auth lehnt es ab | E | **PostgREST nimmt es bis zum Ablauf weiter an** (gemessen: 200). Das gilt schon heute und unabhängig von diesem PR |

## 4. Rollen und AAL2

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| Admin braucht immer AAL2, in jedem Rollout-Zustand | App (`admin-guard.ts`) **und** DB (`aktuelles_admin_aal2()`) | R, P, bestehende `admin-aal*`-Tests; beide Dateien und alle Migrationen unverändert | – |
| Konto mit 2FA kommt mit AAL1 nicht auf `/account`, `/reisen`, `/planen`, in Aktionen und Export | **nur App**, nur mit Freigabe | P, S, E | **Direkter REST-Zugriff mit AAL1 bleibt möglich.** RLS prüft bei Kunden Eigentum, nicht `aal`. Eigener Block mit PO-Freigabe |
| Behauptungen im Cookie zählen nicht | App (Faktoren aus `getUser()`) | P, S | – |
| Unlesbarer Stand ist nie Zugang | App | S, P | – |
| Konten ohne 2FA unverändert | App | P, E | – |
| Gäste unverändert, auch bei Störung | App | P, E | – |
| Admin-Konten können Codes einlösen | App | – | Danach kein Admin-Zugang, bis 2FA neu eingerichtet ist |
| Anzeigesprache | – | – | Prüft den zweiten Faktor nicht selbst |

## 5. SQL- und RLS-Berechtigungen

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| Kein direkter Zugriff auf die Tabellen für `anon`, `authenticated`, `service_role` | DB (Schema- und Tabellenrechte, RLS ohne Policy) | N | Der Eigentümer sieht Hashes und Salze |
| Besucher können keine der sechs RPCs aufrufen | DB | N, E | – |
| Die App kann keine Freigabe erteilen, ändern oder löschen | DB | N | – |
| `SECURITY DEFINER` nur mit leerem `search_path` | DB | N | – |
| Eine Abweichung an Schema, Tabellen, Spalten, Bedingungen, Rechten, Eigentümer oder Funktionsform fällt auf | DB meldet, App sperrt Codes | N (16 Abweichungen), R, E | Funktionsrümpfe sind nicht geprüft |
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
| 8 gleichzeitige Einlösungen desselben Codes: genau eine gilt | DB (Zeilensperre) | N; über HTTP mit 5: E | – |
| 12 gleichzeitige Versuche: genau 10 zugelassen | DB | N | – |
| Gleichzeitig erstellte Sätze: am Ende genau einer | DB | N | Zwei offene Tabs: Nur der zuletzt erstellte Satz gilt |
| Installation und Rückbau ganz oder gar nicht | DB (eine Transaktion) | N (Rückbau mit fremder Abhängigkeit) | – |
| Einlösen und Entfernen des Faktors sind **nicht** gemeinsam atomar | zwei Systeme | W | Bricht es dazwischen ab, ist der Code verbraucht, 2FA bleibt an, der nächste Code funktioniert |
| Zählen und Freigeben | DB | N | Ein Konto, das genau dazwischen 2FA einrichtet, ist nicht mitgezählt |
| Viele Anfragen zugleich ergeben eine Vertragsabfrage | App | R | Je Serverinstanz und Bündel eine |

## 8. Installations- und Rücknahmevertrag

| Garantie | Ebene | Nachweis | Grenze |
|---|---|---|---|
| Schalter allein bewirken nichts | App | R, P, E | – |
| Installieren allein gibt nichts frei | DB | N, E | – |
| Freigabe nur bei fehlerfreier Installation und erlaubtem Rest | DB | N, E | Die erlaubte Zahl gibt ein Mensch ein |
| Freigabe gilt nur für ihre Vertragsfassung | DB | N | – |
| Zweiter Installationslauf behält Codes und Freigabe | DB | N | – |
| Freigabe und Widerruf wirken ohne Deploy in rund 30 Sekunden | App | R, E | Bis dahin gilt der alte Stand |
| Störung oder falscher Schlüssel hebt die Pflicht nicht auf | App | R, P, E | Wer die App verloren hat, wartet so lange. Gilt mit gesetztem Schalter auch vor der Freigabe |
| Bestätigte Sitzungen und TOTP überstehen die Störung | App und Auth | P, E | Hängt die Datenbank ganz, sind auch die Reisedaten nicht lesbar |
| Rückbau verlangt zuerst den Widerruf und lässt nichts zurück | DB | N | Codes sind danach ungültig |
| Fehlt der Dienstschlüssel oder ein Schalter, gilt keine Pflicht | App | R | Wer die Umgebung ändern kann, kann die Pflicht ausschalten |

## Zusammengefasst

- **Von der Datenbank garantiert:** Zugriffsrechte, Einmaligkeit, Versuchslimit, höchstens ein Satz je Konto, Freigabe nur durch den Eigentümer.
- **Vom Auth-Server garantiert:** kein neues Passwort und kein Entfernen eines Faktors mit AAL1, Ende von Sitzungen.
- **Nur von der App garantiert:** 2FA-Pflicht für Kunden, frische TOTP-Bestätigung beim Erstellen, Zuordnung zum Konto.

Die wichtigste offene Grenze bleibt der direkte REST-Zugriff mit AAL1. Dieser PR schliesst sie nicht.
