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

## Schreibkorridor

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

1. `VERCEL_ENV` nicht `production` ist und die Umgebung Preview oder lokale Nicht-Production ist,
2. `AIRALO_P2_PREVIEW=1`,
3. `AIRALO_P2_PREVIEW_SCHUTZ=vercel-sso`.

Production bleibt auch bei gesetztem Flag geschlossen: 0 Feedabrufe, geschlossene Ansicht, Feed-Endpunkt 404.

Standard aller Schalter: aus. Kein Cron, kein Polling, kein Lasttest. Ein späterer echter Abruf ist ein einzelner manueller POST.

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

## Abnahme auf diesem Head

F01–F15 und L01–L18 sind mit Fixtures technisch geprüft, soweit lokal möglich. Android/TalkBack: `NOT_RUN`, kein Blocker. Echter Feedabruf: `NOT_RUN`. Live-Aktivierung: nein.
