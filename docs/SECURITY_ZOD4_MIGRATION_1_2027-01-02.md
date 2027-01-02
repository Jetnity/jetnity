# SECURITY-ZOD4-MIGRATION-1 – Bericht vom 02.01.2027

**Lokaler Kandidat, nicht gepusht.** Basis ist der Security-Kandidat `96de50704565c6a1bbdef5c26b7923984143c39a`. Die Integration übernimmt Codex D, die Abnahme der Technical Lead. Entscheidung: [ADR-0290](../DECISIONS.md).

## Ergebnis

| Punkt | Stand |
|---|---|
| `zod` | 3.25.76 → 4.6.7, nur dieser Eintrag ändert sich im Lockfile |
| [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | korrigiert ab 4.6.6 |
| `npm audit`, gesamt und `--omit=dev` | je 0 Befunde |
| TypeScript | 291 Diagnosen in 19 Dateien → 0, ohne `any`, `ts-ignore` oder neue Umwandlungen |

## Die 291 Diagnosen

283 folgten aus dem entfallenen Typ `z.ZodTypeDef` in `official-truth-product-v3/contract.ts` und `monitor/internal.ts`. Die übrigen betrafen `errorMap`, `required_error`, `.strict(meldung)`, den Zugriff auf Codecs nach Art und einen Pfadtyp in `FlugBestand.tsx`.

## Was der Compiler nicht meldet

Beide Versionen haben 561 Schemata mit denselben 197 510 Eingaben geprüft: aufgezeichnete Eingaben aus der Testsuite und Abwandlungen davon (fehlende Felder, `null`, falsche Typen, Fremdfelder, Grenzwerte).

Diese Eingaben enthielten zuerst keine Emojis. Die Abweichung bei Textlängen hat deshalb erst der bestehende Test `official-truth-integrated-pilot-storage` gezeigt, den Codeaufruf der Browser-Test `rp-03-native-prep-1`. Beide sind unverändert. Danach folgte ein zweiter Vergleich mit 147 833 Unicode-Eingaben in 461 Schemata.

Korrigiert wurden:

| Befund | Folge ohne Korrektur | Lösung |
|---|---|---|
| `z.unknown()` verlangt den Schlüssel | Mietwagen ohne Bild fällt weg, ohne Logo fehlt der Vermieter; Staatsbürgerschaft ohne Land wird anders abgewiesen | `.optional()` vor der Umwandlung |
| `.uuid()` prüft die Versionsziffer | bisher gültige Kennungen werden abgelehnt | `.guid()` |
| `.url()` ändert den Wert | Link mit Leerraum wird umgeschrieben statt abgelehnt oder erhalten | `istAdresse` |
| Textlängen in Unicode-Zeichen statt UTF-16-Einheiten | 256 Emojis passen durch eine Grenze von 256, bisher 128; ein einzelnes Emoji erfüllt `min(2)` nicht mehr | `lib/validierung/zod-grundlage.ts` |
| Objektschemata werden mit `new Function` übersetzt | Die CSP erlaubt kein `unsafe-eval`. Zod weicht dort aus, löst aber beim Laden einen CSP-Verstoss aus; im Browser-Test RP-03 brach die Formularprüfung ab | `jitless` in `lib/validierung/zod-grundlage.ts` |
| Neue Standardtexte | andere Meldungen in API-Antworten und Formularen | `lib/validierung/zod-meldungen.ts` |
| Umwandlung läuft nach unbekannten Feldern weiter | Kontextprüfung in Official Truth reagiert anders | Meldung wird ausdrücklich weitergereicht |

## Verbleibende Abweichungen

Gleich angenommen oder abgelehnt werden 197 290 der 197 510 Eingaben. Die übrigen 220:

- **108 neu angenommen:** `Map`-, `Set`- oder `Date`-Objekte dort, wo ein Objekt nur freiwillige Felder hat. Gelesen wird daraus ein leeres Objekt. JSON kann solche Werte nicht enthalten.
- **56 neu abgelehnt:** unendliche Zahlen, Ganzzahlen über 2^53 und fehlende Rohfelder in drei internen Official-Truth-Schemata. Die weitere Prüfung lehnte diese Rohfelder schon bisher ab.
- **56 ohne Ausnahme:** Zwei interne Schemata melden einen Fehler, statt ihn zu werfen. Der Aufrufer behandelt beides gleich.

Im Unicode-Vergleich bleiben 56 Unterschiede: 49-mal das fehlende Rohfeld `method` in `recovery.ts`, 5-mal die Kennung in `abo-stand.ts` und 2-mal ein Link in `details.ts`, bei dem Zod 4 Leerraum abschneidet.

Ausserdem:

- In 17 Fällen wird eine übergrosse Ganzzahl oder ein `Map`-Objekt in freiwilligen Mietwagenfeldern anders gelesen.
- Bei Fremdfeldern in «Neuer Stopp» lautet die Meldung «Invalid input» statt der Feldliste.
- Official Truth und Stripe behalten `.uuid()` und verlangen damit eine gültige Versionsziffer. Die Datenbank vergibt diese Kennungen in Version 4. Die Dateien bleiben deshalb unverändert.
- Zwei Dateien laden `zod-grundlage` bewusst nicht: `lib/abo/abo-stand.ts` (Stripe-Kennung, reines ASCII) und `lib/trips/abschnittsunterlagen.ts` (gesperrt, ohne Speicherweg). Beide gehören zu Paketen mit eigenem Nachweis. Vor einer Aktivierung der Abschnittsunterlagen muss die Datei das Modul laden.
- Eine Liste über der Obergrenze liefert nur noch diese eine Meldung, nicht zusätzlich die Fehler ihrer Einträge.

## Mengengrenzen

Zod 4.6.6 lehnt nur Listen **mit** Obergrenze vor ihren Einträgen ab. Ohne Obergrenze entsteht weiterhin eine Meldung je fehlerhaftem Eintrag.

| Eingang | Stand |
|---|---|
| Manuelle Flugroute, Konto und Gast | neu: höchstens vier Segmente, geprüft vor Schema, Anmeldung und Datenbank |
| Gaständerung und Ortsauflösung mit ganzer Reise | neu: Ziele, Tage, Interessen und Summe aller Planpunkte vorab |
| Reiseanlage und Import | bestehende Vorprüfung unverändert |
| Suchen und Auswertungen über API-Routen | bestehende Grössengrenze (413) vor dem Lesen |
| Flugangebote von Duffel | neu: höchstens 100 Reisende und Gepäckstücke je Liste |

**Ohne eigene Obergrenze** bleiben das lokale Airalo-Verzeichnis, die Omio-Daten und das Archiv aus der eigenen Datenbank. Nutzer können diese Daten nicht einreichen. Die Öffnungszeiten von DiscoverCars begrenzt die bestehende Antwortgrösse von 2 MiB.

## Schutzbindungen

Nachgeführt: `package.json`, `package-lock.json`, `contract.ts`, `monitor/internal.ts`, `details.ts` und `context.ts` sowie die davon abhängigen Bindungen der Prüfdateien. In `pilot-context.test.ts` steht Zod 4 als neuer Schritt hinter dem Stand von Codex D. In den beiden Dateien `native.ts` unter `scripts/db` ändern sich nur Prüfsummen und Grössen; neu in der Liste ist `zod-grundlage.ts`, weil die geprüften Dateien es laden. Zwei abschliessende Importlisten unter `official-truth-source-discovery-v1` nennen dieses Modul zusätzlich. Zwei Tests, die den Quelltext lesen, erwarten `.guid()` statt `.uuid()`.

Nachweise, Berichte und SQL-Dateien mit älteren Prüfsummen oder «Zod 3.25.76» bleiben unverändert. Sie beschreiben ihren damaligen Stand. Die neuen Prüfsummen sind keine fachliche Freigabe.

## Prüfung

Testläufe, Vergleich mit dem Ausgangsstand und `npm audit` liegen dem Lieferpaket bei. Die PG17-Tests laufen nur in der CI vollständig.
