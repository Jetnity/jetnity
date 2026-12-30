# EINREISE-FOKUS-FIX-1 · Escape in der Länderwahl

## Befund

Ausgangsstand von Draft-PR #1432 ist `360b4cf02872902d955affc10d65f13422fcce60`. In [CI #5545](https://github.com/Jetnity/jetnity/actions/runs/52760688837/job/163300360720) war nach Escape und dem Ausblenden der Ziellandsuche «Anderes Land» bei der [Fokusprüfung](../lib/ui/aktive-reise.browser.test.ts#L232) nicht aktiv. Der CI-Log enthält keinen damaligen Fokusinhaber.

In der lokalen Messung an beiden Suchdialogen war bei der DOM-Entfernung zunächst der Dokumentkörper aktiv. Radix FocusScope 1.1.7 löst die Fokusrückgabe beim Abbau über einen Timer aus. Erst beim Ereignis `focusScope.autoFocusOnUnmount` fokussierte DropdownMenu 2.1.16 den Auslöser. Ein zwischenzeitlich gewähltes anderes Element verlor dadurch wieder den Fokus. Beides war bei normaler, zweifach und vierfach gedrosselter CPU messbar. Damit ist ein konkreter lokaler Fehler belegt. Der genaue zeitliche Ablauf im damaligen CI-Job bleibt offen.

## Änderung und Prüfung

[ReiseLaenderwahl](../components/readiness/ReiseLaenderwahl.tsx) verwendet für Escape die bestehende Referenz auf den jeweiligen Auslöser. Der Fokus wechselt noch im Escape-Ereignis vor dem Abbau. Das nichtmodale Radix-Menü erkennt den Wechsel nach aussen und unterlässt die spätere erneute Fokussierung. Radix schliesst weiterhin das Menü. Tab, Umschalt+Tab, Auswahl, Aussenklick und die gesonderte Fokusrückgabe nach dem Entfernen behalten ihre bisherigen Pfade.

Der [Regressionstest](../lib/readiness/reise-laenderwahl.browser.test.ts) erfasst den Fokus bei der DOM-Entfernung für Zielland und Passland. Er setzt sofort einen Folgefokus und prüft ihn nach der Verarbeitung des Radix-Ereignisses. Auf dem Ausgangsstand scheitern beide Erwartungen bei beiden Dialogen. In der korrigierten Arbeitskopie bestehen sie. Ein weiterer Fall bedient direkt nach Escape Tab, Umschalt+Tab und Enter und prüft Auswahl und Entfernen eines Landes.

Die Prüfung erfolgt lokal mit synthetischen Daten. Das SHA-gebundene Paket enthält die getrennten Messungen sowie drei unabhängige Originalläufe bei 390 × 844 und die Varianten 1440 × 900 und 375 × 812. WebKit, Android und TalkBack bleiben NOT_RUN. Die Pflicht-CI auf dem neuen Head steht bis zur unabhängigen TL-Abnahme und erneuten TB02-Entscheidung aus.
