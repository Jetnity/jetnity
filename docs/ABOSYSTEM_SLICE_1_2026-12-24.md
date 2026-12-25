# Abo-System, Slice 1: Testkontingent und Abo-Berechtigung

Stand: 24. Dezember 2026. Auftrag: TL-Entwicklungsauftrag Update 13. Zustand: **`PREPARED_DISABLED`**. Nichts ist installiert, freigegeben oder an einen Zahlungsanbieter angebunden. Laufende Kosten: CHF 0.

`DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` sind auf Anweisung nicht geändert. Die Entscheidungen dieses Slices stehen deshalb hier und müssen nach der Abnahme dort nachgetragen werden.

## Bestand

| Was | Stand vor diesem Slice | Verwendung hier |
|---|---|---|
| `public.model_usage` mit `modell_kontingent_beanspruchen()` | Eine Zeile je **Modellaufruf**, pseudonym, mit Kosten. Grenzen: 4 je Stunde und 8 je Tag und Kennung, 38 je Tag gesamt, USD 3 je Tag. | Unverändert. Bleibt die einzige Wahrheit über Aufrufe und Kosten und wird in derselben Transaktion mitgebucht. |
| `lib/modell/kontingent.ts` | Einziger Weg aller drei KI-Funktionen zum bezahlten Aufruf. | Einzige Anbindungsstelle. |
| `public.payments`, `public.refunds` | Beträge und Status, nicht mit einem Konto verknüpft. Anzeige im Admin. | Unverändert. Bleiben die Wahrheit über Zahlungen. |
| `public.stripe_webhooks` | Nur Kennung, Typ und Zeit eines Ereignisses. Kein Empfänger im Code. | Unverändert. |
| Abo-Berechtigung, Testkontingent | Gab es nicht. | Neu. |

## Datenmodell

Kandidat: `scripts/db/abo-ki-kontingent-1/`. Drei Tabellen in `abo_private`, ohne Recht für Besucher, Konten oder `service_role`:

- **`ki_regel`**, eine Zeile: `gratis_anfragen` (Vorgabe 5, erlaubt 0 bis 100) und `freigegeben` (Vorgabe nein). Die Zahl steht nur hier, nicht im Code.
- **`abos`**, eine Zeile je Abo beim Anbieter: Konto, Status, Zeitraum, Zeitpunkt der Meldung. Kein Betrag und kein Tarif.
- **`ki_verbrauch`**, eine Zeile je **Anfrage eines Menschen**: Konto, Funktion, Fingerabdruck, Grundlage (`gratis` oder `abo`), Zahl der Modellaufrufe. Kein Wortlaut. Nur die Zahl der Modellaufrufe läuft weiter; alles andere ist mit der Buchung bestätigt und ändert sich nie.

`ki_verbrauch` und `model_usage` zählen Verschiedenes und sind nicht verknüpft. `model_usage` ist absichtlich pseudonym; eine Verknüpfung würde jede Kostenzeile einem Konto zuordnen.

## Regeln

1. KI verlangt ein bestehendes, nicht anonymes Konto. Das gilt auch für das Testkontingent.
2. Mit gültigem Abo zählt die Anfrage auf das Abo und schont das Testkontingent. Gültig heisst: Status `aktiv` oder `gekuendigt` **und** innerhalb des Zeitraums.
3. Ohne Abo zählt das Testkontingent. Es gilt je Konto auf Lebenszeit und setzt sich nie zurück. Danach: Abo erforderlich.
4. Ist der Abo-Stand `unklar` und kein anderes Abo gültig, lautet die Antwort Nein. Das Testkontingent wird dabei nicht angetastet.
5. `zahlung_offen` gibt nichts frei. Eine Kulanzfrist wäre ein Produktentscheid.
6. Dieselbe Anfrage desselben Kontos innerhalb von 15 Minuten zählt einmal, bei höchstens sechs Modellaufrufen. Das spart die zweite Buchung, nie die Prüfung (siehe Zustandsvertrag). Es deckt Doppelklick, Neuversuch, den Wechsel auf ein zweites Modell und eine Korrektur ab. Nach einer Änderung an der Reise ist dieselbe Frage eine neue Anfrage.
7. Lehnt die Kostenschranke ab, wird auch der Verbrauch zurückgenommen. Ein **fehlgeschlagener** Modellaufruf bleibt verbraucht, wie bisher in der Kostenschranke. Ein erlaubter Neuversuch in 15 Minuten kostet nichts zusätzlich.
8. Fehlende Funktion, fehlendes Recht, Ausfall, unbekannte Antwort oder ein Tippfehler im Schalter bedeuten Nein.

Selbst planen, entdecken und stöbern prüft nichts davon. Nur `lib/modell/kontingent.ts` lädt die Prüfung, und nur die drei KI-Wege rufen diese Datei auf. Ein Test hält das fest.

## Zustandsvertrag

`public.ki_anfrage_beanspruchen()` entscheidet vor **jedem** Modellaufruf neu, nach dem Stand in diesem Augenblick. Eine frühere Zusage zählt nicht. Es gilt die erste zutreffende Zeile:

| Stand jetzt | Neue Anfrage | Wiederholung innerhalb von 15 Minuten |
|---|---|---|
| nicht freigegeben | `NICHT_FREIGEGEBEN` | `NICHT_FREIGEGEBEN` |
| kein bestehendes, nicht anonymes Konto | `KONTO_ERFORDERLICH` | `KONTO_ERFORDERLICH` |
| Abo gültig | erlaubt, gebucht auf `abo` | erlaubt, keine Buchung |
| kein gültiges Abo, ein Stand `unklar` | `ABO_UNKLAR` | `ABO_UNKLAR` |
| Testkontingent reicht | erlaubt, gebucht auf `gratis` | erlaubt, keine Buchung |
| sonst | `ABO_ERFORDERLICH` | `ABO_ERFORDERLICH` |

Danach gelten für jede Zusage noch zwei Grenzen: höchstens sechs Modellaufrufe je Anfrage in 15 Minuten (`WIEDERHOLUNG_ERSCHOEPFT`) und die unveränderte Kostenschranke. Jedes Nein lässt Verbrauch und Kosten, wie sie sind.

- **Das Testkontingent reicht**, wenn der Verbrauch einschliesslich dieser Anfrage nicht über der jetzigen Zahl liegt. Die letzte freie Anfrage darf deshalb zu Ende laufen. Bei 0 läuft keine mehr weiter. Bei einer Senkung von 5 auf 2 gilt dasselbe für Konten, die schon drei verbraucht haben.
- **Kostenlos begonnen, jetzt Abo:** Die Anfrage läuft auf dem Abo weiter. Die Buchung bleibt `gratis`.
- **Auf dem Abo begonnen, Abo jetzt beendet:** Das ist keine Wiederholung mehr, sondern eine neue Anfrage auf das Testkontingent. Sonst liefe sie unbezahlt und ungezählt. Die sechs Modellaufrufe gelten für beide Buchungen zusammen.
- **Gleichzeitige Änderungen:** Wer Kontingent, Freigabe oder Abo ändert, wartet auf laufende Entscheidungen. Ist die Änderung gespeichert, entscheidet keine mehr nach dem alten Stand. Ein Aufruf, der dann schon beim Modell liegt, läuft zu Ende.

Die Anwendung hält sich an denselben Vertrag: `lib/modell/kontingent.ts` fragt vor jedem Modellaufruf, auch vor dem zweiten derselben Anfrage, und merkt sich keine Zusage.

## Texte für Reisende

Produktregel des PO vom 24. Dezember 2026: Was Reisende lesen, nennt das Angebot «Jetnity Pro» und nie «KI». Die Meldungen stehen in `lib/abo/ki-anfrage.ts`; ein Test hält die Regel fest. Der Hinweis am Planungsformular folgt dem Schalter, siehe Schritt 3 der Aktivierung. Das abgenommene SQL-Paket bleibt unverändert. Seine eine Meldung, die den Bildschirm erreichen kann, ersetzt die Anwendung durch den allgemeinen Satz. Technische Namen wie `JETNITY_KI_ABO`, Tabellen und Entscheidungen bleiben, wie sie sind.

## Zwei Schalter

| `JETNITY_KI_ABO` | Datenbank | Ergebnis |
|---|---|---|
| leer, `false`, `0` | nicht freigegeben | **Heute.** Bisheriger Weg, unverändert, auch für Gäste |
| `true`, `1` | nicht installiert oder nicht freigegeben | keine KI |
| `true`, `1` | freigegeben | Konto, Testkontingent, Abo |
| leer, `false`, `0` | freigegeben | keine KI: Die Freigabe entzieht dem bisherigen Weg das Recht |
| anderer Wert | egal | keine KI |

## Abo-Vertrag und Stripe

`lib/abo/abo-stand.ts` beschreibt, was jeder Anbieter melden muss. `public.abo_stand_uebernehmen()` übernimmt es: doppelte Meldungen ändern nichts, verspätete werden verworfen, zwei verschiedene Aussagen zum selben Zeitpunkt ergeben `unklar`, und ein Abo kann nicht zu einem anderen Konto wechseln. Beides hat noch keinen Aufrufer.

Vorgesehene Übersetzung, vor einer Anbindung an der dann gültigen Stripe-Dokumentation zu prüfen:

| Stripe | Jetnity |
|---|---|
| `active` | `aktiv` |
| `active` mit Kündigung zum Periodenende | `gekuendigt` |
| `past_due`, `unpaid`, `incomplete` | `zahlung_offen` |
| `canceled`, `incomplete_expired` | `beendet` |
| `trialing`, `paused` und alles Unbekannte | `unklar`, bis ein Produktentscheid vorliegt |

Die Anbindung soll nach jedem Ereignis den aktuellen Stand beim Anbieter lesen und dessen Lesezeitpunkt als `anbieterStand` melden. Ereigniszeiten auf die Sekunde genau würden zwei schnelle Änderungen als Widerspruch erscheinen lassen.

## Reihenfolge der Aktivierung

Jeder Schritt braucht ein eigenes PO-Go. Zuerst auf Development.

1. `install.sql`, dann `nachpruefung.sql`.
2. Bei Bedarf `kontingent-setzen.sql`.
3. Den Eingang der Funktionen für Gäste anpassen. Der Hinweis am Planungsformular folgt bereits dem Schalter: Mit `JETNITY_KI_ABO` eingeschaltet steht dort für Gäste «Jetnity-Konto erforderlich», sonst wie bisher «Ohne Konto möglich». Selbst planen bleibt ohne Konto.
4. `JETNITY_KI_ABO=true` setzen und neu deployen. Ab hier ist KI bis Schritt 5 aus.
5. `freigabe.sql`, dann `nachpruefung.sql`.

Zurück: `widerruf.sql`, danach `JETNITY_KI_ABO` leeren und neu deployen. KI ganz abschalten: `JETNITY_MODELL_AKTIV`.

## Restgrenzen

1. **Neues Konto, neues Testkontingent.** Wer sein Konto löscht und sich neu anmeldet, bekommt es erneut. Dagegen hülfe nur ein Merkmal, das die Löschung überdauert. Das ist ein Datenschutz- und Produktentscheid.
2. **Die Kostenschranke gilt auch für zahlende Konten:** 4 Aufrufe je Stunde, 8 je Tag, 38 je Tag für alle zusammen. Vor einem Verkauf muss der PO diese Grenzen neu festlegen.
3. **Gäste** können KI bis zur Aktivierung wie bisher nutzen, wo das Modell eingeschaltet ist (Preview).
4. **Kontolöschung beendet kein Abo beim Anbieter.** Eine Anbindung muss vorher kündigen.
5. **Nicht enthalten:** Preis, Tarife, Kauf, Kündigung, Rechnung, Webhook-Empfänger, Abo-Anzeige im Konto, Anzeige des Restkontingents. AGB, Datenauskunft und Aufbewahrung brauchen vor der Aktivierung eine Ergänzung.
6. **Zeilen mit Grundlage `gratis` dürfen nicht gelöscht werden.** Ihre Zahl ist das verbrauchte Kontingent.
7. Eine höhere Zahl in `kontingent-setzen.sql` gibt jedem Konto die Differenz und ist damit ein Produktentscheid.

## Prüfung

- `lib/abo/ki-kontingent-native.test.ts`: echtes PostgreSQL mit der echten Kostenschranke aus den Migrationen. Grenzen 0, 1 und 5, der Zustandsvertrag für neue Anfragen und Wiederholungen, Änderungen während einer laufenden Entscheidung, zwölf gleichzeitige Anfragen, Rücknahme bei Ablehnung, Abo-Zustände und Reihenfolge der Meldungen, Rechte, Freigabe, Widerruf, Rückbau.
- `lib/abo/ki-anbindung.test.ts`: die echten Server Actions mit synthetischer Datenbank und synthetischem Modell. Abgeschaltet dieselben Buchungen wie vorher; eingeschaltet führt kein Nein und keine unlesbare Antwort zu einem Modellaufruf, auch nicht vor dem zweiten Aufruf derselben Anfrage; manuelle Änderungen laufen in jedem Schalterstand.

Nicht geprüft: gehostete Datenbank, PostgREST, echter Modellaufruf, echter Zahlungsanbieter.

## Nächster Schritt

Unabhängige TL-Exact-Head-Abnahme. Kein Ready, kein Merge, kein Deploy durch den Agenten.
