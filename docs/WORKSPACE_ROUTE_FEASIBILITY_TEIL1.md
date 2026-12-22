# Route Feasibility, Teil 1 – Hinweise in «Deine Route»

Stand: 22.12.2026
Branch: `cursor/workspace-route-feasibility-teil1-8f4f`  
Basis: `ea944781fefcdb2a9492c8d33e11e74301198b5d`

Die Karte «Deine Route» zeigt zusätzlich den Abschnitt «Verbindungen und Zeitangaben». Die Anzeige ist eine reine Projektion des bereits in der Übersicht erzeugten Trip-Audit-V2-Berichts. Es gibt keine zweite Auswertung, keine neue Machbarkeitszahl und keine erfundenen Fahrzeiten, Zeitzonen oder Anbieterbestätigungen.

## Anzeige

- Die bestehende Orts- und Tagesdarstellung bleibt erhalten.
- Der Ausschnitt umfasst die Bereiche Aufenthalte, Verbindungen, Flüge und Zeiten.
- Eingeklappt stehen höchstens drei Hinweise in der kanonischen Berichtsreihenfolge. Weitere Hinweise bleiben über einen Aufklappmechanismus erreichbar. Der Auf- und Zuklappknopf steht vor dem Bereich, der ein- und ausgeblendet wird. Nach dem Öffnen und Schliessen bleibt derselbe fokussierte Knopf mit seiner Tastaturkontur im nutzbaren Sichtbereich. Anzahl, Reihenfolge, Inhalt und Tagesziele der Hinweise bleiben unverändert.
- Konflikt, Planungslücke und nicht bewertbare Angabe bleiben unterscheidbar. Die vorhandenen Statustexte, Befund-IDs, Quellen, Referenzen, Aktionen und Vergleichsgrundlagen bleiben erhalten.
- Fehlen belastbare Handlungsziele, bleibt der Hinweis reine Information.
- Unvollständige Auswertung, fehlende Bereiche, Fehler und Berichtslimits bleiben sichtbar. Keine Einzelhinweise bedeuten keine Bestätigung, dass die Reise durchführbar ist.
- Vorhandene Aktionen öffnen den Original-Planpunkt oder Reisetag. Die Rückkehr unterscheidet Routekarte und Reiseprüfbericht.
- Vor dem Öffnen nennt der Hinweis die gespeicherten Reisetage aus den vorhandenen Tagesreferenzen: Datum und Ort des zugeordneten Reisetags, bei Mehrdeutigkeit oder fehlendem Datum zusätzlich die Tagnummer. Die sichtbare Aktion nennt den Reisetag der unveränderten kanonischen Ziel-ID. Etappen-Ankunft oder -Abfahrt, Referenzreihenfolge und der lokalisierte Befundtext bestimmen diese Zuordnung nicht.
- Fehlt ein referenzierter Reisetag oder sein Datum, bleibt das sichtbar. Es gibt kein Ersatzdatum und kein Ersatzziel.
- Die Aktionsbeschriftung verwendet dieselbe Textfarbe wie die bestehende Beschriftung in «Als Nächstes» und ist unterstrichen. «Planpunkt ansehen» bleibt für Planpunkte unverändert.
- Aufgeklappte Routenhinweise bleiben ein vorübergehender Anzeigezustand derselben Reise. Der Zustand übersteht den Wechsel in den Plan und wird bei der Rückkehr aus einer Auditaktion wiederhergestellt. Er gilt nicht für eine andere Reise, wird nicht gespeichert und ändert die Reisedaten nicht.
- Nach Browser-Zurück bleibt der fokussierte Rückkehrknopf vollständig sichtbar, auch wenn die Tastatur ihn vor dem Öffnen teilweise unter die Fensterkante gelegt hatte und die spätere Scrollwiederherstellung ihn sonst wieder anschneiden würde. Diese Rückkehrkorrektur endet selbst, sobald die Rückkehr abgeschlossen ist und der fokussierte Knopf vollständig sichtbar bleibt. Sie endet auch dann, wenn die Seite stehen bleibt und kein `scrollend` eintritt. Sie endet auch bei neuer Navigation, Reisewechsel, Fokusverlust, Unmount oder einer Nutzeraktion. Sie speichert nichts und ändert die Reisedaten nicht.

## Unverändert

Datenmodell, Speicherverträge, Gast- und Kontoschreibwege, Datenbank, Auth, Provider, Zahlungen und die Kostenkarte aus #1355 bleiben unverändert. Unterkunftspreise aus #1348 bleiben deaktiviert. Speicherinstallation bleibt NO-GO. Die Planung bleibt kostenlos und manuell.

## Prüfungen

`lib/trips/trip-audit-v1/route-hinweise.test.ts` und `route-hinweise-browser.test.ts` verwenden die echte Auditfunktion mit synthetischen Reisen. Die Rückkehrprüfung beobachtet den Auditknopf nach Browser-Zurück über die spätere Scrollphase, ohne Fokus, Nachscrollen oder zusätzliche Klicks. Danach bleibt der Knopf fokussiert und vollständig sichtbar, und die Rückkehrkorrektur ist beendet, ohne dass der Nutzer etwas tut. Eine weitere Prüfung hält denselben Abschluss fest, wenn der Knopf schon vollständig sichtbar ist, die Seite sich nicht bewegt und kein `scrollend` eintritt. Der Tastaturweg legt den Knopf vor Enter teilweise unter die Fensterkante und setzt diese Lage erneut, wenn der Browser den fokussierten Knopf zuvor wieder ganz einblendet. Danach gilt dieselbe vollständige Sichtbarkeit. Abbruch durch Rad, Taste, Fokusverlust oder neue Navigation lässt keine ausstehende Rückkorrektur die Seite zurückziehen. Die Aufklappprüfung erreicht den Knopf per Tab und wartet, bis der natürliche Fokus-Scroll den Knopf vollständig sichtbar macht und die Seite ruht. Unverändertes scrollY allein gilt nicht als Ende dieser Warte. Danach öffnet und schliesst sie mit Enter und Leertaste und prüft nur passiv, dass derselbe Knopf fokussiert und samt Kontur sichtbar bleibt. Der Harness mountet nur `trip-white-mint`; die April-Gastreise wird dort mit dieser Kennung geladen. Die native Produktionsprüfung verwendet die unveränderte April-Kennung. Die Weiss-Mint-Browsersuite bleibt die Regression dafür, dass die dunkle Inhaltsfarbe zwischen Basis und Mint gleich bleibt. Native Safari- und physische Geräteprüfungen sind nicht Teil dieses lokalen Nachweises, solange sie nicht tatsächlich gelaufen sind. Die Pflicht-CI von `db4bf5f90b9001d244f091f6cba9461cb7d4078f` wurde am 30-Minuten-Limit während des Production-Builds abgebrochen, nachdem 11383 Tests mit 0 FAIL gelaufen waren. Diese CI gilt nicht als Abnahme. Die gehostete Bestätigung des neuen Heads folgt separat.
