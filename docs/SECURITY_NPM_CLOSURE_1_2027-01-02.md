# SECURITY-NPM-AUDIT-MAIN-1 – Abschluss der Integration

**Stand 02.01.2027.** Lokal, nicht gepusht. Diese Datei beschreibt den Inhalt des Kandidaten. Die Prüfergebnisse auf dem endgültigen Head stehen im mitgelieferten Nachweispaket, weil ein Commit seinen eigenen Hash nicht nennen kann.

## Ausgangslage

| | |
|---|---|
| Main | `63c5b1d335692aaa9e5641605fd948bafa1a3df7` |
| Übernommener Head | `b3fcc565ecddcb359976d625ee0bb14c4f608f20` |
| Korrektur | `a85f189fc575d670a6bbd361b252373315a9afeb` |

Die Merge-Struktur des übernommenen Stands bleibt erhalten. Es gab keinen Rebase und keinen Squash.

## Korrektur der zwei Kaltimporte

`lib/abo/abo-stand.ts` und `lib/trips/abschnittsunterlagen.ts` haben Textgrenzen, luden `lib/validierung/zod-grundlage.ts` aber nicht selbst. Einzeln importiert zählten sie Emojis einfach statt doppelt und liessen so längere Texte durch. Beide laden das Modul jetzt direkt.

Die Ausnahmeliste im Vertragstest ist entfallen. Zwei neue Tests importieren beide Dateien in einem frischen Prozess; gegen die alten Fassungen schlagen sie fehl. Zwei exakte Bindungen in den Stripe-Tests folgen den neuen Dateien. Historische Nachweise sind unverändert.

## Native Prüfungen

| Prüfung | Ergebnis |
|---|---|
| Atomic Update, PostgreSQL 16.16, unveränderter Originaltest | Bestanden in 1033 s von 1200 s, Bereinigung vollständig bestätigt |
| HRS1, PostgreSQL 17.12, unveränderter Originaltest | N01 bis N09 bestanden, N10 scheitert lokal an der Grenze von 750 ms, N11 und N12 werden nicht erreicht |

HRS1 scheitert auf derselben Maschine auch mit unverändertem `main`:

| Lauf | Kandidat | `main` |
|---|---|---|
| 1 | N10 nach 855 ms | N10 nach 854 ms |
| 2 | N04 nach 752 ms | N10 nach 754 ms |

Das ist also die Geschwindigkeit dieser Maschine und keine nachgewiesene Folge der Korrektur. Die Grenze von 750 ms ist unverändert. N10 bis N12 sind damit **nicht bestanden**, sondern offen.

Dieselbe Lage zeigt der PostgreSQL-17-Test zu den Kundeninformationen (`official-truth-customer-information-migration.test.ts`). Er hat feste Grenzen von fünf Sekunden, und die Schritte dauern hier 4,6 bis 6,1 Sekunden. Je nach Lauf scheitern andere Teile:

| Umfang | Kandidat | `main` |
|---|---|---|
| Vollständige Datei, allein gelaufen | 30 von 35 bestanden | 32 von 35 bestanden |
| Gruppe «complete factory claim», abwechselnd je dreimal | 1 von 3 Läufen bestanden | 0 von 3 Läufen bestanden |

Auch dieser Test ist offen, bis er auf einer schnelleren Umgebung besteht. Eine Regression belegen die Läufe nicht, sie schliessen sie aber auch nicht aus.

## Vorbereiteter Draft-CI-Weg

Braucht einen eigenen Entscheid des Technical Lead. Nichts davon ist ausgeführt.

1. Den freigegebenen Head einmal normal auf `claude/security-npm-closure-20270102` pushen.
2. Einen Draft-PR gegen `main` öffnen. Erst der PR startet die CI, ein Push allein nicht.
3. Im Job «Hosted V3 — native PostgreSQL 17 (main)» N10 bis N12 und die Kundeninformationen auswerten, dazu alle übrigen Jobs.
4. Bei Rot stoppen und melden. Kein Rerun ohne Entscheid.

**Nebenwirkung:** Push und PR lösen nach bisherigem Verhalten automatisch eine Vercel Preview aus.

**Grenze des Nachweises:** In GitHub Actions gelten für künstliche HRS1-Daten 2000 ms statt 750 ms. Eine grüne CI bestätigt Ablauf und Rechte, aber nicht die Antwortzeit in Production.

## Entscheid offen: Grösse der Modellantwort

Die Antwortgrenze `cac0dc3d` ist nicht enthalten. Der Ergänzungsauftrag an die vorherige Integration erlaubte sie, die spätere Klarstellung P nennt sie weder als erlaubt noch als verboten, und im verbindlichen Ausgangsstand fehlt sie. Der betroffene Weg ist abgeschaltet. Vor einer Modellaktivierung gehört sie dazu.

Kostenreservierung, deren Ergänzungen, der separate Schutzbindungspatch und die separate Eingabegrenze sind gemäss Klarstellung P nicht enthalten.

## Verbleibende Risiken

- HRS1 N10 bis N12, die Kundeninformationen auf PostgreSQL 17 und die gesamte GitHub-CI sind für diesen Stand offen.
- Die [30 Abnahmefälle](REISEPLAN_RELEASE_ABNAHMEFAELLE_2027-01-02.md) sind auf echten Geräten offen. 21 davon sind lokal ganz oder teilweise vorgeprüft, 9 brauchen die Preview.
- Atomic Update lag lokal mit 1033 s nahe an der Grenze von 1200 s.

Datenbank, Anmeldung, Zugriffsregeln, Umgebungsvariablen, CMP, Anbieter, Flugsuche und laufende Kosten sind unverändert.
