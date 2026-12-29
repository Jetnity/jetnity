# AIRALO-P2 – Geschützte Feed-Preview und native Link-only-Integration

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», AIRALO-P2-PREVIEW + AIRALO-P2-LINK  
Branch: `feat/airalo-p2-link-20261229`  
Basis: `547e5bcccf0eeef9b2f36496e43e1ac8d03a73ce`  
Basis-Tree: `10c68ea239873a7d87344ab7e6661f7623614b15`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil der Schreibkorridor diese Datei nicht erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

## Zustände

- AIRALO-P1-FEED: `PREPARED_DISABLED`
- AIRALO-P2-PREVIEW: `PREPARED_DISABLED`
- AIRALO-P2-LINK: `PREPARED_DISABLED`
- AIRALO-P3-PRICES: `HOLD`

Keine gemeinsame Provider-Aktivierung. FLUG-INLINE-P2 bleibt separat gesperrt.

## Schreibkorridor des ursprünglichen PR

- `components/trips/organisieren/Organisieren.tsx` – nur der geschlossene P2-Einbindungspunkt
- `components/trips/organisieren/esim-link/**`
- `lib/trips/airalo-p2-link/**`
- `lib/providers/airalo-link/**`
- `scripts/airalo-p2-link/**`
- `app/airalo-feed-preview/**`
- `docs/WORKSPACE_AIRALO_P2_LINK_2026-12-29.md`

AIRALO-P1-Dateien bleiben bytegleich. Datenschutzseite, Consent-Kern, CI, Dependencies, DB, Auth und RLS unverändert.

## F01 – Offizielle Quelle

Quelle: [Travelpayouts – Data from Airalo](https://support.travelpayouts.com/hc/en-us/articles/17131439719826)

Die Hilfe beschreibt zwei Google-Merchant-XML-Feeds. Empfohlen ist der neue, erweiterte Feed mit `g:id`, `g:title`, `g:link`, `g:image_link`, `g:price`, `g:google_product_category`, `g:brand`, `g:description`, `g:condition`, `g:availability`, `g:product_type`, `g:mpn`, `g:sale_price`, `g:is_bundle`.

`g:title` ist dokumentiert als Betreibername, Datenvolumen und Gültigkeit. Länder- und Regionsfelder sind in der öffentlichen Feldliste nicht enthalten und werden nicht geraten.

Die öffentlichen Download-Ziele liegen auf `www.airalo.com` bzw. einem Google-Drive-Download. Die konkrete Abruf-URL und eine allfällige Drive-Datei-ID gehören nur in geschützte Server-Einstellungen des freigegebenen Preview-Deployments, nicht ins Repository.

Zugriffsvoraussetzung laut Hilfe: Travelpayouts-Konto und Anschluss an das Airalo-Programm. Feed-Links sind keine Affiliate-Links.

Der erste echte Feedabruf bleibt `NOT_RUN` bis TL/Release Quelle, Programmberechtigung, Zugriffsschutz und CHF 0 bestätigt. Die tatsächliche Feed-Aktualität bleibt bis dahin `NOT_RUN`.

## Preview-Schutz

Bestehende kostenfreie Vercel Deployment Protection ist auf Preview-Hosts aktiv: unauthentifizierte Anfragen an einen aktuellen Preview-Host wurden am 29.12.2026 mit HTTP 302 auf Vercel SSO umgeleitet. Es wurde kein neuer öffentlicher Preview-Link und kein Bypass erzeugt.

Der Server öffnet die Preview nur wenn:

1. weder `VERCEL_ENV` noch `NODE_ENV` auf `production` steht und die Umgebung Preview oder lokal Development/Test ist,
2. `AIRALO_P2_PREVIEW=1`,
3. `AIRALO_P2_PREVIEW_SCHUTZ=vercel-sso`.

Production bleibt auch bei gesetztem Flag geschlossen: 0 Feedabrufe, geschlossene Ansicht, Feed-Endpunkt 404.

Standard aller Schalter aus. GET und POST liefern immer 404. Kein Cron, Polling, Retry oder Abruf beim Öffnen. Auch ein Preview-Build mit NODE_ENV=production bleibt geschlossen.

### R2 – Operator und Snapshot

Nur nach separater TL-Freigabe in einer geschützten Nicht-Production-Umgebung. Nur der Operator erhält die geschützte Quellkonfiguration. `AIRALO_P2_SNAPSHOT` muss auf `/var/tmp/jetnity-airalo-p2/snapshot.json` zeigen. Operator und Preview benötigen dieselbe effektive Benutzer-ID. Der manuelle Einstieg ist `node --import ./scripts/server-only-test-register.mjs --import tsx scripts/airalo-p2-link/einzelabruf.ts --tl-freigegeben`. Die Registrierung löst den Next-Import server-only für Node auf. Die Datei wird vor dem Abruf exklusiv mit Modus 0600 reserviert. Auch nach Fehlern bleibt der Pfad gesperrt. Maximal 2 000 000 Bytes beim Lesen, 8 Sekunden, höchstens drei geprüfte Weiterleitungen.

LIVE bezeichnet nur den Operatorabruf. Die Seite zeigt ausschliesslich SNAPSHOT (bei Testursprung ausdrücklich synthetisch) oder ohne konfigurierten Pfad FIXTURE. Eine fehlende oder ungültige konfigurierte Datei schliesst die Seite. Nur Beträge und Währungen, Datenmenge, Laufzeit, Verfügbarkeit, validierte Zeitfelder, Herkunft und Zähler bleiben erhalten. Nummerierung und Überschrift werden lokal erzeugt. Keine Original-IDs, freien Texte, Links oder XML im Snapshot.

Quelldatum und Abrufzeit bleiben getrennt. Konservative Bestätigung nur am selben UTC-Kalendertag mit Quelle ≤ Abruf ≤ jetzt. Nur ISO-Kalenderdaten und ISO-Zeitstempel mit Zone werden bewertet. Kalendertage schliessen den Endtag ein. Gültige Aktionen erfordern beide Grenzen und bestätigte Aktualität. Die Seite prüft das beim Lesen erneut. Unterschiedliche XML-Blöcke je ID sperren die gesamte Gruppe einschliesslich ungültiger Kopien.

## Link-only

Produktfläche bleibt unsichtbar. Harness zeigt «Internet unterwegs», Anbieter Airalo, CTA «eSIM-Angebote ansehen». Affiliate-Hinweis nur im aktiven Affiliate-Zustand: «Partnerangebot · Jetnity kann eine Provision erhalten.»

Vorlage: `https://tp.media/r?marker=804084&trs=599224&p=8310&u=LINK&campaign_id=541`. Tests nutzen synthetische Kennungen und `https://airalo-p2.invalid/synthetisch/…`. Affiliate nur bei synthetisch erteilter Marketing-Einwilligung. Direktlink nur im Harness, nicht produktiv.

## L18 – Release-Vorbereitung, keine Rechtsgarantie

Vor einer späteren öffentlichen Aktivierung fehlen unter anderem:

- Datenschutzangaben zu AirGSM Pte Ltd / Airalo, soweit eine sichtbare Partnerfläche oder Weiterleitung entsteht
- Ergänzung der Travelpayouts-Angaben über die bestehende Flugsuche hinaus, falls Affiliate-Weiterleitung oder Feedabruf personenbezogene Verbindungsdaten erzeugen
- CMP-/Affiliate-Nachweis, dass Marketing-Einwilligung vor dem Setzen eines echten Affiliate-Ziels vorliegt; CONSENT-P1 bleibt ein eigener Slice
- Nachweis der Programmberechtigung und des ersten kontrollierten Feedabrufs
- TL-/PO-Entscheid zur nicht monetarisierten Direktverlinkung

FLUG-INLINE-P2 bleibt separat gesperrt, weil die eingebettete Travelpayouts-Flugsuche ein eigener Widget-, Consent- und Aktivierungspfad ist und nicht durch Airalo-Link oder Feed-Preview mitfreigeschaltet werden darf.

## R2-F1 – TL-Pflichtkorrekturen

Ausgangs-Head `6b38a8f0b80763ae54926bad34e7f1de2f23a0a8`. Nur die vier Pflichtbefunde.

- F102: Ein belegtes vergangenes Aktionsende ohne Startdatum gilt als abgelaufen. Unbekannter Beginn gibt keinen aktuellen Aktionspreis frei. Parser und Snapshot verwenden dieselbe Zeitprüfung.
- F103: Die Feed-Diagnose akzeptiert HTTPS-Airalo-Webziele unabhängig von der Affiliate-Allowlist. Verworfene Sätze werden nach Grund gezählt. Affiliate-Ziele und Consent bleiben unverändert.
- F104: Der manuelle Einzelabruf schreibt nur den festen privaten Pfad `/var/tmp/jetnity-airalo-p2/snapshot.json`. Weiterleitungen brauchen HTTPS ohne Port und ohne Hash. Die Abrufroute bleibt 404. Kein automatischer Zweitversuch.
- Echter Feedabruf bleibt `NOT_RUN`. Production-Sperre unverändert.

## R2-F2 – Testisolation und Aktionszeiträume

Ausgangs-Head `8848591a364dd6da8759ac2e688803d4935cbbf3`, Tree `6ec125068998e2f0792fee1b2a851de0fb467472`.

- **F201** · Jeder synthetische Durchlauf erhält ein eigenes privates Verzeichnis über `mkdtemp`. Der Testkontext bindet Operator und Seitenaufruf an genau diesen Pfad und verlangt beim Abruf einen simulierten Transport. Die Bereinigung betrifft nur das eigene temporäre Verzeichnis. Screenshots bleiben separat in einem privaten Verzeichnis, dessen Name im Testprotokoll steht.
- **F202** · Ein fehlender Snapshot-Ordner wird ohne rekursive Verzeichnisanlage erstellt. Vor der Reservierung und beim Lesen werden Verzeichnistyp, effektive Eigentümer-ID, Modus 0700 und der aufgelöste Pfad geprüft. Eine vorhandene Reservierung blockiert jeden weiteren Schreibversuch. Nur reguläre Dateien mit derselben Eigentümer-ID, Modus 0600 und genau einem Link sind zulässig. Der Operator entfernt auch nach Abbruch keine Reservierung.
- **F203** · `Beginn/` bleibt unbekannt. Ein einzelnes Enddatum und `/Ende` werden nach Ende als abgelaufen bewertet, sonst als unbekannt. Beide unvollständigen Varianten sperren den Kaufpreis. Der Vertrag vergleicht Beginn, Ende, Status und Preisfreigabe vor und nach dem Speichern in 17 Fällen.
- **F204** · Beide Production-Varianten müssen vor und nach einer Reservierung ausdrücklich `GESCHLOSSEN` melden. Die Seite muss den Grund `PRODUCTION` liefern. Der Abruf prüft den unveränderten Location-Wert vor der URL-Normalisierung, damit auch ein explizites `:443` gesperrt bleibt.
- **F205/F206** · Die Rohprotokolle, Browserergebnisse, SHA-Prüfungen und der CI-Stand gehören ins Evidence-ZIP zum Folgecommit. WebKit lokal `NOT_RUN`, da die Playwright-Binärdatei fehlt. Keine echte Feed-Anfrage oder Produktfreigabe. AIRALO-P1, Affiliate-Ziele, Consent und Freigabeschalter bleiben unverändert.

## R2 – Nachprüfung

Ausgangs-Head `1e193a8da22d53aaa10467ec034401739a19caaf`. Organisieren und Seitenliste gehören nur zum vorbestehenden Diff. R2 prüft den engeren Korridor gegen diesen Head.

Der Bestand nennt F01 und L18 einzeln. Für die übrigen Nummern dient folgende Zuordnung der technischen Nachprüfung, ohne eine externe TL-Prüfliste vorwegzunehmen.

| Bereich | Prüfpunkte | Nachweis |
| --- | --- | --- |
| F01–F05 | F01 dokumentierte Quelle, F02 Feedfelder, F03 Startquelle, F04 Weiterleitungen, F05 Einzelabruf | Vertrag, Abruf, Produktion. Reale Quelle ungeprüft |
| F06–F10 | F06 Streamlimit, F07 XML/XXE, F08 Pflichtfelder, F09 Dubletten, F10 Originalwährung | Abruf und Vertrag |
| F11–F15 | F11 Quelldatum, F12 Abrufzeit, F13 Aktionen, F14 Snapshot bis Seite, F15 Produktionssperre | Vertrag, Produktion und Browser |
| L01–L05 | L01 Produkt aus, L02 fünf Tabs, L03 Titel, L04 CTA, L05 Anbieter | Isolation und Browser |
| L06–L10 | L06 Länder lokal, L07 Mehrfachwahl, L08 fehlende Ziele, L09 Zielvergleich, L10 einfache Kodierung | Vertrag und Browser |
| L11–L15 | L11 feste Vorlage, L12 keine Reiseparameter, L13 Einwilligung, L14 Widerruf, L15 Hinweis | Vertrag und Browser |
| L16–L18 | L16 Nutzeraktion und Referrer, L17 Direktlink im Harness, L18 Release-Voraussetzungen | Vertrag und dokumentierte offene Freigaben |

Nur die exakten öffentlichen Webziele für Japan und Thailand aus den beiden P2-Fixtures sind zugelassen. Weitere Feed-Ziele bleiben bis zum Einzelnachweis ausgeschlossen. Die historische Matrix bleibt bestehen. Zusätzliche Snapshot-Bilder bei 1440 und 390 px in beiden Modi. WebKit lokal `NOT_RUN` (Download HTTP 403). Laufdetails im SHA-gebundenen Evidence-Paket.

## Ursprünglicher Stand

F01–F15 und L01–L18 sind mit Fixtures technisch geprüft, soweit lokal möglich. Android/TalkBack: `NOT_RUN`, kein Blocker. Echter Feedabruf: `NOT_RUN`. Live-Aktivierung: nein.
