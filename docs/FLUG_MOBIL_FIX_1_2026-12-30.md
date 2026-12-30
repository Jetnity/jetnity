# FLUG-MOBIL-FIX-1 · Externe Flughafenwahl

Ausgangspunkt ist `95b54d33b843a1112beb738f60d4f8cd3613a4dc` auf dem Branch von Draft-PR #1432. Die Diagnose hat bei bestätigter Auswahl vorübergehend einen leeren oder veralteten Eingabewert gemessen. Die Ursache der beiden früheren Fehler in CI #5544 bleibt Klasse D. Für diese Läufe fehlt der Zustand des Elternformulars im Moment des Fehlers.

## Änderung

[FlughafenSuche](../components/airports/FlughafenSuche.tsx) gleicht den Text bei einem geänderten Schlüssel aus IATA-Code und Namen im bestehenden Render-Zweig ab. React verwirft den Zwischenstand vor dem DOM-Commit. Der nachgelagerte Effekt zur Übernahme eines bestätigten Namens entfällt. Bei `null` bestimmt die Eingabe weiterhin selbst den Text, auch beim Löschen. Suchanfrage, Abbruchschutz, Auswahlliste, Tastatursteuerung und Übergabe an das Elternformular bleiben unverändert.

## Regression und Grenzen

Das [Testformular](../lib/airports/flughafen-suche.harness.tsx) hält bei jedem Wechsel des Elternwerts im Layout-Effekt dessen IATA-Code, Namen und den tatsächlichen Wert des Eingabefelds fest. Der [Chromium-Test](../lib/airports/flughafen-suche.browser.test.ts) vergleicht die gesamte Folge. Eine spätere Textaktualisierung kann die erste Messung nicht überschreiben.

Auf dem Ausgangsstand blieb der erste CUZ-Commit leer. Beim Wechsel zu PTY enthielt das Feld noch Cusco. Mit der Korrektur stimmen beide Werte im jeweiligen ersten Commit überein. Der zweite Test prüft Vorbelegung, Freitext beim Übergang zu `null`, Filterung ungültiger Codes, Auswahl per Pfeiltaste und Enter, Fokus, ARIA-Zustand und Löschen. Die Suchantwort wird lokal im Browser bereitgestellt.

Für die lokale Abnahme sind drei unabhängige mobile Originalläufe bei 390 × 844 sowie die bestehenden Fälle bei 1440 × 900 und 375 × 812 festgelegt. Die separate Messung prüft die bestätigten PTY- und CUZ-Werte im Normalbetrieb und bei zweifacher und vierfacher CPU-Drosselung. Der [bestehende Browser-Test](../lib/ui/aktive-reise.browser.test.ts) bleibt bytegleich. Die Resultate und Rohprotokolle gehören ins Evidence-Paket des Folgecommits.

Nur lokale Abnahme. WebKit, Android und TalkBack bleiben NOT_RUN. Push und weitere Preview erfordern einen neuen TB02-Entscheid.
