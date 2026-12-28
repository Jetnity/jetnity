# Abschnittsunterlagen Storage A0 – Architekturvorbereitung

Stand: 26.12.2026  
Auftrag: verbindlicher TL-Auftrag B aus «Jetnity Arbeitsplan Update 14»  
Priorität: 2, Architekturvorbereitung, GO zur Vorbereitung  
Basis: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`  
Tree der Basis: `7c7019d9f466992f87208a01b3ea61a409d28784`  
Anknüpfung: PR [#1370](https://github.com/Jetnity/jetnity/pull/1370), Merge `3d156aaf07d013b3caec6369059bf1e23e7cb5a1`, ADR-0275

Draft only. Kein Ready, kein Merge, kein Deploy, keine Speicherinstallation, keine API, keine Aktivierung. CHF 0.

## 1. Ausgangsbasis

Live geprüft vor der Arbeit:

| Prüfung | Ergebnis |
| --- | --- |
| `main` | `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` |
| Tree | `7c7019d9f466992f87208a01b3ea61a409d28784` |
| Betriebsmodus | `NORMAL` |
| #1370 | gemergt; Vertrag in `lib/trips/abschnittsunterlagen.ts` und `docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md` |
| Storage | `docs/DATENBANK.md`: `storage.buckets` leer, keine Policy |
| Produktpfad | Abschnittsunterlagen bleiben deaktiviert |

Dieser Slice ändert keinen bestehenden Produktcode, keine SQL-Datei, keinen Bucket und keine zentrale Statusdatei. Er legt nur neue Architektur- und Prüfunterlagen an.

## 1a. STORAGE-A0-SYNC-1

Reguläre Merge-Synchronisation, kein Rebase, kein Force-Push.

| Prüfung | Ergebnis |
| --- | --- |
| Ausgangs-Head | `c77e27d31fe26243488c14ef6c4ae01a66568169` |
| Zielbasis `main` | `d26f40edd14abfd99707fed3926c7b1e76eb94be` |
| Main-Tree | `cf1648367b8d56fa257ce67397c93568c387f4e0` |
| Post-Merge Main-CI | [#5467](https://github.com/Jetnity/jetnity/actions/runs/52258665779), 12/12 SUCCESS |
| Merge-Konflikte | keine |
| Geschützte A0-Pins | unverändert gegenüber Ausgangs-Head und neuer Main-Basis |
| Historische Evidence | unverändert unter `scripts/abschnittsunterlagen-storage-a0/evidence/vorher-c77e27d31/` |

Vorgelagerte Main-Deltas zwischen `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` und `d26f40edd14abfd99707fed3926c7b1e76eb94be` umfassen 606 Dateien, darunter Workspace-, Official-Truth- und Stripe-Pakete. Keine dieser Deltas ändert `lib/trips/abschnittsunterlagen.ts`, den Vertrag vom 23.12.2026, `docs/DATENBANK.md`, `lib/trips/abbildung.ts`, `lib/account/datenexport.ts`, `types/trips.ts` oder die aktuelle `reise_anlegen()`-Migration `20260829140000`. Storage bleibt leer. A0-R1.1 und A0-R1.2 bleiben erhalten.

## 1b. STORAGE-A0-R2

Begrenzte Pflichtnacharbeit auf demselben Draft. Kein `STORAGE-A0-SYNC-2`, kein Merge von `main`.

A0-R2.1: Planpunktlöschung prüft die Eigentümerbindung der Reise vor jeder Zustandsänderung. Ein Fremdzugriff ändert weder Planpunktbestand noch Dokumentzustand.

A0-R2.2: Eine Wiederholung bei bestätigter Referenz ohne Speicherobjekt bleibt ein ungeklärter Bestandsfall. Es gibt keine Erfolgsmeldung `gespeichert` und keine neue `documentId`.

Historische Evidence von `c77e27d31` bleibt unverändert. Die Evidence von `988014ed9` liegt unverändert unter `scripts/abschnittsunterlagen-storage-a0/evidence/vorher-988014ed9/`.

## 1c. STORAGE-A0-SYNC-2

Reguläre Merge-Synchronisation nach A0-R2-Gesamt-TL-PASS. Kein Rebase, kein Force-Push.

| Prüfung | Ergebnis |
| --- | --- |
| Ausgangs-Head | `abc22584eccebcc6af6bd73c3fd06e9f239e57cf` |
| Ausgangs-Tree | `defef1896de720449a8612d50974ba6e2f30268c` |
| Zielbasis `main` | `945ebc84948eae116a6559cbda091bb3bb6a0179` |
| Merge-Konflikte | keine |
| Übernommene Main-Dateien | genau die 4 Official-Truth-Dateien aus PR #1417, inhaltlich unverändert |
| Geschützte A0-Pins | 13/13 unverändert gegen `945ebc849` |
| A0-R1 / A0-R2 | unverändert erhalten |
| Historische Evidence | `vorher-c77e27d31/` und `vorher-988014ed9/` unverändert; R2-Evidence unter `vorher-abc22584e/` |

Die vier übernommenen Dateien sind `docs/official-truth-product-v3/HOSTED_DEV_PACKAGE_MANIFEST_V1.json`, `docs/official-truth-product-v3/HOSTED_DURABLE_JOBS_MANIFEST_V1.json`, `docs/official-truth-product-v3/HOSTED_RESULT_STORE_MANIFEST_V1.json` und `scripts/db/official-truth-v3-durable-jobs-1/native.ts`. A0 ändert ihren Inhalt nicht.

## 2. Kanonischer Vertrag, an den A0 anknüpft

Eine Unterlage bleibt ein vom Nutzer bereitgestelltes Dokument. Sie ist keine Buchungsbestätigung, keine Preiswahrheit und keine Official-Truth-Aussage. Keine OCR, keine KI-Auswertung, keine Extraktion personenbezogener Informationen.

Unveränderte Identität aus #1370:

- `documentId`: stabile isolierte Dokument-ID
- `tripId`: bestehende Reise-ID
- `originalItemId`: bestehende `TripItem.id`
- `ownerId`: Eigentümerbindung
- `displayName`, `mimeType`, `byteSize`, optionale `category`

Keine Zuordnung über Titel, Position oder Datum. Keine öffentliche URL als Identität. Keine zweite Reise- oder Planpunktidentität. `types/trips.ts` bleibt der installierte Pin. `trip_items.metadata` bleibt kein Dateispeicher.

Zulässige Typen bleiben PDF, JPEG und PNG. MIME-Typ und Dateisignatur müssen übereinstimmen. Die Signaturprüfung bleibt eine Typprüfung, keine Schadsoftwareprüfung.

Vorgeschlagene, weiterhin nicht produktive Grenzen:

- höchstens 10 MiB je Datei
- höchstens 20 Unterlagen je Originalplanpunkt
- Anzeigename höchstens 180 Zeichen nach Pfadbereinigung

## 3. Ist-Lücken, die eine spätere Installation schliessen muss

| Lücke | Beleg im Repo | Folge ohne Architekturentscheid |
| --- | --- | --- |
| Kein Produkt-Bucket, keine Storage-Policy | `docs/DATENBANK.md` | Dateien hätten keinen privaten Ort |
| `reise_anlegen()` vergibt neue Planpunkt-UUIDs | aktuelle `reise_anlegen()`-Migration; `alsNutzlast` sendet keine Planpunkt-IDs | Gastübernahme kann `originalItemId` nicht erhalten |
| Kontolöschung kaskadiert `trips` über `auth.users` | `docs/DATENBANK.md` | Storage-Objekte würden ohne eigenen Löschweg liegen bleiben |
| Kontoexport v2 kennt keine Abschnittsunterlagen | `lib/account/datenexport.ts`, Schema `jetnity.account-export.v2` | Eine spätere Aktivierung ohne Exportvertrag wäre unvollständig |
| Planpunktlöschung hat keinen Storage-FK | #1370: `planpunkt_geloescht_entscheid_offen` | Ein `ON DELETE CASCADE` auf Dateien würde den Nutzerentscheid umgehen |
| Nutzer kann beliebige private Dateien hochladen | Produktabsicht Abschnittsunterlagen | Auch Pass- oder Ausweisscans sind möglich; das berührt das besondere PO-Gate für sensible Dokumente |

Traveller-Context: Das Ergebnis einer Abschnittsunterlage hängt nicht von Staatsbürgerschaft, Passoption oder Wohnsitz ab. A0 erhebt diese Kontexte nicht. `account_traveller_documents` bleibt ein anderer Vertrag: dort stehen Dokumentart und Gültigkeit, keine Dateiinhalte.

## 4. Architekturvarianten

### V1 – Dateien in `trip_items.metadata` oder Reise-JSON

Verworfen. Metadaten sind auf 8192 Zeichen begrenzt. Reise-JSON und `localStorage` dürfen nach #1370 keine Dokumentinhalte tragen.

### V2 – Öffentlicher Bucket und teilbare URLs

Verworfen. Widerspricht Privat-als-Standard, erzeugt öffentliche Links und macht Dateinamen oder Tokens zur Identität.

### V3 – Nur Metadatentabelle, Bytes in der Datenbank

Nicht empfohlen. Grosse Binärdaten in Postgres erschweren Export, Löschung und Kostenkontrolle. Der bestehende Stack sieht Storage vor, sobald ein Produkt-Bucket entschieden ist.

### V4 – Private Metadatentabelle plus privater Bucket

**Empfohlen.** Metadaten und Bytes bleiben getrennt. Identität bleibt `documentId` plus Reise, Eigentümer und Originalplanpunkt. Objektpfade enthalten nur technische IDs.

### V5 – Gastunterlagen sofort mitübernehmen

Für die erste Installation verworfen. Ohne stabile Planpunktzuordnung wäre die Übernahme still falsch. #1370 bleibt fail-closed.

## 5. Empfehlung

Die spätere Installation, erst nach eigenem TL-/PO-Entscheid, folgt V4:

1. Private Metadatentabelle, Arbeitstitel `trip_item_documents`, gebunden an `trips.id`, die festgehaltene Originalplanpunkt-ID und `user_id`. Eigentum steht auf der Zeile, analog zu den bestehenden Kindtabellen.
2. `original_item_id` ist eine festgehaltene Bindung, kein still löschender Fremdschlüssel. Wird der Planpunkt gelöscht, wechselt die Unterlage nach `planpunkt_geloescht_entscheid_offen`.
3. Privater Bucket, Arbeitstitel `trip-item-documents`, ohne öffentliche URLs. Objektpfad: `{ownerId}/{tripId}/{documentId}`. Kein Dateiname, keine personenbezogene Angabe.
4. Zugriff nur serverseitig nach Prüfung von Eigentümer, Reise und Dokument. Kurzlebige Download-Freigaben dürfen keine öffentliche Identität werden.
5. Zwei-Phasen-Speichern: zuerst Metadaten `speichern_ausstehend`, dann Objekt, dann Bestätigung über Grösse und SHA-256, erst dann `gespeichert`.
6. Löschen erst nach bestätigtem Objektentfernen. Sonst `loeschen_fehlgeschlagen`.
7. Erste Installation nur für angemeldete Konten. Gastunterlagen bleiben gesperrt. Die Gastübernahme bleibt fail-closed, solange Unterlagen existieren oder keine stabile Zuordnung entschieden ist.
8. Reise- und Kontolöschung müssen Storage-Objekte ausdrücklich erreichen. Die bestehende Tabellenkaskade reicht dafür nicht.
9. Export braucht einen eigenen Vertragsentscheid und eine neue Export-Schema-Version. `jetnity.account-export.v2` wird nicht still erweitert.
10. Alle Abschnittsunterlagen gelten als privat und potenziell sensitiv. Keine Inhalte in Logs, Analytics, KI- oder Providerdiensten.

Vorgeschlagene spätere Zusatzgrenzen, weiterhin keine produktive Quota:

- höchstens 80 Unterlagen je Reise
- höchstens 250 MiB je Konto
- unbestätigte Reservierungen nach 24 Stunden bereinigen
- `entscheid_offen` nach 30 Tagen erneut sichtbar machen, nicht still löschen

## 6. Lebenszyklus

Sichtbare Zustände bleiben die sechs Zustände aus #1370:

`ausgewaehlt` → `speichern_ausstehend` → `gespeichert`  
Fehlerwege: `speichern_fehlgeschlagen`, `loeschen_fehlgeschlagen`  
Planpunktlöschung: `planpunkt_geloescht_entscheid_offen`

Interne Speicherphasen, nicht als neue Produktzustände:

- `reserviert`: Metadaten ohne bestätigtes Objekt
- `objekt_geschrieben`: Objekt vorhanden, Bestätigung fehlt
- `bestaetigt`: entspricht `gespeichert`
- `loeschen_objekt`: Löschung läuft, noch kein Erfolg
- `entfernt`: Metadaten und Objekt bestätigt weg

Der interne Speicherzustand und der fachliche Planpunktzustand bleiben getrennt. `planpunktGeloescht` ist ein eigenes Merkmal. Eine Planpunktlöschung setzt `planpunkt_geloescht_entscheid_offen` nur, wenn der Speicherzustand bereits `bestaetigt` war. Ein unbestätigter Vorgang bleibt `speichern_ausstehend` oder `speichern_fehlgeschlagen`. Öffnen und Export prüfen den tatsächlichen Speicherzustand, nicht den überlagerten Anzeigezustand.

Ein fehlgeschlagener Löschvorgang stellt die vorherige Speicherphase wieder her. Nur ein zuvor bestätigtes Dokument wird `loeschen_fehlgeschlagen`. Ein unbestätigter Vorgang wird dadurch nicht bestätigt.

Kein Erfolg ohne bestätigten kanonischen Zustand. Retry mit derselben `clientRef` und demselben Inhalt erzeugt keine zweite `documentId`. Abweichender Retry ist ein Konflikt.

Retention-Vorschlag:

- Gespeicherte Unterlagen bleiben, solange Reise und Eigentümer bestehen und kein Löschentscheid vorliegt.
- Nach Planpunktlöschung bleiben sie entscheidungsoffen.
- Nach bestätigter Reise- oder Kontolöschung bleiben keine Bytes. Ein inhaltsfreier Nachweis darf Aktion, technische IDs und Zeitpunkt halten.
- Unbestätigte Uploads werden bereinigt, nicht als gespeichert gezeigt.

## 7. Unvollständige Speichervorgänge

| Fall | Erkennung | Behandlung |
| --- | --- | --- |
| Reservierung ohne Objekt | Metadaten `speichern_ausstehend` / `speichern_fehlgeschlagen`, kein Objekt | kein Lesen, Retry oder Bereinigung |
| Objekt ohne Bestätigung | Objekt vorhanden, Phase nicht `bestaetigt` | unsichtbar, Retry derselben `clientRef` oder Bereinigung |
| Bestätigte Metadaten ohne Objekt | Referenz ohne Speicherobjekt | ungeklärter Bestandsfall; Metadaten und `documentId` bleiben; kein vollständiger Export und keine vollständige Anzeige |
| Objekt ohne Metadaten | verwaister Pfad | Objekt entfernen |
| Verlorene Antwort nach Bestätigung | Retry derselben `clientRef` | dieselbe `documentId` zurückgeben |

Idempotenzschlüssel: `(ownerId, tripId, clientRef)`. Die Bereinigung entfernt nur unbestätigte Reservierungen und verwaiste Objekte ohne Metadaten. Bestätigte Altbestände ohne Objekt werden nicht zu unbestätigten Uploads umgedeutet und nicht automatisch gelöscht.

## 8. Löschung, Reiselöschung, Export

Dokumentlöschung prüft Eigentümer, Reise, Planpunkt und Dokument. Erfolg erst nach bestätigtem Fehlen des Objekts.

Planpunktlöschung löscht keine Datei still. Der Nutzer entscheidet später: löschen oder an der Reise behalten. A0 empfiehlt, das Behalten an der Reise als sichtbaren entscheidungsoffenen Zustand zu führen, nicht als neue Planpunktbindung.

Reiselöschung: zuerst alle Unterlagen der Reise samt Objekten, dann die Reise. Scheitert ein Objektlöschen, gilt die Reise nicht als datenschutzseitig gelöscht.

Kontolöschung: dieselbe Pflicht für alle Eigentümerobjekte. `ON DELETE CASCADE` von `auth.users` auf `trips` entfernt keine Storage-Objekte.

Export-Vorschlag für einen späteren Vertrag:

- nur der Eigentümer
- Metadaten plus Dateien
- keine öffentliche URL
- unvollständig, sobald eine bestätigte Referenz kein Objekt hat
- eigene Schema-Version, nicht `v2`

Nachweisbarkeit ohne Inhalt: Auditzeilen nennen `documentId`, `tripId`, `originalItemId`, `ownerId`, Zustand und Aktion. Keine Bytes, keine Dateinamenpflicht, keine OCR-Felder.

Rechtlicher Rahmen: DSGVO und CH-DSG sind hier Produktpflichten für Privatheit, Auskunft, Löschung und Nachweis. A0 ist keine Legal-Feststellung und keine Konformitätsbehauptung.

## 9. Gastübernahme

Heutiger Stand:

- Gäste speichern genau eine Reise im Browser.
- `alsNutzlast` sendet keine Planpunkt-IDs.
- `reise_anlegen()` fügt Planpunkte ohne Client-ID ein; die Datenbank vergibt neue UUIDs.
- #1370 verbietet Dokumentinhalte in der Gastpersistenz und sperrt die Übernahme fail-closed.

A0-Empfehlung für die erste Installation:

- Keine Gastunterlagen, kein Objekt, kein `localStorage`-Inhalt.
- Übernahme ohne Unterlagen bleibt der heutige Reiseweg.
- Sobald Unterlagen existieren, bleibt die Übernahme gesperrt.

Spätere verlustfreie Übernahme, eigener Entscheid, braucht eine stabile Zuordnung `alte originalItemId → neue trip_items.id`. Zulässig ist nur eine technische Abbildung aus dem Übernahmevorgang. Unzulässig bleiben Titel, Position und Datum.

Konfliktfälle:

| Fall | Verhalten |
| --- | --- |
| Unterlagen ohne Zuordnung | fail-closed, Entwurf bleibt |
| fehlende Zuordnung einer `originalItemId` | fail-closed |
| Retry derselben `client_ref` nach erfolgreicher Reiseübernahme | keine zweite Reise, keine zweite `documentId` |
| Eigentümerwechsel | `ownerId` wird das Konto; Gastkennung bleibt keine Authority |
| Konto hat bereits eine andere Reise | keine stille Zusammenführung über Titel |

## 10. Kostenmodell

Jetzt: CHF 0. Keine Tabelle, kein Bucket, keine Policy, kein Provider, keine Dateiübertragung.

Szenarien unverändert aus #1370, weiterhin keine Kontingentbehauptung:

| Szenario | Dateien je Reise | mittlere Dateigrösse | Reisen | Speicherbedarf |
| --- | ---: | ---: | ---: | ---: |
| klein | 4 | 0,4 MiB | 100 | 160 MiB |
| mittel | 12 | 1,0 MiB | 1 000 | 12 000 MiB |
| hoch | 20 | 4,0 MiB | 1 000 | 80 000 MiB |

Live-Kontingente und Abrechnungspreise: **BLOCKED**. A0 liest keine Anbieterpreise und bucht keine Ressource.

## 11. Spätere verbindliche Abnahmekriterien

Diese Kriterien gelten erst für eine spätere Installation. In A0 sind sie Prüfmuster, keine produktiven Nachweise.

1. Jede Unterlage ist an `documentId`, `tripId`, `originalItemId` und `ownerId` gebunden.
2. Speichern und Löschen melden Erfolg nur nach bestätigtem Objektzustand.
3. Retry derselben `clientRef` bleibt idempotent; abweichender Inhalt ist ein Konflikt.
4. Verwaiste Objekte und unbestätigte Reservierungen sind erkennbar und bereinigbar.
5. Planpunktlöschung erzeugt `entscheid_offen` und keine stille Dateilöschung.
6. Reise- und Kontolöschung entfernen die zugehörigen Objekte nachweisbar.
7. Export ist eigentümergebunden, vollständig oder ausdrücklich unvollständig, ohne öffentliche URL.
8. Gastübernahme mit Unterlagen bleibt gesperrt, bis eine stabile Planpunktzuordnung entschieden und geprüft ist.
9. RLS und Storage-Policies gelten nur für den Eigentümer. Fremdzugriff ändert keinen Bestand.
10. Keine Dokumentinhalte in Logs, Analytics, Gastpersistenz oder `trip_items.metadata`.
11. Produktive Storage-, RLS- und Bucket-Nachweise laufen gegen die installierte Umgebung, nicht gegen dieses Offline-Modell.
12. Aktivierung bleibt ein eigener TL-/PO-Entscheid, einschliesslich des besonderen Gates für sensible Dokumente.

## 12. Offline-Nachweise dieses Slices

Prüfung: `node scripts/abschnittsunterlagen-storage-a0/pruefen.mjs`

Das Paket liest den bestehenden Vertrag, prüft Pin-Hashes, führt synthetische Fälle A01–A30 aus und schreibt Evidence nach `scripts/abschnittsunterlagen-storage-a0/evidence/` mit `SHA256SUMS`.

A0-R1.1: A23 und A24. Bestätigte Referenzen ohne Objekt bleiben ungeklärte Bestandsfälle. Die Bereinigung entfernt nur unbestätigte Uploads.

A0-R1.2: A25 bis A28. Planpunktlöschung und fehlgeschlagene Löschung verändern keinen unbestätigten Speicherzustand zu einem bestätigten Dokument. Die sechs Produktzustände aus #1370 bleiben unverändert.

A0-R2.1: A29. Fremde Planpunktlöschung ändert keinen Bestand.

A0-R2.2: A30. Retry bei fehlendem Objekt meldet keinen Speichererfolg und legt keine neue Dokumentidentität an.

Produktive Storage-, RLS-, Bucket-, Export- und Kontolöschungsnachweise: **NOT_RUN**. Live-Kontingent: **BLOCKED**. Native Safari: **NOT_RUN**.

## 13. STOP

Keine Installation. Keine API. Keine Aktivierung. Kein Ready. Kein Merge. Die spätere tatsächliche Storage-Implementierung braucht einen eigenen TL-/PO-Entscheid.
