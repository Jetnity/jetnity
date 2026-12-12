# Eigener Gesamtpreis für eine manuelle Unterkunft

Stufe 3A bereitet die Bearbeitung eines bestehenden, manuell bearbeitbaren Unterkunftseintrags vor. Die reguläre Anwendung hat keinen aktivierten Schreibpfad. Ein Prozess mit isoliertem Testadapter kann denselben Editor und dieselben Änderungsfunktionen mit dem vorbereiteten Vertrag ausführen.

## Fach- und Lesevertrag

Am Originaleintrag steht optional `userStayPrice`. Version 1 enthält genau `version: 1`, `source: "user"`, `scope: "stay_total"`, einen ganzzahligen `amountMinor` zwischen 0 und 999999999999 und einen dreibuchstabigen Währungscode. Zwei leere Eingabefelder entfernen die Angabe. Ein Betrag von null bleibt als eigener Gesamtpreis erhalten. Alte Einträge behalten ihre bisherige Form. Die Normalisierung ergänzt keinen Preis.

Das Kostenbild zählt jedes eindeutige Original einmal. Tageskosten, Kostenkarte, Trip Audit und What-if verwenden dieselbe Preislesung. Ein eigener Preis zusammen mit einem alten Preis, einem Anbieter, einer Fremdreferenz, einem Buchungslink oder einem anderen Eintragstyp gilt als widersprüchlich. Solche Beträge fehlen in den Summen. Eine spätere eigene Buchungsmarkierung lässt den historischen Nutzerbetrag lesbar und sperrt die Inhaltsbearbeitung. Mehrere Währungen und fehlende Beträge bleiben separat. Bei Terminänderungen bleiben Gesamtbetrag und unbekannter Preisstand erhalten.

## Schreiben und spätere Installation

| Weg | Stand in diesem Paket |
| --- | --- |
| Regulärer Editor und Server Action | Übergeben keine Freigabe. Die Server Action akzeptiert keine Freigabe aus der Nutzlast. Der normale Editor bietet die neuen Felder nicht an. |
| Vorbereiteter Gastadapter | Bestehende Original-ID und Revision prüfen, genau einen bestehenden Gastgraphen schreiben und den erwarteten Eintrag zurücklesen. Vorschau und Abbruch verwenden nur den Arbeitsstand. |
| Vorbereiteter Kontoadapter | Bestehende authentifizierte Verbindung. Eigentümer, Reise, Eintrag, Zeilenversion, Art, Buchungsstand sowie leere geschützte Handelsfelder begrenzen das Update. Als künftiger Speichervertrag ist ein eigenes optionales Feld `user_stay_price` vorgesehen. Die zurückgegebene Zeile muss den erwarteten Preis enthalten. |
| Gast→Konto | Eine Reise mit Nutzerpreis wird vor der Erzeugung der bisherigen Anlege-Nutzlast angehalten. Der Entwurf bleibt erhalten. Reisen ohne diese Angabe durchlaufen ihren bestehenden Übernahmeweg. |

Vor einer Freischaltung braucht es ein separates PO-Go für die Installation. Dazu gehören der geschlossene Vertrag auf Datenbankebene, der bestehende Eigentümer- und Buchungsschutz, eine atomare Gast→Konto-Übernahme mit Zuordnung zum richtigen neuen Original sowie eine verlustfreie Rücklesung. Die spätere Prüfung muss Erfassen, Ändern, Entfernen, falschen Eigentümer, Konflikt und Gast→Konto an einem echten, freigegebenen Konto umfassen. Erst nach erfolgreichem Rücklesen und gesonderter Freigabe können Gast und Konto gemeinsam aktiviert werden.

Die isolierten Speicher- und UI-Prüfungen belegen die Codepfade. Installation, echter Konto-Rundlauf und die separate Sichtabnahme auf einer freigegebenen Preview stehen aus.
