# Spätere Owner+AAL2-Freigabe – kurze Anleitung

Stand: 23.12.2026  
Status: **nicht ausführen in diesem Slice**

Diese Anleitung gilt erst nach unabhängiger TL-Abnahme, Merge und den späteren Installations- und Read-only-Gates. Cursor führt sie nicht aus.

## Voraussetzungen

- Exact-Head dieses Pakets ist unabhängig abgenommen.
- Die drei Dezember-Originale sind erneut hashgleich.
- Production-Inventar ist gelesen.
- Nötige append-only Quellen- und BG1-Nachfolger sind installiert, falls das Inventar sie als fehlend ausweist.
- `APPROVED_COPY` ist noch `null`. Das Besucherflag bleibt aus.

## Methodenfreigabe

1. Owner öffnet `/admin/official-truth/at-method`.
2. STOP bei Login, Passwort und AAL2. Nur der Owner führt diese Schritte aus.
3. Sichtbar sein müssen Methode `jetnity-destination-primary-at-visa` Rev. 3, die drei Dezember-Hashes und der CH-Pass-Scope.
4. Wenn die Seite noch Rev. 2 oder November-Pins zeigt: STOP. Keine Freigabe auf dem alten Stand.
5. Owner prüft die Aussage und bestätigt die Methodenfreigabe selbst.
6. Danach denselben Vorgang getrennt nachlesen. Keine zweite Operation erzeugen.

Methodenfreigabe veröffentlicht keine Kundenauskunft.

## Produktfreigabe

Erst nach Methodenfreigabe, aktuellem Quellen-/BG1-Nachweis und gesonderter Produktentscheidung:

1. Freigegebene Kundenauskunft als `APPROVED_COPY` setzen.
2. Besucherflag nur danach und nur gesondert.
3. CH im Scope prüfen. Andere und gemischte Staatsangehörigkeiten müssen `unavailable` bleiben.

Ohne Owner+AAL2, ohne freigegebene Copy oder bei abweichenden Quellen bleibt die Antwort `Derzeit nicht verfügbar`.
