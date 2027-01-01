# Jetnity – Design-System

> **PO-Direktauftrag 25.12.2026 – Gesamt-Überarbeitung (ADR-0281):** Zwei neutrale Darstellungen für alle Seiten (2.1, 6.27), neue Übersicht mit genau einem Platz je Information (6.11), ruhige Buchungs- und Preisangaben (6.4, 6.5), beschriftete Navigation (7.11). Ältere Abschnitte, die eine weisse Kopfzeile im Dunkeln, helle öffentliche Seiten oder Versalien-Kicker vorschreiben, sind damit ersetzt. [Bericht](docs/JETNITY_AIRBNB_OVERHAUL_2026-12-25.md)

## 10.12.2026 – Änderungen ausprobieren

«Änderung ausprobieren» öffnet dieselben Eingaben wie «Direkt bearbeiten». Aktueller Plan und Variante haben ausgeschriebene Überschriften. Mobil stehen sie untereinander, auf breiten Ansichten nebeneinander. Befunde sind nach ihrer Veränderung gruppiert. Farbe allein vermittelt kein Urteil. Die Rückkehr in den Workspace verwendet den vorhandenen Dialog. [Fachlicher Vertrag](docs/WORKSPACE_CHANGE_IMPACT_V2.md).

## 08.12.2026 – Reiseprüfung und nächste Schritte

«Als Nächstes» zeigt bis zu vier Schritte (6.11). Weitere bleiben aufklappbar. Was sich nicht prüfen lässt, steht im Bericht «Reise prüfen». Die Reiseprüfung führt zum betroffenen Tag, Eintrag oder zur reisenden Person. Beim Zurückgehen erhält die auslösende Schaltfläche den Fokus. [Vertrag und Prüffälle](docs/WORKSPACE_TRIP_AUDIT_V2.md).

## 05.12.2026 – Vier Bereiche innerhalb eines Aufenthalts

TL-Nachkorrektur: Auch ein Titel mit nur einem Zeichen erhält eine tatsächlich klickbare Fläche von mindestens 44 × 44 px; lange Titel umbrechen innerhalb der Karte. Die Reihenfolge folgt dem angezeigten lokalen Datum und der zugehörigen Uhrzeit, bei Ankunft der Ankunftszeit. Flugteile zeigen ihren eigenen Start-/Zielbezug und Zeitpunkt, öffnen aber denselben Originaleintrag; ein vorhandener Preis gilt ausdrücklich für alle Flugteile dieses Eintrags zusammen. Widersprechende gespeicherte Orts- und Tageszuordnungen bleiben mit einem verständlichen Hinweis unter «Weitere Einträge» sichtbar.

Die Etappenübersicht verwendet die bestehenden neutralen Hell-/Dunkel-Tokens für vier ruhige Karten: Ankommen, Hier bleiben, Hier unternehmen, Weiterreisen. Titel und «Bearbeiten / einplanen» öffnen den bestehenden Eintrag; Reiseabschnitte werden nicht dupliziert. Fehlende Zuordnung, Datum, Uhrzeit, Reisedauer und Preis bleiben ausdrücklich offen. Native Auswahlmenüs behalten ihre Semantik und erhalten auch in WebKit eine mindestens 44-px-hohe Feldfläche. Mobil einspaltig mit umbrochenen Texten, keine neue Hauptnavigation. Lokale Reflow-Nachweise ersetzen nicht die separate Work-Sichtabnahme. [Prüfstand](docs/WORKSPACE_AUFENTHALT_REISEABSCHNITTE_2026-12-05.md).

> **PO-Nachtrag 24.11.2026: ausschliesslich Hell und Dunkel.** Die ältere Option «Grünes Design» ist aufgehoben. Der Workspace verwendet nur «Hell» und ein neutral-anhrazitfarbenes «Dunkel»; Marken-Grün darf Akzent bleiben, ist kein eigenes Farbthema. Eine bisher gespeicherte Browserpräferenz `jetnity:workspace-theme:v1=green` wird ohne Nutzerkonto-, Login-, Datenbank- oder Reiseänderung auf `dark` migriert. Der Umschalter steht seit PR A (26.11.2026) im Menü unter «Darstellung» (zuvor in der Kopfzeile), dazu «Darstellung» in den Konto-Einstellungen; beide bieten nur Hell/Dunkel. Das bisherige separate Admin-«System» entscheidet nur zwischen Hell und Dunkel. Ältere Passagen und Screenshots für `green` bleiben historische Belege und sind nicht mehr der aktuelle Abnahmestandard; die übrige #1264-Typografie, Bausteine, Abstände, Buttons, Fokussierung und Bewegung gelten unverändert. Neue Work-Screenshots sind 320/390/1280 px in beiden aktuellen Themen. Keine Production-Installation durch diese Änderung.

> **PO-Go 26.11.2026 – Premium-Redesign, PR A (gemeinsame Kopfzeile, Reisekopf, Bildnachweis):**
> Eine Kopfzeile für Startseite, Reiseplanung, Meine Reisen, Reise und Konto (7.13), ein
> Reisekopf aus echten Reisedaten in allen fünf Ansichten (6.2), Darstellung Hell/Dunkel im
> Menü, ein Bildnachweis direkt am Foto (6.26) und genau eine feste Leiste unten (6.12 ist
> entfallen). Kein zweites Design-System: nur die vorhandenen `--jet-*`-Tokens und die
> Arbeitsbereich-Schicht, dazu vier eigene Textfarben für Bildköpfe (`--reisekopf-*`).
> [DECISIONS.md](DECISIONS.md) ADR-0248 · [Status](docs/ACTIVE_WORK_STATUS.md).

> **PO-Go, 20.11.2026 – UI/UX-Feinschliff der ganzen App, Etappe 1 (gemeinsames Design-System):**
> Feste Stufen für Schrift (4.1), Ecken und Schatten (5.2), ein Grundton für alle
> Seiten (6.1), gemeinsame Bausteine in `components/ui` (6.2–6.9) und eine
> einzeilige Kopfzeile bis zur Tablet-Breite (7.13). Die heutige Systemschrift
> bleibt (PO-Entscheid). Alle fünf Reise-Ansichten tragen denselben
> Reisekopf; Reiseplan und Organisieren behalten darin ihr Ortsbild (PO-Rückmeldung
> 21.11.: Live-Vergleich, Foto-Köpfe zurück, siehe 6.2). Diese
> Regel ersetzt die frühere Review-Korrektur „Sehr schmale Header geben dem
> Reisetitel eine eigene Zeile“: Der Titel steht jetzt im Reisekopf. Menü bleibt
> beschriftet, Konto und Mond/Sonne bleiben reine Symbole mit zugänglichem Namen.
> [Analyse und Plan](docs/UI_UX_FEINSCHLIFF_PHASE1_ANALYSE_2026-11-20.md) ·
> [DECISIONS.md](DECISIONS.md) ADR-0229.

> **PO-Auftrag, 21.11.2026 – Abschluss-Schliff:** Die Weiss-Mint-Schicht wird weicher und
> warm-anthrazit (2.1), Tiefe hat drei Stufen (5.2), Zustände haben weiche Übergänge (5.3),
> und es gibt vier sanfte Statusfamilien für bestätigt, geschätzt, Handlung nötig und noch
> nicht geprüft (2.2). Markenflächen, H1 und Bildwelt bleiben. Nur Aussehen und Texte.
> [DECISIONS.md](DECISIONS.md) ADR-0240 · [Durchsicht](docs/ABSCHLUSS_SCHLIFF_2026-11-21.md).

> **10.11.2026 – Reiseplan und Atlas:** Auf grossen Bildschirmen stehen Etappenliste und Reisekarte nebeneinander. Auf schmalen Bildschirmen wechselt man zwischen Plan und Karte. Im persönlichen Atlas zeigen Flächen und Muster besuchte und geplante Länder. Die Länderauswahl öffnet neben der Karte oder am unteren Bildschirmrand die zugehörigen Besuche und Reisen.

> **Owner-Auftrag, 02.11.2026 – Mietwagen Layout 1:** Suche zuerst in einer weißen Karte mit zwei mintfarbenen Gruppen für Stationen und Mietzeitraum, darunter Fahrerangaben und primäre Suchaktion. Ergebnisse bilden ein eigenes Raster: eine Spalte mobil, zwei ab 640px, drei ab 1280px, vier ab 1536px. Gleiche Bildflächen, lesbarer Gesamtpreis und ausgerichtete Aktionen unterstützen den Vergleich. Datum und Uhrzeit stehen unter 1024px untereinander. Fehlende Anbieterbilder erhalten einen neutralen Platzhalter. Angebotsdetails gruppieren Bild/Preis, Bedingungen und Stationen; zusätzliche Angaben sind aufklappbar. Leerer Bestand bleibt kurz, manuelle Erfassung startet geschlossen. Die vier Organisationskategorien bleiben oberhalb des Inhalts. [Prüfstand](docs/RENTAL_SEARCH_LAYOUT_1_EVIDENCE_2026-11-02.md).

> **Owner-Korrektur, 02.11.2026 — Homepage Reiseintelligenz 2:**
> Die Darstellung rückt Jetnitys zusammenhängende Reisebegleitung in den Mittelpunkt.
> Der bewährte H1/Bali-Hero bleibt; darunter folgt direkt ein bedienbares Beispiel
> mit ursprünglichem Plan, Flugänderung und angepasstem Tag. Keine automatisch
> ablaufende Animation, kein externer Abruf. Drei ruhige Fähigkeitskarten zeigen
> Machbarkeit, persönliche Einreisevorbereitung und Gesamtkosten; die mittlere
> Karte ist dunkelgrün. Die Homepage-Kopfleiste ist deckend weiß. Alle Schritte
> sind per Tastatur erreichbar, Text muss auch bei 320px und 200% umbrechen.
> Die bisherige Final-1-Reiseplaner-Definition wird ersetzt; sichtbare Sprache
> nennt Jetnity selbst, keine technische Modellkategorie.
> [Auftrag](docs/HOMEPAGE_REISEINTELLIGENZ_2_TASK_2026-11-02.md).

> **Owner-Auftrag, 02.11.2026 – Homepage Final 1:** Positive Kundensprache ersetzt
> sichtbare Entwicklungsstatus-Listen. Der bestehende Dunkelgrün/Lime-Hero erhält
> eine klare Reiseplaner-Definition; das bewährte Bali-Bild erscheint auch mobil
> unter dem echten Formular. Fünf ruhige Reisebereich-Karten, eine klar benannte
> Portugal-Beispielreise mit Route und Tagesplan sowie native FAQ erklären das
> Produkt. Bestehende Weiß/Mint-Palette, Bildassets und H1 bleiben. Öffentliche
> Navigationsziele sind Ablauf und Fragen; der alte `#pro`-Anker bleibt kompatibel.
> Öffentliches Header-/Footer-Linkziel mindestens 44px, keine zusätzliche
> Client-Animation. Ein begrenzter, umbrechender Inspirationslink schützt auch
> 320px bei 200%-Schrift; kein globales Abschneiden zur Overflow-Kaschierung.
> [Auftrag](docs/HOMEPAGE_FINAL_1_TASK_2026-11-02.md) ·
> [Prüfstand](docs/HOMEPAGE_FINAL_1_EVIDENCE_2026-11-02.md).

Stand: 22. August 2026
Status: Farbsystem und Responsive-Regeln verbindlich

> **Owner-Auftrag, 02.11.2026 – weiße Workspace-Navigation:** Header einschließlich
> Logo spannt die gesamte Breite auf. Header und Sidebar bleiben in Hell und Grün
> deckend weiß. Desktop startet mit einer 4,5rem-Symbolleiste; Hover öffnet sie als
> 14rem-Überlagerung, ohne den Inhalt zu verschieben. Beim Verlassen schließt sie
> auch nach einem Mausklick. Tastaturfokus öffnet die Beschriftungen, Escape schließt;
> Touch-Desktops besitzen einen Symbolschalter. Mobile behält Menü, Fokusfalle und
> untere Bereichsnavigation. Separate Hinweisblasen und manuelle Collapse-Schrift
> entfallen. Konto sowie Mond/Sonne verwenden nur Symbole mit zugänglichen Namen.
> Diese Vorgaben ersetzen die unten historisch dokumentierte Glas-Navigation und
> die sichtbaren Hell/Grün-Beschriftungen; die Inhalts-Paletten bleiben bestehen.
> Quellenhinweise sind über „Datenquellen & Lizenzen“ im Kontomenü erreichbar.
> [Auftrag](docs/WORKSPACE_NAVIGATION_1_TASK_2026-11-02.md) ·
> [Prüfstand](docs/WORKSPACE_NAVIGATION_1_EVIDENCE_2026-11-02.md).

> **Owner-Auftrag, 02.11.2026 – einheitliches Organisieren auf Desktop:**
> Flüge, Unterkunft, Aktivitäten und Mobilität verwenden dieselbe Anordnung:
> Die vier Kategorien stehen oberhalb des jeweiligen Inhalts, beide über die
> gesamte Inhaltsbreite. Der Abstand bleibt beim Kategorie- und Suchwechsel
> gleich. Es entsteht keine zusätzliche Sticky-Navigation. Die kompakte
> Navigation und die Reiseplan-Aufteilung behalten ihre bestehenden Regeln.
> Der Citrus-Akzent am Aktivitäten-Kartenkopf folgt der Kartenrundung; nur die
> Dekoration wird beschnitten, nicht Formulare, Auswahllisten oder Fokusrahmen.
> [Auftrag](docs/ORGANISIEREN_DESKTOP_1_TASK_2026-11-02.md) ·
> [Prüfstand](docs/ORGANISIEREN_DESKTOP_1_EVIDENCE_2026-11-02.md).

> **Freigegebener Darstellungsumbau, 30.10.2026 – PR #1092 live:**
> Der gemeinsame Reise-/Kontorahmen nutzt auf ausdrücklichen Wunsch des Product
> Owners eine leicht transparente grüne Seitenleiste und einen schmalen Header.
> Die Ausnahme betrifft diesen Workspace (`components/workspace/workspace.css`),
> verwendet bestehende Farbtokens und bietet eine deckende Reduced-Transparency-
> Alternative. Desktop: ausklappbare Beschriftung oder Symbolleiste mit Hover-/
> Fokustext. Mobil: beschriftetes Menü und Reisebereiche; bei grossem Text stehen
> Navigation und Header im Dokumentfluss. Homepage bleibt unverändert; fachliche
> Logik bleibt erhalten. [Auftrag](docs/UNIFIED_WORKSPACE_1_TASK_2026-10-30.md).
> **Visuelle Nacharbeit nach Owner-Abgleich:** Der Rahmen allein entsprach noch
> nicht dem freigegebenen grünen Entwurf. `workspace-surfaces.css` gleicht daher
> auch die Inhaltsflächen an: bestehendes `night-800` als Grund, `brand-900` als
> Karte, `brand-800` als angehobene Fläche, `surface-50`/`ink-400` als Schrift und
> `ink-400` mit Alpha als Rahmen. Keine neue Palette. Kompakter Reisekopf,
> vollständiges Jetzt-wichtig-Panel mit Reiseprüfung im Fuss und Routen-Einstieg
> verwenden bestehende Daten/Handler. Speicher- und Fehlerzustände bleiben sichtbar.
> Providerframes und öffentliche Seiten werden nicht umgefärbt.
> Review-Korrektur: Mobile-Menü bleibt sichtbar beschriftet. Sehr schmale Header
> geben dem Reisetitel eine eigene Zeile. Bei grossem Text darf das Kontomenü im
> Seitenfluss stehen; sämtliche Einträge bleiben erreichbar. Zielnavigation
> übergibt den Fokus an den Inhalt, blosses Schliessen zurück an den Auslöser.
>
> **Owner-Nachtrag: Hell als Standard, Grün per Header-Schalter.** Der Workspace
> beginnt mit den bestehenden hellen Jetnity-Flächen, unabhängig vom Systemmodus.
> „Grün“ aktiviert die oben beschriebene grüne Palette; „Hell“ stellt die helle
> Ansicht wieder her. Die Wahl wird als optionale lokale Browserpräferenz gemerkt.
> Bei gesperrtem Speicher funktioniert der Wechsel innerhalb der offenen Ansicht.
> Heller Nebentext verwendet `ink-900`, damit auch auf `surface-100` ausreichend
> Kontrast bleibt. Layout, Daten und Aktionen sind in beiden Ansichten identisch.
> [Folgeauftrag](docs/WORKSPACE_THEME_1_TASK_2026-10-30.md).

Die Jetnity-V2-Markenwirkung darf nicht stillschweigend verändert werden ([AGENTS.md](AGENTS.md) Regel 11). Neue Komponenten verwenden ausschließlich die hier definierten Tokens.

---

## 1. Markencharakter

- tiefes Dunkelgrün als Träger der Marke
- hochwertiges Primärgrün
- Lime-/Gelbgrün als **gezielter** Akzent, nie als Fläche
- warmes Creme und Off-White statt kaltem Weiß
- zurückhaltende helle Grünflächen
- große, hochwertige Typografie
- viel Weißraum
- ruhige Premium-Wirkung, mobile-first

**Ohne Freigabe nicht erlaubt:** Blau oder Violett als Hauptfarbe, AI-Gradient-Look, Neon-SaaS-Look, unnötiger Glassmorphism, überladene Dashboards, generische Template-Ästhetik.

---

## 2. Farbtokens

Definition in `styles/globals.css`, Mapping in `tailwind.config.js`.

**Notation:** Tokens sind RGB-Kanäle ohne `rgb()`-Wrapper, Tailwind referenziert sie als `rgb(var(--jet-*) / <alpha-value>)`. Nur so funktionieren Opacity-Modifier wie `bg-brand-600/10`. Mit Hex-Werten in Custom Properties wären transparente Flächen deckend geworden.

### brand – Marken- und Primärgrün

| Token | Tailwind | Hex | Verwendung |
| --- | --- | --- | --- |
| `--jet-brand-600` | `brand-600` | `#1d715e` | Primärgrün, aktive Elemente |
| `--jet-brand-700` | `brand-700` | `#17604f` | Hover auf Primärgrün |
| `--jet-brand-800` | `brand-800` | `#153a33` | Markenflächen, Überschriften, Primär-Buttons |
| `--jet-brand-900` | `brand-900` | `#0f302a` | tiefste Markenfläche, Hover auf `brand-800` |

### citrus – Akzent

| Token | Tailwind | Hex | Verwendung |
| --- | --- | --- | --- |
| `--jet-citrus-300` | `citrus-300` | `#e8fa91` | helle Akzentfläche |
| `--jet-citrus-400` | `citrus-400` | `#dff47a` | Leitakzent, Logo-Element, Highlights |
| `--jet-citrus-500` | `citrus-500` | `#cfe99a` | gedämpfter Akzent |

Der Akzent bleibt sparsam. Er markiert eine Sache pro Ansicht, nicht mehrere.

Die Familie heißt bewusst `citrus` und nicht `lime`, weil `lime` mit Tailwinds eingebauter Palette kollidiert und bestehende Klassen wie `to-lime-400` still verändert hätte.

### surface – Flächen

| Token | Tailwind | Hex | Verwendung |
| --- | --- | --- | --- |
| `--jet-surface-0` | `surface-0` | `#fbfcf9` | hellste Fläche, fast weiß mit warmem Ton |
| `--jet-surface-25` | `surface-25` | `#f4f7f3` | ruhige Sektionsfläche |
| `--jet-surface-50` | `surface-50` | `#edf8f3` | grünlich getönte Fläche |
| `--jet-surface-75` | `surface-75` | `#f5f4ee` | warmes Creme, Kopfbereich |
| `--jet-surface-100` | `surface-100` | `#e5f2ec` | aktive/hervorgehobene Fläche |
| `--jet-surface-200` | `surface-200` | `#d8e4dc` | stärkste helle Fläche |

### line – Rahmen und Trennlinien

| Token | Tailwind | Hex |
| --- | --- | --- |
| `--jet-line-100` | `line-100` | `#edf0ed` |
| `--jet-line-200` | `line-200` | `#dce4df` |
| `--jet-line-300` | `line-300` | `#cbd7d2` |
| `--jet-line-400` | `line-400` | `#b9c8c2` |
| `--jet-line-500` | `line-500` | `#a7bbb4` |

### ink – Textfarben

Von hell (auf dunklem Grund) nach dunkel (auf hellem Grund).

| Token | Tailwind | Hex | Verwendung |
| --- | --- | --- | --- |
| `--jet-ink-300` | `ink-300` | `#ddf4e9` | Text auf dunkelgrüner Fläche |
| `--jet-ink-400` | `ink-400` | `#bce5d4` | sekundärer Text auf dunkler Fläche |
| `--jet-ink-500` | `ink-500` | `#9db8ad` | gedämpft |
| `--jet-ink-600` | `ink-600` | `#99a7a2` | gedämpft |
| `--jet-ink-650` | `ink-650` | `#82928d` | Hilfstext |
| `--jet-ink-700` | `ink-700` | `#6f827d` | Hilfstext |
| `--jet-ink-800` | `ink-800` | `#5f756d` | Sekundärtext |
| `--jet-ink-900` | `ink-900` | `#456059` | starker Sekundärtext |
| `--jet-ink-950` | `ink-950` | `#39534b` | dunkelster Fließtext |

### 2.1 Hell und Dunkel: eine Zuordnung, zwei neutrale Wertesätze

Alle Seiten ausserhalb der Administration folgen der gewählten Darstellung. `styles/white-mint.css` ordnet die Tokens und Klassen einmal zu; Hell und Dunkel unterscheiden sich nur im ersten Block der Datei (Quelle der Werte: `lib/ui/white-mint-home-workspace-1/palette.ts`, Kontrast in `palette.test.ts`). Wer eine Farbe ändert, ändert Palette und CSS gemeinsam. Eine eigene Farbregel nur für Dunkel ist ein Fehler.

| Rolle | Hell | Dunkel | Verwendung |
| --- | --- | --- | --- |
| Grund | `#F2F7F4` | `#111514` | Seitengrund |
| Karte | `#FFFFFF` | `#1A1F1D` | aufliegende Fläche |
| Ruhige Fläche | `#F0F2EF` | `#232927` | innere Flächen, Zeilen, Zeigen |
| Auswahl | `#E6ECE7` | `#2C3431` | aktive und gewählte Fläche |
| Rand | `#E2E6E1` | `#343D3A` | Trennlinien und Kartenrand (unter 3:1, bewusst) |
| Tinte | `#1A2421` | `#F1F4F2` | Text, mindestens 11,5:1 |
| Nebentext | `#56625D` | `#B3BCB7` | Hilfstext, mindestens 5,3:1 |
| Steuerrahmen | `#7C8883` | `#84918B` | Rahmen von Feldern und Knöpfen, mindestens 3:1 |
| Hauptaktion | `brand-800` auf Weiss | Mint `#ACE7CD` mit dunkler Schrift | ein gefüllter Knopf je Ansicht |

PO-CANVAS-R1 (26.12.2026): Der helle Seitengrund ist `#F2F7F4` (`RGB 242, 247, 244`). `--white-mint-canvas` und `--thema-canvas` tragen dieselbe Farbidentität. Dunkelmodus, Karten, Header, Footer, Sidebar, Statusfarben und der Admin-Bereich bleiben unverändert.

Grün ist Akzent (Hauptaktion, Häkchen, Marke), kein Farbthema. Kopfzeile, Seitenleiste und untere Leiste folgen der Darstellung (`--white-mint-chrome`). Farbe steht in Komponenten nur als semantische Klasse (`bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `border-input`, `bg-primary`).

### 2.2 status – sanfte Zustandsfarben

Vier Familien aus Fläche (`soft`), Linie (`line`) und Text (`DEFAULT`), definiert als `--jet-status-*` in `styles/globals.css`, Tailwind `status-*`. Text auf Fläche erreicht mindestens 7,5:1. Sie ergänzen Wort und Form, ersetzen sie nie (7.5a).

| Familie | Tailwind (Beispiel) | Bedeutung | Fläche / Linie / Text |
| --- | --- | --- | --- |
| `status-ok` | `bg-status-ok-soft text-status-ok` | bestätigt, bereit | `#E0F2E6` / `#A8D5B9` / `#174D37` |
| `status-schaetzung` | `bg-status-schaetzung-soft border-dashed` | geschätzt oder nur ausgewählt, nicht bestätigt (gestrichelte Linie) | `#FBF2D9` / `#E5CF8E` / `#5C4107` |
| `status-achtung` | `bg-status-achtung-soft` | Handlung nötig, Änderung, Löschung | `#FCE9DA` / `#EFBF9B` / `#77340F` |
| `status-neutral` | `bg-status-neutral-soft` | noch nicht geprüft, unbekannt – bewusst nicht grün | `#ECEEE9` / `#C9CEC6` / `#424D48` |

Regel: Geschätzte Preise und nur gewählte Angebote sind immer `schaetzung`, bestätigte `ok`; ein nicht geprüfter Einreisepunkt ist `neutral`, nie `ok`. Kein Dunkelthema (im Admin ungenutzt).

### danger – Funktionsfarbe

Bereits in `styles/globals.css` definiert; Tailwind-Namen `danger-400` / `danger-600` für Feldfehler und zerstörende Aktionen. Nie als einziges Fehlersignal, immer zusammen mit Fläche, Icon oder Text.

| Token | Tailwind | Hex | Verwendung |
| --- | --- | --- | --- |
| `--jet-danger-400` | `danger-400` | `#e86a6e` | auf dunklem Grund |
| `--jet-danger-600` | `danger-600` | `#c12d32` | Feldfehler und zerstörende Aktion auf hellem Grund |

### Zusammenführungsregel

Aus 87 hartkodierten Hex-Werten wurden 27 Tokens. Zusammengelegt wurde nur, was perzeptuell praktisch nicht unterscheidbar ist:

- größter Abstand ΔE76 **4.53**, ausschließlich bei kleinen Textfarben und 1px-Linien
- Flächen bleiben unter ΔE76 **1.9**

**Regel:** Keine neuen Fast-Duplikate einführen. Wer eine Farbe braucht, die es fast schon gibt, verwendet die bestehende.

---

## 3. Semantische Tokens (shadcn-Namen)

Die shadcn-Namen definieren **keine eigenen Farben**. Sie verweisen auf die Palette aus Abschnitt 2, damit es je Farbe genau eine Quelle gibt:

| Token | verweist auf | Zweck |
|---|---|---|
| `--background` | `surface-75` | Grundfläche des Dokuments |
| `--foreground` | `brand-800` | Standardtext, 11,3:1 auf der Grundfläche |
| `--card`, `--popover` | `surface-0` | aufliegende Flächen |
| `--primary` | `brand-800` | Hauptaktion |
| `--primary-foreground` | `surface-0` | Aufschrift darauf, 12,5:1 |
| `--secondary` | `surface-200` | ruhige gefüllte Fläche |
| `--muted` | `surface-100` | gedämpfte Fläche |
| `--muted-foreground` | `ink-900` | Nebentext, 6,2:1 auf der Grundfläche, 5,9:1 auf `muted` |
| `--accent` | `surface-100` | Zeigen-Zustand in Menüs |
| `--border`, `--input` | `line-200` | Rahmen und Felder |
| `--ring` | `brand-600` | Fokusring |
| `--destructive` | `danger-600` | zerstörende Aktion, 5,64:1 mit weisser Schrift |

Zwei Punkte sind bewusst keine reine Ableitung:

- **`--ring` liegt auf `brand-600`, nicht auf `--primary`.** Der Fokusring muss sich von dem Element abheben, auf dem er sitzt. Auf einer `brand-800`-Schaltfläche wäre ein `brand-800`-Ring unsichtbar.
- **`danger` ist die einzige Fehler- und Löschfarbe ausserhalb der Marke; Zustände nutzen die `status`-Familien (2.2).** Rot lässt sich für zerstörende Aktionen nicht durch Grün ersetzen. Es gibt zwei Stufen, beide auf AA-Kontrast gewählt: `danger-600` auf hellem, `danger-400` auf dunklem Grund.

Die Notation ist durchgehend RGB-Kanäle (`rgb(var(--token) / <alpha-value>)` in `tailwind.config.js`). Nur so funktioniert die Verweiskette, und Opacity-Modifier wie `bg-primary/10` bleiben nutzbar.

**Regel:** Neue Komponenten verwenden die semantischen Namen. Die Paletten-Namen (`brand-*`, `citrus-*`) sind für Fälle da, in denen es kein passendes semantisches Token gibt – etwa die citrus-Akzentflächen.

---

## 3a. Bekannte Abweichungen und Ausnahmen

**1. Der Admin hat ein eigenes Dunkelthema.** Alle übrigen Seiten folgen 2.1 und 6.27. Der Admin hat einen Umschalter, dessen Flächen aus `night-*` kommen. Die Klasse sitzt auf `<html>`, weil nur dort Bildlaufleisten, native Steuerelemente und der Untergrund beim Überdehnen mitgefärbt werden – das Admin-Layout entfernt sie beim Verlassen wieder (siehe [DECISIONS.md](DECISIONS.md), ADR-0025).

**2. Feine Körnung über der Fläche.** `body::before` legt eine achromatische Rausch-Textur mit 6 % Deckkraft und `mix-blend-mode: multiply` über die Seite. Sie verschiebt keine Farbtöne.

---

## 4. Typografie

- Große, ruhige Überschriften mit negativem Tracking (`tracking-[-0.04em]` bis `-0.02em`) für den Premium-Charakter.
- Fließtext bleibt zurückhaltend in `ink-800` bis `ink-950`, nicht in reinem Schwarz.
- Textfarbe auf dunkelgrünem Grund: `ink-300` oder `ink-400`, nicht reines Weiß, außer bei Buttons und Logo.
- Keine dekorativen Schriftschnitte, keine Sperrung als Effekt.

### 4.1 Schriftstufen

Sechs Stufen in `tailwind.config.js` (`fontSize`). Jede Stufe bringt Zeilenhöhe, Laufweite und Gewicht mit; eine Überschrift wird nicht mehr pro Ansicht aus `text-3xl`, `tracking-[…]` und `font-semibold` zusammengesetzt. Schrift bleibt die Systemschrift.

| Klasse | Größe | Verwendung |
|---|---|---|
| `text-display` | 28–44 px, fliessend | genau eine h1 pro Seite (Seitenkopf, Reisekopf) |
| `text-title` | 20–24 px, fliessend | Abschnittsüberschrift, Leerzustand |
| `text-subtitle` | 17 px | Kartentitel |
| `text-body` | 15 px | Fliesstext |
| `text-meta` | 13 px | Zeitraum, Route, Status, Hinweiszeilen |
| `text-kicker` | 12 px, gesperrt | Oberzeile; immer mit `uppercase` |

Eingabefelder bleiben bei 16 px (7.4). Die Namen sind in `lib/utils.ts` für `tailwind-merge` registriert; ohne diese Angabe hielte `cn()` `text-title` für eine Textfarbe und verwürfe es neben `text-brand-800`.

---

## 5. Form und Interaktion

- Radien sind großzügig und rund: Pillen (`rounded-full`) für Navigation und Aktionen, weiche Radien für Karten.
- Primäraktion: `bg-brand-800`, Hover `bg-brand-900`, dazu eine minimale Anhebung (`hover:-translate-y-0.5`). Keine harten Farbsprünge.
- Fokus muss sichtbar sein und **grün**, nicht blau. `--ring` trägt `brand-600`; `focus-visible:ring-ring` genügt, eigene Ring-Farben sind nicht mehr nötig.
- Animationen nur, wo sie Orientierung geben. Keine Dauerbewegung, keine Parallax-Effekte ohne Zweck.
- Trennlinien möglichst leicht: `line-100` bis `line-300`, häufig zusätzlich mit Transparenz.

### 5.1 Button-Varianten

Das Primitiv führt nur, was auch gezeigt wird. Weitere Varianten kommen dazu, wenn eine Oberfläche sie braucht – ungenutzte müssten bei jeder Farbänderung ungeprüft mitlaufen.

| Variante | Verwendung |
|---|---|
| `default` | die Hauptaktion der Maske, auf `--primary` |
| `outline` | Nebenaktion mit Rahmen |
| `ghost` | Nebenaktion, Fläche erst beim Zeigen |
| `destructive` | zerstörende Aktion |

**`default` ist die auffällige Fläche, nicht die ruhige.** Eine Schaltfläche ohne Variante ist in der Praxis immer die Hauptaktion; läge auf `default` die Sekundärfläche, würde genau sie zurückweichen.

Höhen: `default` und `sm` tragen `min-h-11` (44 px, Abschnitt 7.5), Geräte mit Maus erhalten über `pointer-fine` die kompaktere Höhe. `min-h` statt `h`, damit eine umbrechende Aufschrift nicht über den Rand läuft. Der Radius liegt **nur** an der Größe – setzen Variante und Größe beide `rounded-*`, entscheidet die Auflösungsreihenfolge von `twMerge`.


### 5.2 Formstufen: Ecken und Schatten

| Klasse | Wert | Verwendung |
|---|---|---|
| `rounded-control` | 14 px | Felder, Schaltflächen mit Ecken, Ladeplatzhalter-Zeilen |
| `rounded-card` | 20 px | Karten und Listenkarten |
| `rounded-panel` | 28 px | grosse Flächen, Leerzustand |
| `shadow-card` | sehr leicht, grüngetönt | ruhende Karte |
| `shadow-raised` | deutlicher | angehobene Fläche (Dialog, schwebende Leiste) |

Pillen bleiben `rounded-full`. Bestehende `rounded-lg`/`xl`/`2xl` und `shadow-e1` gelten weiter; neue Bausteine verwenden die drei Formstufen und die zwei Schatten.

**Tiefe auf der Weiss-Mint-Fläche:** `styles/white-mint.css` vereinheitlicht jeden Schatten auf drei Stufen in Anthrazit-Alpha: `lift-1` (Steuerelemente, `0 1px 2px / .05`), `lift-2` (ruhende Karte, `shadow-card`; äussere weisse Karten mit Rand erhalten sie automatisch), `lift-3` (angehobene Fläche, `shadow-raised`, Kontopanel, Hero). Verschachtelte Karten bleiben flach (`box-shadow: none`), damit keine Schatten stapeln. Hervorgehobene Bereiche (z. B. «Einreise & Visum» nach einem Sprung) nutzen `border-brand-600/60 shadow-card`, keinen schweren dunklen Rahmen.

### 5.3 Zustände und Bewegung

Links, Schaltflächen, Summaries, `role=button` und `role=tab` wechseln Farbe, Rand und Schatten in 160 ms und rücken beim Drücken 1 px nach unten – nur bei `prefers-reduced-motion: no-preference`, mit `:where` ohne Spezifität, damit Komponenten sie überschreiben können. Der Fokusring (3 px Tinte plus Halo) bleibt unverändert und wird nie abgeschwächt. Überschriften brechen mit `text-wrap: balance`, Fliesstext mit `pretty`. Das Suchfeld im Hero trägt bei Fokus einen Citrus-Ring (`outline`, nicht `box-shadow`, weil die Weiss-Mint-Schicht Schatten vereinheitlicht).

---

## 6. Layout

- mobile-first; Layouts werden von der schmalen Breite aus gedacht
- zentrierte Inhaltsbreite mit `max-w-7xl` und großzügigem Innenabstand (`px-5` mobil, `px-8` ab `sm`)
- viel Weißraum zwischen Sektionen; im Zweifel mehr Abstand statt mehr Inhalt
- keine Kartenteppiche: wenige, große, klare Elemente statt vieler kleiner

### 6.1 Grundton und Seitenbreite

Öffentliche Seiten tragen `data-white-mint="home"` (`PublicChrome`), Reise, Planung und Konto die `.workspace-shell`. Beide setzen die semantischen Kanäle (`--background`, `--card`, `--muted`, `--muted-foreground`, `--border`, `--primary` …) auf die Werte aus 2.1. Der Admin bleibt unverändert.

Seitenbreite: Inhalte zentriert bis `max-w-7xl`; Fliesstext höchstens `max-w-prose` (65 Zeichen), auch im `Seitenkopf`. Ausnahme ist die einzeilige Gast-Hinweiszeile (6.2). Steht ein Absatz in einem Container mit `[&>*]:max-w-full`, setzt der Container `[&>p]:max-w-prose`, weil die Variante eine einfache Klasse überstimmt.

### 6.2 Seitenkopf und Reisekopf

`Seitenkopf` (`components/ui/seitenkopf.tsx`): Kicker, genau eine h1 in `text-display`, ein Satz Einordnung, höchstens eine Hauptaktion. Flach, ohne Bild.

In Übersicht, Reiseplan und Organisieren zeigt `TripWorkspaceKopf` den dunkelgrünen `Reisekopf`. In Vorbereitung und Einreise zeigt `CompactTripBar` stattdessen Reise, Zeitraum und Stiftaktion in einer Zeile. Lange Namen behalten ihren vollständigen Text im DOM. Der grosse Kopf ist in Hell und Dunkel gleich. Von oben nach unten: Reisephase («Noch 5 Tage bis zur Abreise», «Tag 3 von 25», «Deine Reise im Rückblick», «Reisezeitraum noch offen»), Titel in `text-display` mit der beschrifteten Stiftaktion «Reise ändern» daneben, bei laufender Reise «Heute laut Plan: Bangkok», Zeitraum, Reisende als Symbol mit Zahl, eine kurze Speichernotiz («Im Konto gespeichert»; für Gäste nur für Screenreader). Kein Budget, kein erfundenes Wetter, keine Erklärabsätze, kein zweiter Titel in der Kopfzeile. Die Phase wird nur angezeigt und aus den vorhandenen Reisedaten abgeleitet (`lib/trips/reisephase.ts`, Tageszahl vom Gerätekalender, nie UTC); fehlende, widersprüchliche oder mehrdeutige Angaben bleiben «offen», es wird keine Stadt, Etappe oder Dauer geraten. Die Übersicht trägt die volle Dichte (Reiseoptionen, Vorlauf), Reiseplan und Organisieren die kompakte (`data-kopf-dichte`). Ein Speicherfehler ersetzt die Notiz und bleibt in jeder Ansicht sichtbar. Das Bild gehört zur belegten Etappe: bei laufender Reise das geklärte Ortsbild der Etappe von «Heute laut Plan», vor der Abreise das der ersten Etappe der Route, sonst das neutrale Reisebild. Ein Land ohne konkreten Ort («Thailand») bekommt kein Stadtfoto (kein Bangkok-Bild), und widersprüchliche Tages- und Etappendaten (Tag vor Ankunft oder nach Abreise, eine einzelne bekannte Zeitgrenze, eine ausdrückliche Lücke in `explicit` oder `unassigned`) behaupten nie eine eindeutige aktuelle Stadt; das ist nur Anzeige, es wird nichts gespeichert. Es steht nie ohne seinen Nachweis (6.26). Die Textfarben des Kopfes sind eigene Tokens (`--reisekopf-text`, `--reisekopf-text-leise`, `--reisekopf-akzent`, `--reisekopf-verlauf`), damit `text-white/xx` und die helle Umfärbung sie nicht überstimmen. Gemessen auf allen 22 Katalogbildern, 320/390/1440 px, beide Themen, mit Speichernotiz: kleinster Kontrast 7,46:1. Jede Ansicht behält ihre eigene (teils nur für Screenreader sichtbare) Überschrift als Fokusziel beim Ansichtswechsel.

### Bedienelemente der aktiven Reise (ADR-0282)

`TripControls.tsx` bündelt zwei Bausteine. `DestinationChipBar` zeigt Reiseziele oder chronologische Strecken, mit Häkchen am gewählten Ziel. `SegmentedControl` bietet eine einzelne Auswahl per Klick, Pfeiltasten, Pos1 und Ende. Beide Leisten nutzen ihre Inhaltsbreite und scrollen nur innerhalb der Zeile. Länder und Pässe in der eingebetteten Einreise lassen sich über eine Combobox im vorhandenen Radix-Menü ergänzen.

Auf der Grundfläche der Startseite (`--white-mint-canvas`, auch in der Seitenleiste der aktiven Reise) stehen weisse Karten mit feinen Trennlinien zwischen Einträgen. Seitentitel verwenden 24 px, Abschnitte 17 px und Metadaten 13 px bei normaler Schriftgrösse. Zahlen stehen in gleicher Breite. Passdaten erscheinen als `DD.MM.YYYY`. Der amtliche Prüfstatus und fehlende Angaben zu Personen haben getrennte Datenquellen. Die Hinweise zur Prüfung lassen sich oben in der Vorbereitung einblenden.

### 6.3–6.9 Bausteine

| Abschnitt | Baustein | Datei | Stand |
|---|---|---|---|
| 6.3 | Karte | `components/ui/karte.tsx` | aktiv |
| 6.4 | Statussiegel | `components/ui/status-siegel.tsx` | aktiv |
| 6.5 | Preis | `components/ui/preis.tsx` | aktiv |
| 6.6 | Ladeplatzhalter | `components/ui/ladeplatzhalter.tsx` | aktiv |
| 6.7 | Leerzustand | `components/ui/leerzustand.tsx` | aktiv |
| 6.8 | Hinweis | `components/ui/hinweis.tsx` | aktiv |
| 6.9 | Abschnitt | Aufbau, kein eigener Baustein | Regel |

Ein Baustein entsteht erst mit seiner ersten Verwendung (`check:dead`, `check:exports`). Die ältere `components/ui/card.tsx` (shadcn) wird nicht mehr neu verwendet.

**6.3 Karte.** `rounded-card`, feiner Rand (`border-border`), `bg-card`, `shadow-card`. Nur semantische Farben, damit dieselbe Karte in Hell und Dunkel lesbar bleibt. Den Innenabstand setzt der Inhalt, damit Listen bis an den Rand laufen können.

**6.4 Statussiegel.** Vier Töne: `gebucht` (grüne Statusfläche mit Haken, nur «Von dir als gebucht markiert»), `gewaehlt` (gedämpft: «Noch nicht gebucht», eigene Aktivitäten «Geplant»), `offen` (Rand), `hinweis` (gedämpft). Nur `gebucht` trägt eine Statusfarbe, damit eine Liste nicht aus lauter Warnungen besteht. Der Zustand steht immer als Wort, das Symbol unterscheidet zusätzlich (7.5a). Dass Jetnity keine Buchung beim Anbieter prüft, steht im Tooltip, für Screenreader und einmal am Ende der Übersicht, nicht an jedem Eintrag. `PlanpunktStatus` leitet Stand und Text aus dem Eintrag ab.

**6.5 Preis.** Immer mit Währung (`CHF 2'640.00`), gleich breite Ziffern, zwei Nachkommastellen und gerader Apostroph als Tausendertrennung (`betragLesbar`), kein Umbruch zwischen Währung und Betrag. Ein gespeicherter Preis ist der Preis beim Auswählen und heisst «gespeicherter Preis». Ohne Preis steht nichts: Eine fehlende Angabe braucht am Eintrag keinen Hinweis, gezählt wird sie in «Kosten». Bei Suchangeboten steht der Zeitpunkt der Suche. Verschiedene Währungen stehen nebeneinander und werden nie umgerechnet. Ausnahme, eng begrenzt (PR A, Korrektur): In der Kostenkarte darf ein Betrag als letzte Stufe zwischen Währung und Zahl umbrechen, aber nur, wenn die Karte schmaler als 14 Schrifthöhen ist (Container-Abfrage in `components/trips/kostenkarte.css`; bei 100 % Schrift greift sie auf keinem Telefon, bei 200 % auf allen). Damit läuft die Seite bei 320 px und 200 % Schrift nicht über, und jeder Betrag bleibt vollständig sichtbar. Die Zahl, das Format und der Formatter bleiben unverändert; es wird nichts abgeschnitten, verkleinert oder mit Auslassungspunkten verkürzt.

**6.6 Ladeplatzhalter.** Zeigt die Form des kommenden Inhalts statt eines Drehsymbols. Die Flächen sind `aria-hidden`; den Zustand trägt ein Statustext (`role="status"`). Bei „Bewegung reduzieren“ steht der Schimmer still. `sichtbar` zeigt den Statustext als Zeile über den Flächen (für Suchen, die spürbar dauern); `form="flaeche"` ist eine einzige grosse Fläche statt Zeilen. `Ladeflaeche` legt sich über einen Anbieter-Host, der selbst einen Text trägt (Stay22, Flugsuche, Viator, GetYourGuide, DiscoverCars), damit der Text nicht doppelt angesagt wird. Drehsymbole bleiben nur in Knöpfen und Feldern, die gerade etwas absenden oder vorschlagen.

**6.7 Leerzustand.** Nur für eine bestätigt leere Antwort, mit genau einem nächsten Schritt. Ein Lesefehler ist kein Leerzustand (AGENTS.md 15, ADR-0037). Mit `bild` steht ein Motiv über dem Text statt des Symbols (`ReisenLeer` auf `/reisen`, für Gast und Konto dieselbe Fläche). Ein Lesefehler zeigt einen `Hinweis` mit „Erneut laden“; „Zur Anmeldung“ nur, wenn wirklich niemand angemeldet ist.

**6.8 Hinweis.** Ein ruhiger Kasten mit Symbol, optionalem Titel, Text und höchstens einer Aktion als Link. Drei Töne: `info` (gedämpfte Fläche, Info-Symbol), `aufgabe` (Rand in `primary`, Listen-Symbol – etwas ist für dich zu tun) und `dringend` (Rand in `destructive`, Warndreieck – nur wenn ein Versäumnis echte Folgen hat). Nur semantische Farben, damit er in Hell und Dunkel gleich lesbar ist. Kein Hinweis ohne Grund: Ein Satz, der nichts verändert, bleibt weg. Verwendet in der Vorbereitung (Stand der Prüfung, Angaben ergänzen) und bei Einreise-Aufgaben pro reisender Person und Land.

**6.9 Abschnitt.** Überschrift in `text-title` über der Karte (nicht in einem eigenen Rahmen), darunter höchstens ein Satz in `text-muted-foreground` und höchstens eine Aktion rechts. Keine Kicker in Versalien, keine Karte in einer Karte in einer Karte. Zwischen Abschnitten 40 bis 48 px. Die Überschrift benennt den Abschnitt (`aria-labelledby`).

### 6.10 Zwei Wege nebeneinander (`/planen`)

Zwei Wege zum selben Ziel stehen als zwei gleich grosse Karten nebeneinander, mobil untereinander (`PlanenManuellZeiger` in `components/trips/PlanenEinstiegNavigation.tsx`): **«Selbst planen»** (kostenlos, ohne Konto, die Vorgabe) und **«Jetnity Pro»** (Reise in eigenen Worten beschreiben, Jetnity macht einen Vorschlag). Die Karten sind Links mit `aria-current`; gewählt heisst kräftiger Rand und Häkchen, nie nur Farbe. Darunter steht nur der gewählte Weg. Der andere ist `hidden`, bleibt aber gerendert, damit Eingaben erhalten bleiben. Ob Jetnity Pro geht, entscheidet `modellZustand()` auf dem Server; sonst sagt der Weg das in einem ruhigen Satz, bietet «Selbst planen» an und ist nie die Vorgabe. Bei Jetnity Pro beginnt nur, wer mit einer Idee ohne Ziel kommt (`?idee=`). Eine Kontopflicht steht an genau einer Stelle, im Weg selbst, und nur, wenn sie gilt. Die Anker `#reise-beschreiben` und `#manuell-planen` öffnen den jeweiligen Weg.

Das Formular «Selbst planen» ist eine Karte mit Fragen in fester Reihenfolge: Ziele und Abreiseort, Zeitraum, Reisende, dann zugeklappt und freiwillig Budget und Wünsche (offen, sobald dort etwas steht oder fehlt). Tage je Ziel erscheinen erst, wenn mehrere Ziele und der Zeitraum feststehen. Fehler stehen am Feld, es gibt einen Primärknopf «Reise erstellen» und einen Satz zum Speicherort. Datumsfelder aus `Suchkalender` sehen aus wie jedes andere Feld (`components/trips/planen/planen.css`). Das Warten auf einen Vorschlag zeigt keine Schritte und keine Prozente, weil der Browser den Stand auf dem Server nicht kennt.

### 6.11 Übersicht einer Reise

Jede Information hat genau einen Platz. Alle Blöcke laufen über die volle Breite oder teilen sie sich gleich hoch, damit keine leere Spalte entsteht (`TripWorkspaceUebersicht`).

1. **Als Nächstes** (`components/trips/uebersicht/Reiseschritte.tsx`, Ableitung `lib/trips/reiseschritte.ts`): das einzige Zuhause offener Punkte. Warnungen und Widersprüche zuerst, dann Zeitraum und Aufenthalte, An- und Rückreise, Weiterreise, Unterkunft, Reisedokumente, Erlebnisse. Befunde zu derselben Sache sind ein Schritt mit höchstens zwei Handlungen («Flug suchen», «Flug ergänzen»). Vier Schritte sind sichtbar, der Rest per Knopf. Der erste Schritt trägt die Hauptaktion der Seite. «Schon geplant» nennt nur Bereiche, die die Ableitungen als vollständig melden. Was nicht prüfbar ist, steht im Bericht und nie als erledigt.
2. **Deine Route** (`Routenkarten.tsx`): wo du wann bist, als Bildkarten. Nur Feststehendes. Bis vier und bei sechs Aufenthalten feste Spalten, sonst eine Reihe zum Wischen, damit keine Lücke in der letzten Reihe entsteht.
3. **Kosten** und **Einreise & Reiseziele** nebeneinander, gleich hoch. Kosten: eine grosse Zahl je Währung, Budgetbalken, Aufschlüsselung, Listen aufklappbar, ein Satz am Schluss (was fehlt, keine Live-Preise). Solange Preise fehlen, heisst der Abstand zum Budget «Bisher …». Einreise: jedes Land einmal mit Flagge; Unbestätigtes steht in einem Satz für alle Länder, mit dem Weg zur Prüfung und zur amtlichen Quelle.
4. **Deine Wünsche**, falls vorhanden.
5. **Passt alles zusammen?** öffnet auf Wunsch den ganzen Prüfbericht (`TripAuditV1Panel`). Darunter ein Satz, was «Gebucht» heisst.

Eine Hinweiszeile ist höchstens ein Satz und steht einmal pro Ansicht. Haftungsabsätze in Karten sind ein Fehler.

### 6.12 Keine feste Kostenzeile mehr (ersetzt)

Die einzeilige Kostenleiste über der unteren Leiste (ADR-0230) ist entfallen. Sie machte aus 73 px Leiste 117 px feste Fläche und zeigte denselben Betrag wie die Kostenkarte. Kosten stehen jetzt an genau einer Stelle: in der Kostenkarte der Übersicht (6.11), unverändert in Betrag, Rundung und Währung. Der Reisekopf zeigt kein Budget. Eine feste untere Leiste bleibt (Reisebereiche, 7.11); wo sie in den Fluss wechselt (grosse Schrift, unter 360 px, niedrige Höhe, Tastatur), steht sie wie bisher im Fluss. Den Abstand für Inhalt und «Nach oben» liefert allein `--workspace-bottom-nav-hoehe` beziehungsweise `--ux-u1a-nav-offset`, gemessen von `WorkspaceTripChrome`; `<main>` und `scroll-padding-bottom` leiten daraus ab, es gibt keine zweite Quelle.

### 6.13 Bewusste Entscheidungen

Was sich nicht zurücknehmen lässt, fragt einmal nach – in der Zeile, ohne Dialog: Frage mit Titel („Diesen Punkt entfernen: …?“), ein Satz zur Folge („Das lässt sich nicht rückgängig machen.“ und bei gebuchten Punkten „Eine Buchung beim Anbieter bleibt davon unberührt.“), dann „Endgültig entfernen“ (gefüllt in `danger-600`) und „Abbrechen“. Der Fokus liegt auf „Abbrechen“, Escape bricht ab und gibt den Fokus an den auslösenden Knopf zurück. Die Frage erscheint unter der Zeile, nie unter dem auslösenden Knopf, damit ein doppeltes Tippen nichts löscht. Gleiches Muster wie bei eigenen Vorbereitungspunkten.

Was sich mit einem Tippen zurücknehmen lässt, bekommt keinen Zwischenschritt, aber eine klare Bedeutung: „Als gebucht markieren“ ist ein eigener Status, den „Buchung korrigieren“ zurücknimmt; jeder Bestandsbereich sagt in einem Satz, was „Gebucht“ heisst (`BUCHUNG_BEDEUTUNG`). Reiseänderungen zeigen weiter Vorher und Nachher vor „Änderung übernehmen“.

### 6.14 Auswahlen als Chips und Segmente

Filter und Statuswahl sind Knöpfe mit `aria-pressed` und dem Attribut `data-wahl`: Chips (`rounded-full`, 44 px hoch) für Filter, ein Segment aus drei gleich breiten Teilen für den eigenen Stand eines Vorbereitungspunkts. Seit 27.11.2026 tragen Chips, Segmente und Tabs die Klasse `.jet-wahl` (`styles/globals.css`): ein Farbpaar je Zustand aus den semantischen Tokens, das mit dem Thema der Shell wechselt (gewählt: `--primary-foreground` auf `--primary`, hell Weiss auf `brand-800`, dunkel Nachtgrün auf Mint; ungewählt: `--muted-foreground` auf der Fläche, beim Zeigen auf `--muted`) und ein Häkchen aus CSS-Linien zeigt die Wahl zusätzlich zur Farbe. Details und Regeln: §6.28. Suche und Filter erscheinen erst, wenn es etwas zu durchsuchen gibt.

### 6.15 Suchleiste in Organisieren (23.12.2026, ADR-0277; nachgeführt 29.12.2026)

Alle fünf Suchen in Organisieren benutzen `Suchleiste` (`components/trips/organisieren/suchleiste/`). Die Suche steht zuoberst und immer offen, nie hinter einem Schalter. Nach der Kategorienavigation folgt unmittelbar der Suchbereich der gewählten Kategorie (`data-organisieren-suche`). Der gespeicherte Bestand steht nicht mehr in Organisieren.

- Die Reihenfolge bleibt Orte, Daten, Personen und der bisherige Suchknopf. «Hin & Zurück», «Hinflug» und «Rückflug» verwenden die bisherige Wahlreihe. «Rückflug ab einem anderen Ort» steht unter der Leiste. Das dritte Ortsfeld führt zur zweiten Zeile.
- Die Unterkunftssuche übernimmt die Personenzahl bis zur bestehenden Grenze von neun Erwachsenen als änderbaren Vorschlag für ein Zimmer. Die Belegung lässt sich im Gästefenster zurücksetzen. Das Alter der Reisenden bleibt in der Reise unverändert.
- **Breite statt Gerät:** Die Anordnung folgt der Containerbreite in rem, also auch grosser Schrift. Schmal steht der Knopf über die volle Breite am Ende; bei sehr wenig Platz entfällt das Kalendersymbol im Datumsfeld, nie der Text.
- **Ein Popover:** Personen, Zimmer, Reiseklasse und Fahrerangaben liegen je Suche zusammen in einem `Suchpopover`. Das Feld nennt die Auswahl als Text. Anzahlen haben `Zaehler` mit `+/-` und 44-px-Tasten; an der Grenze `aria-disabled`, damit der Fokus bleibt. Ein nicht festgelegter Wert erscheint als Strich, nie als angenommene Zahl. Ist 0 erlaubt, setzt Minus auf dem Strich eine ausdrückliche 0; die Beschriftung sagt es («Kinder auf 0 setzen»). Minus, Zahl und Plus bleiben bei jeder Schriftgrösse in einer Zeile. Werte gelten sofort. Escape, ein Klick daneben und «Übernehmen» schliessen; Escape und «Übernehmen» geben den Fokus zurück.
- Economy bleibt die Vorgabe. Business ist wählbar. Im selben Fenster steht «Premium Economy und First Class sind derzeit nicht verfügbar.» App und Widget weisen Anfragen für diese Klassen vor dem Laden des Anbieters zurück.
- Der gemeinsame Anbieterhinweis steht bei der Suchüberschrift. «Preise und Verfügbarkeit beim Anbieter. Gebucht ist erst, was der Anbieter bestätigt. Jetnity kann eine Provision erhalten.»
- **Flugergebnisse** erscheinen nach einer ausdrücklichen Suche und aktueller Einwilligung im Seitenfluss. Das native Formular und das manuelle Eintragen bleiben bei einer Sperre nutzbar. Das frühere Partnerformular entfällt.
- **Optionale Einbindungen** verwenden die aktuelle PrivacyBee-Entscheidung. Die einzigen Ausnahmen sind «Karte laden» und «Wetter laden» mit kurzem Hinweis zur Datenübermittlung und jederzeit erreichbarem Widerruf an derselben Stelle. Der kompakte Hinweis verweist mit «Datenschutzeinstellungen öffnen» auf die offizielle Oberfläche, sofern diese bereit ist. Der [Dienstvertrag](docs/WORKSPACE_CMP_FLUG_COORDINATED_LIVE_RELEASE_1_R1_FINAL_2026-12-30.md) dokumentiert technische Sperren und Widerruf.
  - **Flüge:** Der Travelpayouts-Rahmen entsteht erst, nachdem `Flugsuche` einen Suchauftrag gesetzt hat. Das Öffnen des Reiters startet keine Flugsuche.
  - **Unterkunft** behält das vorbefüllte Formular. Die Stay22-Karte ist gesperrt.
  - **Aktivitäten** zeigen Ideen und externe Tourlinks. Viator und GetYourGuide einschliesslich Analyzer sind als Widgets gesperrt.
  - **Verbindungen:** Beim Öffnen des Reiters lädt Jetnity den Ortskatalog über `/api/mobility/omio`. Ohne Katalog gibt es die Fallback-Liste `StreckenOhneSuche`. Ein ausdrücklich gewählter Reiseabschnitt (`kanteId`) setzt `sofort` und lädt den Omio-Vergleich ohne weiteren Klick. Ohne diesen Einstieg braucht der Vergleich «Suchen». Der 12Go-Fahrplan ist gesperrt. Neutrale Links bleiben verfügbar.
  - **Mietwagen** behalten den neutralen Direktlink und die manuelle Erfassung. Serversuche, Partnervermittlung und Widget sind gesperrt.
- **Drittanbieter-Grenzen:** Travelpayouts, Stay22, Viator, GetYourGuide und DiscoverCars bleiben eingebettete oder weiterleitende Anbieterflächen. Jetnity kopiert deren Angebote nicht in eigene Karten und setzt kein Herz in den fremden Rahmen. Stay22 darf die Hotelkarte weiter in einem Dialog vergrössern; das gilt nicht für die Flugergebnisse.
- **Bestand im Reiseplan:** Der gruppierte Bestand heisst «In deiner Reise» (`components/trips/reiseplan/InDeinerReise.tsx`). Er steht zugeklappt im Reiseplan, gruppiert Flüge, Unterkünfte, Aktivitäten, Mietwagen und Verbindungen über `organisierenBestand` und öffnet den vorhandenen Eintrag. Eine leere Reise zeigt den Block nicht. Siehe 6.15a.
- **Merken:** `Merkherz` sitzt oben rechts auf der Karte oder am Kartenbild, 44 px, `aria-pressed` und Füllung für den Zustand. Ist der Stand nicht bekannt, fehlt `aria-pressed`; ein Lesefehler sieht nie wie «nicht gemerkt» aus. Aktivitäten und Mietwagen liegen im Konto, Verbindungen auf dem Gerät; der Hinweistext am Herz sagt es. Auf fremden, eingebetteten Listen gibt es kein Herz.
- **Kein Löschen am Aktivitätsherz:** Das Herz einer Aktivität merkt nur. Gemerkt heisst die Beschriftung «In deiner Merkliste», nie «Entfernen»; ein weiterer Klick ändert nichts und führt zur Merkliste. Das Herz überdeckt keinen Text: Ohne Kartenbild hält die Karte seinen Platz in rem frei.
- **Reiter bei sehr grosser Schrift:** Reicht die Breite nicht für zwei Kategorien nebeneinander (unter 13rem), steht jeder Reiter in einer eigenen Zeile. Kein Wort bricht in der Mitte.
- **Prüfung:** `lib/trips/organisieren/bedienung.browser.test.ts` und `lib/saved-offers/herzen.browser.test.ts` prüfen alle fünf Kategorien in Hell und Dunkel, bei 320 bis 1280 px und mit 200 % Schrift. `ORGANISIEREN_WEBKIT=1` nimmt Playwright-WebKit dazu; das ersetzt keine Abnahme in Safari. Die eingebetteten Flugergebnisse und der kompakte Hinweis sind zusätzlich in `lib/trips/flug-inline-p1.browser.test.ts` gebunden.

### 6.15a Reiseplan: Bestand, Tagesnavigation und Hinzufügen (nachgeführt 29.12.2026)

Der Reiseplan bleibt eine Fläche. «In deiner Reise» und die Tagesnavigation sind getrennte Blöcke.

- **«In deiner Reise»:** zugeklappter Bestandsblock über dem Planinhalt. Gruppen nur, wenn die Kategorie Einträge hat. Eine Zeile öffnet den vorhandenen Planpunkt und legt nichts neu an.
- **Tagesnavigation:** `Tagesleiste` bleibt die einzige Tagesleiste. Auf der Route zeigt sie alle Reisetage; im Aufenthalt die Tage dieses Laufs plus «Überblick». Die kanonische Auswahl bleibt der gewählte Tag in `TripWorkspace`. Das lesende Modell ist `tagesvorschauLesen` (`lib/trips/rp02-tagesnavigation-1/`).
- **Stopp-Vorschau:** Bei gültiger Chronologie zeigt der Tageschip vorhandene Stopps aus den gespeicherten Tageseinträgen, eine ehrliche Restanzahl und bei leerem Tag «Noch frei». Ungültige Chronologie behält den bisherigen Fallback ohne erfundene Vorschau. Die Navigation schreibt nichts.
- **Plus-Aktionen:** Die bestehenden Knöpfe «Eintrag hinzufügen» auf Route, Aufenthalt und Tag sowie «Verbindung eintragen» auf der Strecke öffnen weiter den vorhandenen Editor. Es gibt kein neues kontextuelles Wahlmenü.

Stand und Grenzen des Masterplans RP-01 bis RP-08, einschliesslich WORKSPACE-RP-FLOW-QA-1: [docs/WORKSPACE_RP_DOC_SYNC_1_2026-12-29.md](docs/WORKSPACE_RP_DOC_SYNC_1_2026-12-29.md).

### 6.16 Übergänge

Ein Ansichtswechsel im Arbeitsbereich, ein geöffnetes Planpunkt-Detail und der Inhalt eines aufgeklappten `<details>` blenden in 160 ms ein (`jet-einblenden` in `styles/globals.css`). Nur Deckkraft, kein Versatz und keine bleibende Füllung: ein `transform` oder ein dauerhaftes `opacity` würde fixierte Leisten in der Fläche verschieben oder ihre Ebene ändern. Die Regel steht in `:where()`, damit eigene Animationen (z. B. der Schimmer) vorgehen. Bei „Bewegung reduzieren“ gibt es keinen Übergang.

### 6.17 Kontoseiten

Alle Kontoseiten (Übersicht, Merkliste, Reisende, Buchungen, Einstellungen, Meine Welt) beginnen mit dem `Seitenkopf` (Kicker „Konto“) und nutzen `Karte`, `Leerzustand`, `Hinweis` und `Ladeplatzhalter`. Der Kopf steht beim Laden schon da, damit nichts springt (`ReisendeKopf`). Auf der Kontoübersicht gibt es genau eine dunkelgrüne Fläche (der nächste Reiseschritt); Profil und Verwaltung stehen darunter in einer hellen Karte. `/account/security` und die Kontolöschung bleiben in diesem Schritt unverändert.

### 6.18 Öffentliche Seiten, Rechtliches und Fehlerseiten

Öffentliche Seiten setzen keinen eigenen Hintergrund auf `main`: Die Fläche kommt aus `PublicChrome`. Ein Fehlerhinweis auf dieser Fläche braucht Rand und `bg-card`, sonst verschwindet er. Alle öffentlichen Seiten teilen dasselbe Raster (`SEITENBREITE` in `lib/ui/seitenbreite.ts`: `max-w-7xl` mit den Rändern der Kopfzeile). `lib/ui/oeffentliche-seiten.browser.test.ts` misst jede Seite in Hell und Dunkel bei 1440, 390 und 320 px sowie bei 200 % Schrift: Kontrast, Überlauf, Überschriften, Tippflächen und Linkziele.

**Fuss.** Er folgt der Darstellung (`bg-card`, Wortmarke dunkel weiss über `.fuss-marke`) und nennt jedes Ziel genau einmal in drei Spalten: Planen, Rechtliches, Hilfe. Die Sitzung steht ruhig in der letzten Zeile. Auf dem Telefon stehen Planen und Rechtliches nebeneinander.

Rechtliche Seiten (Impressum, Datenschutz, AGB, Datenquellen) sind eine zentrierte Lesespalte (`Rechtsseite` in `components/legal/Rechtsseite.tsx`, `max-w-2xl`, `text-body`): `h1` in `text-display`, Abschnitte mit `Rechtsabschnitt`, Links in `text-foreground` mit Unterstreichung. Lange Texte beginnen mit einem zugeklappten `Inhaltsverzeichnis`. Lange Wörter trennen, damit bei 320 px nichts herausragt. Der Wortlaut gehört dem Recht, nicht der Gestaltung. Die eingebettete Fassung von PrivacyBee kommt fertig gestaltet vom Anbieter; sie steht deshalb auch im Dunkeln auf einer hellen Fläche und scrollt bei breiten Tabellen selbst.

404- und Fehlerseiten sind eine Karte (`rounded-panel`, `bg-card`, `shadow-card`) mit Symbol in `bg-muted`, `h1` in `text-display`, einem Hauptknopf in `bg-primary` und einem Nebenknopf mit `border-input`. Jede 404 steht im öffentlichen Rahmen mit Kopf- und Fusszeile, auch ausserhalb von `app/(public)`. Fehlertexte sagen nur, was feststeht: kein Versprechen über Daten, die die Seite nicht geprüft hat. Die Root-Fehlergrenze (`app/global-error.tsx`) ersetzt das Layout samt Stylesheets; ihre wenigen Regeln stehen in `lib/ui/fehlerseite-stil.ts`, und ein Test hält die Werte gleich mit 2.1.

### 6.19 Statusseiten und Anmeldung

Seiten, die nur einen Zustand melden (404, Anmeldung abschliessen, Link ungültig, kein Zugriff, Konto gelöscht), nutzen `Statuskarte` (`components/ui/statuskarte.tsx`): Karte wie in 6.18, Symbol, optionaler Kicker, die einzige `h1` der Seite in `text-display`, kurzer Text mit `max-w-md`, höchstens zwei Aktionen (`statusAktionHaupt`, `statusAktionNeben`; ab `sm` nebeneinander und mindestens 12rem breit) und darunter ruhige Textlinks (`statusFussLink`, 44 px hoch). `ton="laedt"` dreht das Symbol nur ohne reduzierte Bewegung, `ton="fehler"` färbt nur das Symbol; der Text sagt, was zu tun ist. Lade- und Erfolgsmeldungen tragen `role="status"`, Fehler `role="alert"`.

`/auth/callback` und `/auth/update-password` laufen ohne `PublicChrome`, weil dessen Navigation die Sitzung abfragt und den Abschluss der Anmeldung nicht stören darf. Sie nutzen `Markenrahmen` (`components/layout/Markenrahmen.tsx`): dieselbe Kopfzeile, nur mit der Marke.

Registrierung und Passwortformular teilen die Formularsprache des Logins: Titel, Felder mit Symbol im Label, Hilfen in `text-meta`, Fehler als `Hinweis` oder Feldfehler (7.6a), Erfolg als Karte mit `border-primary/40`. Seite und Formular von `/login` sowie `/account/security` folgen nach dem Merge von #1240, weil ihre Dateien dort geändert werden; bis dahin wirkt dort nur das gemeinsame Eingabefeld (7.6).

---

### 6.20 Admin-Seiten

Der Admin bleibt in der Creme-Palette und hat als einzige Fläche ein dunkles Thema (3a.1). Jede Admin-Seite beginnt mit dem `Seitenkopf`: Kicker „Administration“ (gilt in beiden Sprachen), bei den amtlichen Quellen und `/einreise/betrieb` „Amtliche Quellen“; darin steht die einzige `h1` der Seite in `text-display`. Die Kopfleiste zeigt nur den Ort (Name und Pfad, keine Überschrift). Zwischenstufen ohne eigene Seite im Pfad sind Text, keine Links; die Links im Pfad sind mit Maus 24 px hoch.

Abschnitte unter dem Kopf beginnen mit `h2`. Erklärende Absätze, Nachweise („Datenqualität & Nachweis“) und Beschreibungen stehen in `max-w-prose`, auch in breiten Karten. Die amtlichen Quellen sind eine Lesespalte in `max-w-2xl`. Fehler-, 404- und Ladeansicht des Admin nutzen `Statuskarte` (6.19) und `Ladeplatzhalter`; der Fehler zeigt die technische Meldung nur ausserhalb von Production. Admin-Anmeldung und MFA-Schritt sind eine Karte wie das Login, nur das Aussehen ist neu.

Bedienflächen sind auf Touch 44 px hoch, mit Maus mindestens 24 px (7.5); Auswahlfelder folgen dem `Input`. Der Sprachkatalog steht auf dem Handy als Liste (Schlüssel, Deutsch, Englisch untereinander) und ab `sm` als Tabelle. Leere Navigationsgruppen werden nicht angezeigt.

---

### 6.21 Workspace-Dialoge, Panels und Zustände

Ein Umschalter zwischen zwei Arbeitsweisen (etwa «Direkt bearbeiten» / «In eigenen Worten») ist eine Segmentgruppe: `role="group"` mit Namen, `rounded-full`, Knöpfe mit `aria-pressed`, aktiv `aria-pressed:bg-primary aria-pressed:text-primary-foreground`, ohne eigene Textfarbe im Grundzustand. Auswahlknöpfe tragen `border-line-*` nur im nicht gewählten Zustand: Weiss-Mint setzt Knöpfe mit diesem Rahmen auf eine weisse Fläche, die gewählte Fläche verschwände sonst.

Formulare und Antworten in Panels sind Karten (`rounded-3xl`, `border-line-200`, weisse Fläche, ohne eigenen Schatten); Überschriften `text-title` oder `text-lg`/`sm:text-xl`, Fliesstext und Listen `max-w-prose`. Innerhalb der hellen Etappenkarten (`.et-*`) stehen Flächen als Komponenten-CSS mit `rgb(var(--jet-…))`, nicht als Tailwind-Flächenklassen: das grüne Thema färbt diese Klassen dunkel um, die Karte selbst bleibt hell. CSS-Variablen `--color-*` gibt es nicht; ohne Fallback fällt der Rahmen weg.

Kalendertage werden für Menschen geschrieben: `datumKurz` («12. Sept.») im Fluss, `datumMitJahr` («12. Sept. 2026») in Berichten, als `<time dateTime="2026-09-12">`. Ein Datumsetikett trägt seinen Abkürzungspunkt selbst («19. Dez.», «Sept.»; März, Mai, Juni und Juli bleiben ausgeschrieben, `de-CH` kürzt sie nicht). Steht ein Datumsetikett oder ein Zeitraum ohne Jahr («27. Dez. – 31. Dez.») am Satzende, wird kein zweiter Punkt angehängt («ein Punkt bleibt ein Punkt»): `mitSatzpunkt` aus `lib/trips/datum-anzeige.ts` setzt den Satzpunkt nur, wenn der Text nicht schon auf `. ! ? …` endet. `lib/trips/datum-satzpunkt.test.ts` liest den Quelltext von `app`, `components` und `lib` als Syntaxbaum und schlägt an, sobald irgendein Ausdruck, der ein Datum liefert (Vorlage, JSX, Verkettung, jeder Formatierer), direkt vor einem Punkt steht und nicht auf einer begründeten Liste von Ziffernenden steht; zusätzlich prüft er die Texte gespeicherter Reisen aus Datenbankzeilen und den gerenderten Einstieg «Meine Reisen». ISO-Daten aus gespeicherten Sätzen werden erst bei der Anzeige umgeschrieben. Einzahl und Mehrzahl stimmen («1 Nacht», «1 Tag · 1 Etappe»). Fehlende Werte heissen «noch offen» oder «Belegung offen», nie 0.

Symbole in `Button` stehen in `leftIcon`/`rightIcon`, nie als Kind neben der Aufschrift: Preflight setzt `svg` auf `display:block`, das Symbol stünde über dem Text (`lib/ui/knopf-symbol.test.ts`). In Suchmasken bekommt ein Auswahlfeld, das Ort und Daten zusammen nennt, bis 1439 px eine eigene Zeile, damit das native Feld nichts abschneidet.

Text in `Hinweis` und in den aufklappbaren Bereichen der Reisevorbereitung endet bei `max-w-prose`, auch wenn der Kasten breiter ist. Kartenwerkzeuge (Etappen, Mit Anreise, Zentrieren) sind auf Touch 44 px hoch, mit Maus 40 px. Kartenpins bleiben 31 px; auf Touch vergrössert ein unsichtbarer Ring (`::before`, 7 px) die Trefferfläche auf 45 px, ohne die Karte zu verdecken. Eigene Leaflet-Symbole wählen mit `.leaflet-marker-icon.<klasse>`, weil Leaflet `display:block` bei gleicher Spezifität setzt und sonst die Ladereihenfolge entscheidet. Eine Komponente, die als eigene Seite und eingebettet vorkommt (etwa der Einreise-Prüfer), beginnt eingebettet mit `h2` und ohne Kicker (`eingebettet`), damit jede Seite genau eine `h1` hat. Textlinks, die mit Maus 24 px hoch bleiben (Pfad in der Admin-Kopfleiste, Markenlink der Seitenleiste), erhalten auf Touch dieselbe unsichtbare Trefferfläche: `relative pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-2.5 pointer-coarse:before:content-['']`.

### 6.22 Erklärende Hinweise für Erstbesucher

Ein Hinweis unter einem Feld oder einer Überschrift sagt in einem Satz, **was Jetnity mit der Angabe tut** und **wo es danach weitergeht** – nicht, was das Feld nicht kann. Beispiele: «Steht danach in deiner Reiseübersicht.», «Kinder zählen mit.» Verweise auf andere Bereiche nennen den Namen aus der Bereichsleiste in «» (`WORKSPACE_ANSICHT_LABEL`), Verweise auf einen Weg in `/planen` den Namen der Karte («Selbst planen», «Jetnity Pro»). Einheiten stehen in der Beschriftung («Budget für die ganze Reise in CHF»), der Platzhalter zeigt ein Beispiel. Überschriften stellen die Frage des Nutzers («Wann reist du?») statt den Vorgang («Zeitraum erfassen»). Der Hinweis ist mit `aria-describedby` an das Feld gebunden, `text-meta text-muted-foreground`, und bricht um. Was noch fehlt, wird dort genannt, wo es auffällt (Route, Etappe, Reise ändern), mit dem gleichen Begriff wie in der Liste («Noch keinem Ziel zugeordnet»).

### 6.23 Erstbesucher-Funktionen: bündeln, vorbelegen, zeigen wo es hingehört

- **Einreise in der Vorbereitung:** eine Karte pro Land (`EinreiseKundenanzeige nachLand`). Sind alle Personen und Pässe gleich, steht die Angabe einmal mit «Gleiche Angabe für alle N Einträge»; die Liste «Je Person und Pass» ist zugeklappt. Unterscheiden sie sich, nennt die Karte das, zeigt die strengste Ampel und öffnet die Liste mit eigener Ampel je Eintrag. Eine abweichende Person wird nie verdeckt. Oben steht ein Prüfstatus; fehlende Angaben stehen als Aufgabe darunter (`data-preparation-angaben-fehlen`), nicht als zweiter Status mit «·». Der öffentliche Prüfer `/einreise` bleibt je Pass.
- **Vorbelegte Formulare:** Was aus der Reise übernommen ist, sagt die Einleitung («aus deiner Reise vorausgefüllt»); abgefragt wird erst auf Knopfdruck. Mehrere mögliche Werte (Länder der Reise) stehen als Chips mit `aria-pressed` unter dem Feld. Woher ein Wert stammt, zeigt eine kleine Liste je Person; fehlt eine Angabe, steht «noch nicht angegeben» und ein Knopf führt dorthin, wo sie eingetragen wird.
- **Hinweise aus Freitext:** Ohne Auswertung durch ein Modell darf ein Formular nur sagen, *wo* eine erwähnte Angabe hingehört, nie sie übernehmen. Der Kasten «Wo diese Angaben hingehören» steht unter dem Textfeld, in einer `aria-live`-Region, und schliesst mit «Jetnity liest deinen Wunschtext dafür nicht automatisch aus.»
- **Prüfberichte:** Alltagssprache mit denselben Aussagen: «Nächte» statt Fachbegriffe, Datum als «5. Juni» statt ISO, Nullwerte als Satz («Noch kein Abschnitt …»), ein Hinweis, der für alle Befunde eines Bereichs gilt, steht einmal beim Bereich. Ein Grund («Grenze oder Fehler») wird nur genannt, wenn er vorliegt.

### 6.24 Startseite: ein Versprechen, ein Beispiel (neu gefasst, 25.12.2026)

Ein Raster (`SEITENBREITE`) und eine feste Reihenfolge: Hero, Beispielreise, vier Nutzen, Reiseideen, häufige Fragen, ruhiger Abschluss. Text und Metadaten kommen aus `lib/seo/final-homepage.ts`; dort steht nur, was Jetnity heute kann, und ein Test hält es fest. Eine Ansicht hat genau einen gefüllten Knopf. Nur der Hero hat eigenes CSS (`styles/startseite.css`, Klassen `hs-hero…`), alles andere steht auf den Theme-Klassen.

- **Hero:** Foto oder neutrales Motiv (6.31), eine `h1`, ein Satz, ein Feld mit «Reise planen», darunter der leise Weg «In eigenen Worten beschreiben». Der Text liegt auf einem Verlauf aus `--jet-brand-900`: auf dem Telefon von oben nach unten mit einem freien Bildstreifen darüber (`--hs-hero-streifen`), ab 1024 px von links nach rechts mit Stufen in `rem` (0,9 / 0,84 / 0,66 bis 47 rem, danach frei). In Hell und Dunkel gleich; Suchfeld und Knopf folgen dem Thema. Gemessen auf einem reinweissen Foto von 320 bis 1920 px und bei 200 % Schrift, am hellsten Bildpunkt hinter jeder Zeile: Titel mindestens 5,4, übriger Text mindestens 7,8. Der Test misst das bei jedem Lauf.
- **Beispielreise:** die Reiseübersicht im Kleinen (Route, «Als Nächstes», Kosten) ohne Knöpfe. Die Angaben leitet `lib/home/beispielreise.ts` mit denselben Regeln ab wie eine echte Reise; nichts davon ist von Hand gesetzt. Sie ist als Beispiel mit frei gewählten Beträgen beschriftet.
- **Reiseideen:** ganze Karte antippbar, Bild oben, Text darunter auf der Karte. Kein Text auf dem Bild.
- **Häufige Fragen:** natives `<details>`, der Text steht im HTML und wortgleich im JSON-LD.
- **«Nach oben»:** Auf öffentlichen Seiten erscheint der Knopf auf Telefonen (bis 639 px) nur beim Hochscrollen und geht nach 2,2 s Ruhe weg; ab 640 px und im Arbeitsbereich bleibt er ab 400 px Scrollweg sichtbar. Tailwind erzeugt in diesem Projekt kein `max-sm:` (der eigene Breakpoint `short` ist ein `raw`-Eintrag); für «nur Telefon» gilt `[@media(max-width:639px)]:`.

### 6.25 Workspace auf dem Niveau der Startseite

Der eingeloggte Workspace und die Reiseansichten (Übersicht, Reiseplan, Organisieren mit Flügen, Unterkunft, Aktivitäten, Mietwagen und Verbindungen, Vorbereitung, Einreise) folgen denselben ruhigen Werten wie die Startseite (6.24). Gestaltet wird nur in Hell und Dunkel, es gibt kein grünes Theme. Begründung und Belege: ADR-0244.

- **Eine Ebene, `--wn-*`:** `components/workspace/workspace-niveau.css` (aus `WorkspaceShell.tsx` geladen). Radien: Feld und Karte in Karte 14 px (`--wn-r-control`), Karte 20 px (`--wn-r-card`), grosse Fläche 28 px (`--wn-r-panel`); Pillen bleiben rund. Farben `--wn-flaeche`, `--wn-flaeche-ruhig`, `--wn-gewaehlt`, `--wn-kante`, `--wn-text`, `--wn-text-ruhig`, `--wn-feld-kante`, `--wn-feld-grund`, `--wn-aktion(-schrift)`, `--wn-fokus`, `--wn-fehler`, `--wn-tiefe`, `--wn-schwebe` kommen im hellen Workspace aus `--white-mint-*`, im dunklen aus `--workspace-*`. Neue Workspace-Stylesheets benutzen diese Tokens statt eigener Hex-Werte oder der nie definierten `--color-white`, `--color-line-*`, `--color-surface-*`.
- **Felder:** unter 640 px und auf Touchgeräten mindestens 16 px Schrift (iOS zoomt sonst beim Fokus, die Seite verschiebt sich seitlich), Zeile 3,5 rem, Kante `--wn-feld-kante`, Fokusring `--wn-fokus`. Ein Feld mit sichtbarer Zeile unter 44 px trägt Kante und Grund auf der Karte; das Eingabeelement deckt die ganze Fläche (negativer Rand und Innenabstand, transparent), damit das Ziel 44 px erreicht. Platzhalter sind leichter als eingegebener Text und müssen in die Feldbreite passen: Reicht die Spalte nicht, wird das Raster einspaltig oder zweizeilig, der Platzhalter wird nicht gekürzt.
- **Vorschlagslisten und Kalender:** hängen am Feld, nicht an einer festen Breite (`max-width: calc(100vw - 3rem)`), und liegen vollständig im Bild; der Kalender ist unter 360 px so breit wie der Bildschirm.
- **Knöpfe:** Hauptaktion als Pille (`.org-go`, `.et-primary`, `.ov-primary`, `.ov-offerlink`), Sekundäraktion mit 1-px-Kante, Touch-Ziel mindestens 44 px; Textlinks im Fliesstext sind ausgenommen.
- **Schrift:** nichts unter 12 px. Einzige Ausnahme: Beschriftung der unteren Navigation unter 375 px mit 11 px, weil «Organisieren» und «Vorbereitung» sonst umbrechen; ab 375 px 12 px mit Spalten nach Textlänge. Lange Wörter und Adressen brechen um (`overflow-wrap: anywhere`).
- **Dunkel:** Alle Flächen folgen den Tokens, auch Kopfzeile, Seitenleiste und untere Leiste. Es gibt keine weissen Karten im dunklen Workspace.
- **Prüfung:** `lib/ui/workspace-niveau-1/browser.test.ts` stellt jede Ansicht bei 320, 375, 390 und 430 px in Hell und Dunkel nach und scheitert bei seitlichem Überlauf, Elementen ausserhalb des Bildes, Feldern unter 16 px, Zielen unter 44 px, Text unter 12 px, abgeschnittenem Platzhalter oder Kartentext und Kontrast unter 4,5:1. Gemessen wird mit einer festen Referenzschrift (Breite von Noto Sans) und ohne Bildlaufleiste, nicht mit den Voreinstellungen des Rechners. Jedes neue Workspace-Stylesheet trägt sich zusätzlich in `lib/ui/workspace-niveau-1/bundle.ts` ein. Die Suchleiste wird zusätzlich je Kategorie mit geschlossenem und offenem Popover bei denselben Breiten geprüft (sofort sichtbar, Fokus, Kontrast). Ein grüner Test ersetzt die Abnahme auf einem echten iPhone nicht (der iOS-Fokus-Zoom tritt in Playwright nicht auf).

### 6.26 Bildnachweis am Foto und Darstellung im Menü (PR A)

*Teilweise ersetzt durch 6.31 (ADR-0256): Der Katalog `bildnachweise.ts`, `bildMitNachweis`, das Herkunfts-Gate für Illustrationen (`FREIGEGEBENE_ILLUSTRATIONEN`) und die Liste «Bildnachweise» gibt es nicht mehr. Bleibt: `BildnachweisKnopf` als ⓘ für Unsplash-Fotos, `DarstellungWahl`, Dunkelstart und die gemeinsame Sprache.*

- **Bild und Nachweis gehören zusammen:** Ein Foto oder eine Illustration erscheint nur mit ihrem Nachweis. `BildnachweisKnopf` (`components/ui/bildnachweis.tsx`) sitzt als kleines ⓘ am Bild, ist per Tippen, Klick und Tastatur erreichbar, schliesst mit Escape und Fokusrückgabe und nennt Urheber, Quelle, Lizenz und Ausschnitt (bei einer KI-Illustration die Herkunft, ohne die lange Zeile der zentralen Liste zu wiederholen). Der Nachweis kommt aus dem Katalog `lib/trips/organisieren/bildnachweise.ts` (Schlüssel = Bildpfad, Medium `foto` oder `ki-illustration`); `bildMitNachweis(src, foto)` liefert Bild und Nachweis oder das neutrale Reisebild (`/images/organisieren/reiseatlas.webp`), wenn kein belegtes Bild da ist. Ein Ersatzbild wird nie als das echte Ziel ausgegeben. Eine Lizenz mit Pflicht zur sichtbaren Nennung gilt vor dem Layout; ist die Herkunft unklar, wird das Bild nicht verwendet.
- **Zentrale Liste:** «Bildnachweise» steht im Bereich «Datenquellen & Lizenzen» (`/datenquellen`), nur mit Bildern, die Jetnity selbst zeigt; keine persönlichen Reisedaten.
- **Fortschreibung:** Neue Bildquellen nur über vorhandene, geklärte Wege (freigegebene lokale Assets, der geprüfte `lib/travel-images`-Weg mit Lizenzbeleg). Ohne Eintrag im Katalog gibt es kein Bild im Reisekopf. **Herkunfts-Gate:** Eine Datei wird nur gezeigt, wenn sie einzeln in einer ausdrücklichen Allowlist steht (`FREIGEGEBENE_ILLUSTRATIONEN`: `hero-bali.png`, `bali.png`, `lisbon.png`, `amsterdam.png`, dazu für Metadaten das abgeleitete Vorschaubild `hero-bali-og.jpg`); unbekannte oder fremde Dateien bleiben neutral. Diese vier sind **KI-Illustrationen, keine Fotos** («KI-generiert (ChatGPT/OpenAI), Eigentum Jetnity/Sasa Feirov (PO-Erklärung 26.11.2026)», Ersteintrag im Repository mit Datum und Commit, kein verifiziertes Erstellungsdatum, keine CC-Lizenz, keine Rechtegarantie). **Kennzeichnung:** jede dieser Illustrationen trägt den dezenten, immer lesbaren Hinweis «KI-Illustration» (`components/ui/IllustrationsHinweis.tsx`, im Hero `.hs-ort-hinweis`), der Alt-Text beginnt mit «KI-Illustration:» und nennt das Motiv, OpenGraph, Twitter und JSON-LD behaupten kein Ortsfoto. Der Hinweis steht auf einer dunklen Fläche (`bg-black/80`, weisse Schrift) und wird vor und während der Hydration an den Pixeln gemessen (`dunkelstart.mjs`). **Zermatt** bleibt im öffentlichen Inspirationskontext neutral (PO und TL: nicht automatisch freigegeben); die Planungs-Kennung der Reiseidee ist korrigiert (`zielId` `geonames:2657928`), die redaktionelle CMS-Identität (`placeId` `geonames:2657915`, nach GeoNames Zofingen) bleibt unverändert und wird nicht gleichgesetzt. `lib/inspiration/bildfreigabe.ts` wendet die Allowlist im Inspirationskontext an; `lib/seo/startseitenbild.ts` führt zwei getrennte Datensätze: `STARTSEITENBILD` (sichtbares Hero, Original `hero-bali.png`, 1536 × 1024) und `TEILENBILD` (OpenGraph, Twitter, JSON-LD: abgeleitetes `hero-bali-og.jpg`, JPEG 1200 × 630, unter 300 KB, eingebrannter Hinweis «KI-Illustration», kein neues Original, nicht unabhängig C2PA-verifiziert); echte Abmessungen, Format und Gewicht werden getestet. Die vier früher als `.jpg` benannten PNG-Dateien heissen jetzt `.png` (byteidentisch); der alte Pfad bleibt CMS-Identität und wird nur im Gate über `LEGACY_BILDPFADE` abgebildet. Die Dateien liegen in `public/`, CMS- und Datenbankzeilen tragen ihre Pfade als Identität (Daten unverändert); `scripts/premium-redesign-a/bildlizenz.mjs` beweist an der laufenden Seite Netz, DOM, Metadaten und JSON-LD. Herkunft, Prüfsummen, OpenAI-Bedingungen und offene Punkte: `docs/PREMIUM_REDESIGN_A_BILDLIZENZ_REFERENZEN_2026-11-26.md`, `public/images/organisieren/Bildnachweise.txt` und `/datenquellen#ki-illustrationen`. Alle Bildnachweise bleiben vollständig (`Bildnachweisliste`).
- **Darstellung:** `DarstellungWahl` (`components/workspace/DarstellungWahl.tsx`) im Menü zeigt zwei Knöpfe, Hell und Dunkel, mit `aria-pressed`. Gespeichert wird wie bisher `jetnity:workspace-theme:v1` im Browser; ein früheres `green` wird zu `dark`. Es gibt keinen dritten Wert, keine Konto- oder Datenbankeinstellung.
- **Dunkelstart:** Die Shell trägt vor der Hydration `light`, `html` schon `dark` (Boot-Skript). Die dunklen Werte hängen deshalb am `html`-Attribut; es braucht keine gespiegelte Regelliste.
- **Gemeinsame Sprache (neue Flächen):** Schweizer Schreibweise (ss), Anführungen «…», eine kurze Hauptinformation, Erklärungen hinter ⓘ oder «Mehr erfahren», keine technischen Begriffe, keine sichtbaren ISO-Daten. Lade-, Fehler- und Leerzustände bleiben getrennt; ein Lesefehler ist keine leere Antwort und es gibt kein falsches Erfolgssignal (AGENTS.md §15).

### 6.27 Geltung von Hell und Dunkel (neu gefasst, ADR-0281)

Die Wahl gilt für alle Seiten ausserhalb der Administration: Startseite, Entdecken, Einreise, Rechtliches, Fehlerseiten, Anmeldung, Planen, Reisen und Konto. Gespeichert wird weiter nur `jetnity:workspace-theme:v1` im Browser; Vorgabe ist Hell. Kopfzeile, Seitenleiste, Menü und Footer gehören dazu. Die Logos sind im Dunkeln weiss (`.kopf-marke`, `.workspace-brand`, `.markenrahmen-marke`, `.fuss-marke`). Eine helle Fläche im Dunkeln ist ein Fehler, ausser in einem Foto oder in einer eingebetteten Ansicht eines Anbieters.

**Kontrast:** 4,5 : 1 für alle sichtbaren Texte, auch für grosse Schrift, ungerundet verglichen. Texte auf Bildern werden an den Buchstabenpixeln gemessen (`scripts/premium-redesign-a/kontrast.mjs`); was nicht gemessen werden konnte oder verdeckt blieb, ist kein PASS.

**Grosse Schrift (150 % und 200 %):** Der Schutz unter einem Text wächst mit der Schrift. Verläufe unter Bildtexten bemessen ihre Dauer in `rem`, nicht in Prozent der Fläche (Hero: 6.24). Auf öffentlichen Seiten bricht ein langes Wort um, bevor es über den Rand ragt (`overflow-wrap: anywhere` in `PublicChrome`, wie im Arbeitsbereich). Pins der Etappenkarte tragen `line-height: 1`, die Massstabsleiste begrenzt ihre Breite nach der Schrift (`lib/trips/massstab-breite.ts`), und das ⓘ am Reisekopf steht bei schmaler Breite und grosser Schrift in einem eigenen Streifen unter dem Text (`container`-Abfrage in `em`). Ein einspaltiges Grid oder ein Link, der unter den Mindestinhalt seiner Kinder schrumpfen muss, bekommt den Reflow-Rückhalt in `workspace-surfaces.css` (`minmax(0, 1fr)`, Umbruch, `container`-Abfrage in `em`), nie `overflow: hidden`, kleinere Schrift oder Auslassungspunkte.

### 6.28 Auswahl-, Bild- und Fokuspaare (Kontrast-Korrektur, 27.11.2026)

**Anlass.** Work-Nachtest: der gewählte Filter «Alle» in Meine Reisen (hell) hatte 1,82 : 1 (Work meldete 1,91 : 1; die Abweichung von 0,09 ist nicht erklärt, beides ist FAIL). Ursache, belegt mit `auswahl-ursache.mjs` auf dem Ausgangs-Head: die Themenabbildung der hellen Shell `.workspace-shell[data-workspace-theme="light"] .workspace-content :where(.text-ink-*)` (Spezifität 0,3,0) färbt `text-ink-700` auf `--white-mint-muted` und schlägt die Zustandsvariante `aria-pressed:text-white` (0,2,0); `bg-brand-800` wurde nicht umgefärbt. Ergebnis: gedämpftes Grün (74 95 87) auf dunkelgrünem Grund (21 58 51). Im Dunkel gilt das Spiegelbild (`text-brand-800` wird hell, `bg-white/95` bleibt weiss).

**Regel.** Eine Zustandsfarbe besteht aus **einem zusammengehörigen Paar** aus semantischen Tokens, nie aus einer Palettenklasse (`text-ink-*`, `text-brand-*`, `bg-brand-*`, `text-white`) in einer Zustandsvariante (`aria-pressed:`, `aria-selected:`, `aria-checked:`, `aria-current`). Palettenklassen werden von der Shell je Thema umgefärbt und können so gegen die Zustandsvariante gewinnen. Der Wächtertest `lib/ui/auswahlfeld-kontrast.test.ts` schlägt bei einer solchen Variante in `components/` und `app/` fehl.

| Klasse / Token | Zweck |
|---|---|
| `.jet-wahl` | Chip, Segment, Tab: Paar je Zustand über `--wahl-text`, `--wahl-grund`, `--wahl-kante`; Häkchen aus CSS-Linien bei Auswahl; `aria-current` zählt als Auswahl; Kontrastmodus (`forced-colors`): Auswahl `Highlight`/`HighlightText` |
| `.jet-wahl-kante` | einzelnes Feld (z. B. Länder-Chip) mit Kontur ≥ 3 : 1 (`--steuerkante`) |
| `.jet-bild-knopf` | Knopf auf einem Foto: helle Scheibe, dunkle Tinte, in jedem Thema gleich (Optionen einer Reisekarte) |
| `--steuerkante`, `--workspace-control` | Rand von Eingabefeldern und Steuerflächen mit ≥ 3 : 1 (hell `#46665b`, dunkel `#7f95a4`); `--input` im Dunkel entspricht dieser Kante |

**Messwerte der Paare** (ungerundet, Grenze Text 4,5 : 1, Fläche und Rand 3 : 1): hell ungewählt 6,78 : 1, Hover 5,55 : 1, gewählt 12,33 : 1 (Fläche gegen Karte 12,33 : 1); dunkel ungewählt 9,60 : 1, Hover 8,02 : 1, gewählt 12,70 : 1 (Fläche gegen Karte 10,20 : 1), Steuerkante 4,56 : 1.

**Fokus.** Der Fokusring ist zweifarbig, damit er auf jedem Grund ≥ 3 : 1 hält: helle Shell `outline: 3px solid var(--white-mint-ink)` über dem Halo `0 0 0 6px var(--white-mint-focus-halo)` (auf hellem Grund trägt der Umriss, auf dunkler Fläche oder Foto der Halo); Bildnachweis und «Reise ändern» im Reisekopf `#e8fa91` ohne Halo (`.workspace-content .bildnachweis-knopf`, die Regel der hellen Shell wiegt sonst mehr); Ortsmarke auf dem Hero: weisser Ring mit Saum `brand-900` (bricht die Marke auf dem Handy um, ragt die Ecke des Rings über die Rundung auf das Bild).

**Helle Überlagerung im dunklen Thema.** Die Werkzeugleiste, der Hinweis und der Abbruch-Knopf der Etappenkarte (`.et-map-tools`, `.et-map-note`, `.et-cancel-pick`) liegen auf einer weissen Fläche. Dort gelten die hellen Tokens (`--wn-aktion: #153a33`) und ein dunkler Fokusring mit weissem Saum; die Dunkel-Tokens (Mint `citrus-400`, Fokus `jet-ink-400`) ergaben Limette auf Weiss (1,21 : 1).

**Deaktiviert.** Ein deaktivierter Knopf («Einreise anzeigen») zeigt `bg-muted`, `text-muted-foreground` und eine gestrichelte Kante statt `opacity: .6`; er ist damit auch ohne Farbe als nicht verfügbar erkennbar.

**Kopfzeile bei grosser Schrift.** Ab einer Wurzelschrift von 24 px (`data-flow="true"`, gesetzt von `WorkspaceShell`) scrollt die Kopfzeile mit. Sie war dort `position: static`; `static` ignoriert `z-index`, das Profilmenü (`.workspace-account-panel`, absolut) lag unter dem Reisekopf (`z-index: 2`, `isolation: isolate`) und verdeckte «Anmelden» bei 150 % und 390 px. Jetzt `position: relative` (`components/workspace/workspace.css`): gleiches Layout, die Kopfzeile (`z-index: 41`) samt ihren Menüs liegt über dem Inhalt. Gefunden von der Schriftgrössen-Stufe der Zustandsmatrix, nicht von der Kontrastmessung.

**Fokusring der Navigationspunkte (dunkel).** Navigationspunkte stehen im Abstand von 4 bis 6 px untereinander. Ein Ring mit `outline-offset: 3px` (Band 3 bis 6 px) reichte in die helle Oberkante des gewählten Nachbarn; Mint auf Mint, 1,03 : 1 bei 150 % Schrift (Reiseplan, Organisieren, Chromium 390 px dunkel). `.workspace-nav-link` und `.workspace-open-trip` im dunklen Thema haben deshalb `outline-offset: 1px` (`components/workspace/workspace-surfaces.css`): der Ring bleibt auf der eigenen Fläche des Punkts.

**Dunkler Start vor der Hydration.** Das Boot-Skript setzt `html[data-workspace-theme="dark"]`, die Shell trägt bis zur Hydration noch «light». Die Spiegelungen in `workspace-surfaces.css` (`html[…dark] .workspace-shell[…light] .workspace-content …`) färben dann Text, Flächen und Ränder wie im dunklen Thema. Jede dunkle Regel, die eine helle Fläche behält (Limette `bg-citrus-400`, `/55`), braucht ihre Spiegelung mit gleichem Gewicht **nach** der Text-Spiegelung; sonst steht helle Tinte auf der hellen Fläche («Reise fortsetzen», 1,12 : 1). Abgedeckt vom Lauf `auswahl-kontrast.mjs --ohne-js`.

**Abnahme.** `scripts/premium-redesign-a/auswahl-kontrast.mjs` misst jedes Element in jedem sichtbaren Zustand (normal, gewählt, ungewählt, hover, focus-visible, active, deaktiviert) im echten Browser; ein nicht herstellbarer Zustand ist OFFEN, nie PASS. Bildgründe werden an den Pixeln gemessen.

### 6.29 Fotonennung im Reisekopf (Unsplash-Bildanbindung, 28.11.2026) – ersetzt durch 6.30

*Seit dem selben Tag überholt: Die sichtbare Nennungszeile, das Abzeichen «KI-Illustration» und `.reisekopf-nennung` gibt es nicht mehr; die Nennung steht nur noch im ⓘ (6.30, ADR-0255). Die Aussagen zu Kontrast, Alt-Text und Fortschreibung gelten weiter.*

- **Pflicht und Platz.** Ein Unsplash-Foto trägt im Reisekopf eine sichtbare Zeile «Foto: <Fotograf> auf Unsplash», beide Namen verlinkt (`.reisekopf-nennung` in `components/workspace/workspace-surfaces.css`, `UnsplashNennung` in `components/ui/bildnachweis.tsx`). Die Zeile steht im Fluss unter dem Inhalt (kein absolut gesetzter Streifen auf dem Bild), 12 px (`.75rem`), leiser Text-Token des Reisekopfs (`--reisekopf-text-leise`), unterstrichene Links ohne eigene Farbe, rechts ein Innenabstand von `2.75rem` für das ⓘ (44 px Ziel). Der Text bricht um und wird nie gekürzt.
- **Kein Reserveplatz.** Die Zeile erscheint erst mit dem Foto; der Kopf wächst dabei einmal um etwa eine Zeile. Ein vorab reservierter Platz liesse bei Orten ohne Foto eine Leerzeile stehen.
- **Illustration ist keine Fotonennung.** Eine freigegebene KI-Illustration trägt dieselbe Zeile in derselben Grösse: «KI-Illustration, kein Foto», ohne Link. Das ⓘ nennt dazu Herkunft und Bedingungen (siehe 6.26). Eine Illustration wird nie als Foto bezeichnet und ihr Alt-Text beginnt mit «KI-Illustration:».
- **Kontrast.** Der Reisekopf bleibt in beiden Themes dunkelgrün mit eigenen Text-Tokens (6.27); die Nennung gilt wie jeder Text im Kopf mit 4,5 : 1 am schlechtesten Pixel. Gemessen: Nennungszeile mindestens 8,49 : 1 auf allen 22 mitgelieferten Reisebildern bei 320, 390 und 1440 px, hell und dunkel; alle Zeilen des Kopfes mindestens 6,79 : 1 (`scripts/unsplash-ortsbilder/abnahme.mjs`). Der Fokusring der Links ist `3px solid var(--reisekopf-akzent)`.
- **Alt-Text und Sprache.** Foto-Alt «Foto von <Ort>, <Land>» wird von Jetnity erzeugt (Schweizer Schreibweise, kein ß), nie vom Anbieter übernommen. Ein Katalogbild bleibt dekorativ (leerer Alt, `aria-hidden`); ein Foto und eine Illustration sind Inhalt und haben einen Alt-Text.
- **Fortschreibung.** Eine neue Bildquelle mit Nennungspflicht verwendet `UnsplashNennung`/`BildnachweisKnopf` als Vorbild und braucht dieselben Messungen; ein Streifen mit Hintergrundfarbe unter dem Foto ist keine Lösung für zu wenig Kontrast.

### 6.30 Bildnennung nur im ⓘ, Foto statt Grünfläche (28.11.2026, ADR-0255)

*Teilweise ersetzt durch 6.31 (ADR-0256, «Nur noch eine Bildquelle»): Es gibt keine Katalog-, Commons- und KI-Illustrationsbilder mehr; die Bullets «Inhalt» (nur Unsplash-Foto) und «Rückfall» (nur das neutrale Motiv, ohne ⓘ) sind durch 6.31 ersetzt, und die «22 mitgelieferten Reisebilder» der Messungen gibt es nicht mehr (gemessen wird jetzt auf künstlichen Testbildern und auf dem Motiv). ⓘ, Verlauf, Lesbarkeit und Themes gelten unverändert.*

- **Ein ⓘ, sonst nichts.** Ein Bild trägt keine sichtbare Nennungszeile, kein Abzeichen «KI-Illustration», keine Ortslabel-Leiste mit Nachweis und keine Nachweisliste darunter. Es trägt höchstens ein kleines ⓘ in einer Bildecke (`BildnachweisKnopf`, `components/ui/bildnachweis.tsx`, `styles/bildnachweis.css`): unten rechts auf dem Hero und im Reisekopf (Standard des Bauteils), oben rechts auf Karten. Die Zielfläche ist 44 px, die sichtbare Scheibe 21 px mit dunklem Grund (`rgb(15 48 42 / .72)`, bei Hover und offenem Feld deckend) und hellem Saum; das weisse Zeichen erreicht auf der Scheibe mindestens 5,8 : 1, auch über einem weissen Foto (gemessen 12,59 : 1 im Hero).
- **Verhalten.** Maus: Darüberfahren öffnet das Feld (220 ms Verzögerung beim Schliessen, damit die Links erreichbar bleiben). Touch und Tastatur: Antippen bzw. Enter öffnet, ein Klick hält es offen; Escape, ein zweiter Klick oder ein Tipp daneben schliesst, Escape gibt den Fokus an das ⓘ zurück. Das Feld liegt im Fenster (kein horizontales Scrollen bei 390 und 1440 px) und öffnet nach unten, auf der Reisekarte nach oben. Es folgt der Darstellung (`bg-card`-Werte, keine festen Farben). Es ist ein Geschwister von Links und Schaltflächen (nie darin), damit eine Karte oder ein Link nicht durch das ⓘ ausgelöst wird.
- **Inhalt.** Unsplash-Foto: «Foto von <Fotograf> auf Unsplash», beide verlinkt (neuer Tab, `noopener noreferrer`, `utm_source=jetnity&utm_medium=referral`), dazu die Lizenz. Illustration: «KI-Illustration, kein Foto» mit Herkunft und Bedingungen (siehe 6.26). Katalog- und Commons-Bilder nennen Urheber, Quelle und Lizenz. Fällt ein Foto aus und tritt die Illustration an seine Stelle, nennt das ⓘ die Illustration, nie das nicht sichtbare Foto.
- **Verlauf statt Fläche.** Reisekopf und Hero legen über das Foto einen Verlauf aus Jetnity-Grün (`--jet-brand-900` bzw. `--reisekopf-verlauf`), nie eine deckende Fläche und nie einen Weichzeichner über dem Bild. Dort, wo Text steht, ist der Verlauf dunkel, zum Rand ohne Text hin durchsichtig. Desktop: waagerecht, links 0,90, nach etwa einem Drittel bis der Hälfte der Breite noch 0,86, dann in Stufen auf 0. Gemessene Deckung (Foto ausgeblendet, Grund weiss) bei 10 %, 50 % und 90 % der Breite: Reisekopf 0,89 / 0,63 / 0,06. Telefon: Der Text füllt die Breite, deshalb kann der Verlauf dort nicht durchsichtig werden: Reisekopf 0,88 → 0,66 von links nach rechts (gemessen 0,86 / 0,81 / 0,69); der Hero lässt oben einen Streifen nur mit Foto. Werte und Messung des Heros stehen in 6.24.
- **Lesbarkeit.** Text mindestens 4,5 : 1, Titel mindestens 3 : 1, gemessen am schlechtesten Pixel jeder Textzeile (Text ausgeblendet, Textschatten aus). Texte tragen zusätzlich einen leichten Schatten `0 1px 2px rgb(0 0 0 / .35)`. «Reise ändern» hat eine eigene dunkelgrüne Tönung, nicht Weiss, damit es auch auf einem hellen Foto lesbar bleibt. Gemessen auf einem absichtlich hellen Testbild: Reisekopf Text 6,34 / Titel 5,98. Gemessen auf allen 22 mitgelieferten Reisebildern bei 320, 390 und 1440 px: Reisekopf (132 Messungen, hell und dunkel) schlechtester Text 4,99, schlechtester Titel 5,23; keine Zeile unter der Grenze. Der Hero-Text ist in rem breit, deshalb stehen auch seine Verlaufsstufen ab 1024 px in rem; in Prozent fiel der Titel zwischen 1024 und 1250 px auf dem hellen Motiv bis auf 1,9. Neue Bildflächen mit Text auch zwischen den Referenzbreiten messen.
- **Themes.** Der Reisekopf folgt dem Theme des Arbeitsbereichs und bleibt in beiden dunkelgrün mit eigenen Text-Tokens (6.27). Der Hero der Startseite hält es genauso; die Seite um ihn herum folgt der Darstellung.
- **Rückfall.** Ohne Foto, bei Ausfall von Unsplash oder wenn die Bilddatei nicht lädt, steht still die freigegebene Illustration oder das neutrale Motiv an derselben Stelle, in derselben Grösse, ohne Abzeichen und ohne Layoutsprung. Nichts ist leer oder zeigt ein kaputtes Bild.
- **Fortschreibung.** Ein neues Bild mit Nennungspflicht verwendet `BildnachweisKnopf` (bei Rückfall `OrtsbildNachweis`), nie eine eigene Zeile. Ein neuer Verlauf über einem Foto braucht dieselben Messungen (`scripts/unsplash-ortsbilder/abnahme.mjs`: Testbild und alle 22 Reisebilder, 320/390/1440 px); eine Fläche mit Deckung über 0,9 oder ein Weichzeichner über dem ganzen Bild ist keine Lösung für zu wenig Kontrast.

### 6.31 Eine Bildquelle, ein neutrales Motiv (28.11.2026, ADR-0256)

- **Regel.** Jedes Ortsbild ist ein Unsplash-Foto mit ⓘ (6.30) oder das neutrale Jetnity-Motiv. Es gibt kein Katalogbild, kein Commons-Foto und keine KI-Illustration als Ortsbild, keinen Weltatlas als Bild und kein zweites Abzeichen. Wer ein neues Ortsbild braucht, nimmt `Ortsbild` (Reiseideen, Hero), `Reisefoto` (Etappen, Karten), `Reisekopf` oder `StadtbildMiniatur`; sie wählen Foto oder Motiv selbst.
- **Das Motiv (Gestaltung seit 23.12.2026, ADR-0278).** `.jet-motiv` (`styles/globals.css`, Bauteil `components/ui/Ortsmotiv.tsx`, `<span aria-hidden="true" data-ortsmotiv>`). Eine erfundene Landschaft: Himmel (Verlauf), Sonne mit Lichtschein, dahinter ferne Hügel, davor zwei weiche Höhenzüge (`::before`, `::after`, `clip-path`). Nur Tokens (`brand`, `ink`, `citrus`, `surface`, `night`), keine Datei, kein `url()`, kein Text, kein erkennbarer Ort. Vier Spielarten für Licht und Höhenzug über `data-motiv="1"` bis `"3"` an einem Vorfahren; ohne Angabe die Grundform. Den Wert liefert `motivVariante(schluessel)`, nie der Ort. Im dunklen Arbeitsbereich steht die Landschaft in der Dämmerung.
- **Verwendung.** `fuellen` (Standard) setzt `.jet-motiv-fuellen` (absolut, füllt den Container; der Container braucht `position: relative`, wie für ein Foto). `fuellen={false}` mit eigener Klasse ersetzt die Miniatur-Hintergrundfläche. Das Motiv verwendet nur Tokens, keine neuen Farben.
- **Dekorativ.** Kein Alt-Text, `aria-hidden`, nie fokussierbar, kein ⓘ, keine Nennung, kein Abzeichen: Es behauptet weder Foto noch Ort. Ein Bild bleibt nie leer oder kaputt: Ohne Foto, bei Ausfall, in Production ohne Freigabe und wenn die Bilddatei nicht lädt, steht das Motiv in derselben Grösse und ohne Layoutsprung an der Stelle des Fotos.
- **Lesbarkeit.** Auf dem Motiv gelten dieselben Verläufe und Text-Tokens wie auf einem Foto (6.27, 6.30); gemessen am schlechtesten Pixel jeder Textzeile, Text mindestens 4,5 : 1, Titel mindestens 3 : 1 (Reisekopf 320/390/1440 px, hell und dunkel; Hero in der Ausfall-Abnahme).
- **Fortschreibung.** Ein weiteres Motiv, eine Textur oder ein Ortsbezug im Motiv braucht eine Freigabe des Product Owners; ein zweiter Bildweg darf nicht entstehen (`lib/travel-images/eine-bildquelle.test.ts` scheitert daran).
- **Linkvorschau (29.11.2026, ADR-0257).** Open Graph, Twitter und JSON-LD verwenden `public/images/jetnity-og.jpg`: die vorhandene Wortmarke (dunkle Pixel weiss, Lime-Akzent bleibt) auf demselben Grund wie `.jet-motiv` (Verlauf `brand-800` → `brand-900`, Lichtschein `brand-700`, vier Ringe `citrus-300`), dazu der Satz der Startseite. 1200 × 630, Baseline-JPEG, unter 300 KB. Kein Ortsfoto, keine KI-Illustration, nirgends in der Oberfläche. Erzeugt mit `scripts/premium-redesign-a/og-bild.mjs`.

### 6.32 Reisekarte und «Meine Reisen» (25.12.2026)

- **Jede Reise einmal.** `/reisen` zeigt zuerst, was noch zählt (unterwegs, kommend, ohne Datum), als Karten; darunter vergangene Reisen als ruhige Zeilen und das Archiv zugeklappt mit Anzahl. Es gibt keinen Einstiegsblock, der eine Reise der Liste wiederholt. Eine Reise nimmt die ganze Breite (Bild links, Text rechts), zwei bis vier füllen ihre Reihe (`kartenRasterKlasse`).
- **Reisekarte.** Bild 16 : 10 oder neutrales Motiv, darunter auf Kartengrund Titel (`reiseTitelAnzeigen`), Zeitraum (`reisezeitraumAnzeigen`), Weg und Umfang, immer ungekürzt. Der Weg ergänzt den Titel, statt ihn zu wiederholen (`reiseWeg`). Auf dem Bild steht nur der Stand als Pille auf `bg-card`, derselbe Satz wie im Reisekopf («Noch 21 Tage bis zur Abreise», «Tag 3 von 7»), und erst, wenn der Kalendertag des Geräts bekannt ist. Kein Text auf dem Bild selbst, kein Verlauf.
- **Ein Link je Karte und Zeile**, über die ganze Fläche; Optionen (oben rechts) und ⓘ (unten rechts am Foto) liegen als Geschwister darüber. Den Fokus zeigt die ganze Karte.
- **Suche und Auswahl** erscheinen erst ab fünf Reisen oder solange sie wirken (`sucheHilft`). Während des Ladens bleibt die Liste stehen und wird nur gedämpft.
- **Archivieren** meldet genau einen Satz über der Liste, mit dem Titel der Reise. Ohne Antwort des Servers zählt die neu gelesene Liste; ohne beides steht dort, dass es unklar ist.
- **Gast.** Eine Reise, ein Knopf «Reise fortsetzen», darunter einmal der Hinweis, dass sie nur auf diesem Gerät liegt (`GeraeteHinweis`, derselbe wie in der Reise).

### 6.33 Titelfläche und ruhige Karten in Übersicht und Reiseplan (31.12.2026, ADR-0285)

Gilt nur für `?ansicht=uebersicht` und `?ansicht=plan` und ersetzt dort die Angaben zum Reisekopf aus 6.2. «Organisieren», Vorbereitung, Einreise und die Navigation folgen weiter den bisherigen Abschnitten.

- **Grenze.** `TripWorkspace` setzt `data-reise-stil` nur in diesen beiden Ansichten. Jede Regel in `components/workspace/reise-stil.css` steht darunter. Eine Regel ohne diese Markierung gehört nicht in die Datei.
- **Titelfläche** (`ReiseTitelflaeche`). Brand-800 bis an den Rand, darauf Abreiseort und Ziele als Punkte mit Lime-Ring. Nächte stehen nur bei gespeicherter An- und Abreise. Viele Ziele brechen um. Nur auf dem Handy stehen sie bei normaler Schrift in einer Reihe zum Wischen (6.34). Kein Foto.
- **Titelkarte.** Ragt über die Titelfläche, Radius 28 px, Tiefenstufe 3, kein Rand. Inhalt: Name, Zeitraum, Reisende, Reisephase, Speicherstand, «Reise ändern» und auf der Übersicht «Reiseoptionen». Fehlt der Zeitraum, steht einmal «Zeitraum noch offen» und keine Phase.
- **Lime** tragen nur Routenpunkte und Phase, bei unklarem Zeitraum ist die Phase neutral. Im Reiseplan zählt zusätzlich der bestehende aktive Kartenpin.
- **Reiseplan kompakter.** Die Route steht in einer Zeile ohne Nächte, weil der Plan darunter sie nennt.
- **Karten.** Weiss ohne Rand auf dem Grund der Startseite. Eine Karte auf der weissen Planfläche trägt `--wn-flaeche-ruhig` statt eines Randes. Eingabefelder, gestrichelte Leerzustände und der Rand einer Überschneidung bleiben.
- **Überschriften.** Reisename 2 rem, ab 40 rem 2.75 rem (Reiseplan 1.625 und 1.875 rem), Gewicht 800. Abschnitte 1.5 rem, Gewicht 750.
- **Farben.** Keine neuen. Hell und Dunkel folgen denselben Tokens, die Titelfläche ist in beiden Brand-800.

### 6.34 Tagesfarben, Karte, Navigation und Abschnitte der Reise (31.12.2026, ADR-0286)

Ergänzt 6.33. Regeln für den Inhalt stehen in `components/workspace/reise-rahmen.css` unter `data-reise-stil`; nur Navigation und Tagesleiste gelten in jeder Ansicht der Reise.

**Tagesfarben.** Quelle ist `lib/trips/tagesfarbe.ts`, die Tokens heissen `--jet-tag-1` bis `--jet-tag-8`. Tag 9 hat wieder die Farbe von Tag 1. Das Kontrastminimum gilt für Hell gegen Weiss, Seitengrund und ruhige Fläche, für Dunkel gegen Karte, Navigation, Seitengrund und Auswahl.

| Tag | Hell | Kontrast mindestens | Dunkel | Kontrast mindestens |
|---|---|---|---|---|
| 1 | `#1d715e` | 5.2 | `#5fc3a5` | 6.0 |
| 2 | `#b4532a` | 4.4 | `#f2996f` | 5.8 |
| 3 | `#7a6410` | 5.1 | `#d9bd4e` | 6.9 |
| 4 | `#12372c` | 11.6 | `#b9c9c0` | 7.4 |
| 5 | `#9a3e5c` | 5.8 | `#ec94b3` | 5.8 |
| 6 | `#0f766e` | 4.9 | `#53cbd2` | 6.6 |
| 7 | `#8a4b12` | 6.0 | `#dda66b` | 5.9 |
| 8 | `#4d7124` | 5.0 | `#a4cb70` | 6.9 |

- Die Farbe trägt Striche, Punkte und den Kartenpin, nie Fliesstext. Auf einer gefüllten Tagesfarbe steht `--jet-tag-auf`; Weiss auf den hellen Werten erreicht mindestens 4.9.
- Datum oder Tagesnummer steht immer daneben. Die Farbe allein sagt nie, welcher Tag gemeint ist.
- Die Karte ist in Hell und Dunkel hell und nimmt immer den hellen Wert. Ohne gewählten Tag sind alle Pins neutral.

**Aufteilung.** Ab 50 rem Inhaltsbreite Plan links, Karte rechts über die ganze verfügbare Höhe; die Karte bleibt beim Scrollen und beim Wechsel zwischen Übersicht und Plan stehen. Darunter eine Spalte mit Umschalter. Die Grenze rechnet in rem, damit 200 % Schrift von selbst zu einer Spalte führt. Ohne Position keine Kartenfläche.

**Eine Tagesnavigation.** Mit Seitenleiste stehen die Tage dort, sonst in der Leiste unter der Kopfzeile. Nie beides und nie zusätzlich im Plan. Tage laufen in ihrer Leiste seitlich, die Seite nie.

**Navigation.** Seitenleiste: Übersicht, Reiseplan, Karte (nur einspaltig), Organisieren, Tage, Budget, Notizen, Vorbereitung, Einreise. Untere Leiste: Plan, Karte, Organisieren; ohne Karte Übersicht statt Karte. In der Übersicht ist «Plan» als Bereich markiert. Die Beschriftungen der schmalen Seitenleiste sind 11 px, eine Ausnahme von der kleinsten Schriftgrösse, weil Symbol, Name für Screenreader und ausgeklappte Leiste daneben stehen.

**Abschnitte** (`Klappbereich`). Weisse Karte oder Kartenliste ohne Rand, Überschrift 1.5 rem als Knopf mit `aria-expanded`, rechts höchstens ein Wert. Alle sind anfangs offen; der Stand bleibt beim Ansichtswechsel, nicht über einen Neustart. Reihenfolge: Noch zu erledigen, Reservierungen, Entdecken, Budget, Notizen, Reiseplan, Einreise und Vorbereitung. Ein leerer Abschnitt sagt, was fehlt, und bietet den vorhandenen Weg an. Er zeigt nie Beispielangebote.

**Route auf dem Handy.** Bis 640 px stehen die Ziele in einer Reihe zum Wischen, damit der Kopf niedrig bleibt. Ist die Titelfläche schmaler als 16 rem, also bei grosser Schrift, brechen sie um: Jeder Ort ist ohne Wischen ganz zu sehen.

**Knöpfe in schmalen Karten** brechen um, statt Text abzuschneiden. Zuerst geben Lücken und Innenabstände nach: Sie sind schmal an die Bildschirmbreite gebunden (`min(…rem, …vw)`) und wachsen nicht mit der Schrift. Das gilt auch für das geöffnete Menü «Reiseoptionen». Schriften fallen je Rechner anders breit aus: Eine Prüfung bei 200 % rechnet darum mit etwas mehr Laufweite. Unter 13 rem Planbreite steht das Symbol der Zeitachse über dem Text statt daneben, damit ganze Wörter in die Zeile passen. In der Tagesansicht gilt dasselbe für Uhrzeit, Symbol und «…»-Knopf. In der Übersicht steht das Symbol eines Schritts dann über seinem Text, und lange Wörter trennen sich mit Trennstrich.

### 6.35 Ablauf des Reiseplans (01.01.2027, ADR-0288)

Ergänzt 6.33 und 6.34. Regeln in `components/workspace/reise-ablauf.css`, jede unter `data-reise-stil`. Keine neuen Farben.

**Grund und Karten.** Im Ablauf fällt die weisse Planfläche weg. Karten stehen frei auf dem Seitengrund, getrennt durch Abstand. Die Route steht ohne gewählten Tag in einer eigenen Karte darüber.

**Tag.** Pfeil zum Auf- und Zuklappen, Datumsfeld in Tagesfarbe (Wochentag kurz, Tageszahl), Wochentag gross (1.375 rem), darunter Datum, Anzahl Einträge und eingetragene Summe. Zwei Knöpfe: Der Pfeil klappt, die Überschrift wählt den Tag und bewegt die Seite nicht. Der gewählte Tag trägt zusätzlich ein Ortszeichen in Tagesfarbe. Ohne Datum steht «Tag 3». Unter 17 rem Planbreite (grosse Schrift auf dem Handy) steht der Wochentag in voller Breite unter dem Datumsfeld, damit er nicht zwischen Buchstaben umbricht.

**Ruhiger Eintrag.** Symbol in Tagesfarbe, Name, Uhrzeit als ruhiges Feld rechts, «…». Kein Preis, kein Stand, keine Notiz. Die Art steht für Screenreader beim Namen. Ist der Plan schmaler als 22 rem, rückt die Uhrzeit über den Namen; unter 13 rem auch das Symbol.

**Zwischen den Tagen.** «Weiter nach …», Hinreise, Rückreise und «Unterkunft fehlt noch» sind Karten mit Symbol, Stand und höchstens zwei Wegen. «Suchen» öffnet «Organisieren» und startet keine Suche. Ohne Reisedaten wird keine fehlende Unterkunft behauptet.

**Springen.** Der gewählte Tag steht direkt unter der Kopfzeile. Nach dem Öffnen bleibt er dort, solange sich die Seite noch ordnet: höchstens eine Sekunde und nur bis zur ersten Eingabe.

**«Ort hinzufügen».** Weisse Zeile am Ende jedes Tages. Die Fläche dazu hat drei Formen: über der Karte (zwei Spalten; die Karte bleibt geladen und nimmt keinen Fokus an), bildschirmfüllend (eine Spalte) oder direkt am Tag (keine Karte). Reihenfolge: eigener Ort, Ideen, «Etwas anderes eintragen», «Aktivitäten suchen». Escape schliesst, der Fokus kehrt an den Tag zurück, angefangener Text bleibt. Beim Speichern ruhen alle Knöpfe per `aria-disabled`, damit der Fokus nicht verloren geht.

**Karte.** Mit gewähltem Tag steht oben «Ganze Reise» neben dem Datum. «Ziele» und «Mit Anreise» erscheinen nur, wenn die ganze Reise zu sehen ist.

### 6.36 Ideen je Ziel (01.01.2027, ADR-0289)

Ergänzt 6.34 und 6.35. Keine neuen Farben.

**Übersicht, «Entdecken».** Eine Gruppe je Ziel: Ortsbild 64 px (`Reisefoto`, ohne Foto das neutrale Motiv, ⓘ nur beim echten Foto), daneben der Ortsname, darunter weisse Karten. Je Ziel sind vier Ideen offen, «Alle 10 Ideen für Kyoto anzeigen» klappt nur dieses Ziel auf. Ein mehrmals besuchtes Ziel steht einmal. Geplante Ideen fallen weg; sind alle geplant, steht ein Satz mit Haken.

**Karte einer Idee.** Themensymbol und Thema, Name, ein bis zwei Sätze. «Eintragen» steht nur bei Zielen mit mindestens einem zugeordneten Reisetag zur Verfügung. Fehlt ein Tag, bleiben die Karten sichtbar und ein Hinweis unter dem Ortsnamen erklärt die nötige Zuordnung. Das Ortsfoto gehört zur Gruppe.

**Themensymbole** (`IdeeSymbol`, Lucide): Kultur = Gebäude, Natur = Bäume, Wasser = Wellen. Sie sind Schmuck; das Thema steht in der Übersicht als Wort daneben, im Plan trägt der Name die Aussage.

**Plan, «Ort hinzufügen».** Dieselben Ideen mit Themensymbol. Ohne Ideen steht «Für Osaka hat Jetnity noch keine Ideen.» mit dem Hinweis auf «Organisieren», nie eine leere Fläche.

## 7. Responsive-Regeln

Verbindlich für alle V2-Oberflächen. Referenzbreiten: **280, 320, 360, 375, 390, 430, 768, 1280 px**, dazu Landscape (844×390 und 667×375).

### 7.1 Kein horizontales Scrollen, kein Verstecken

Auf keiner V2-Seite darf horizontal gescrollt werden müssen, und kein Inhalt darf außerhalb des Viewports liegen.

**Ursachen werden behoben, nicht kaschiert.** `overflow-hidden` bzw. `overflow-x-hidden` darf nicht auf `main`, `body` oder ganze Seitenbereiche gelegt werden, um zu breite Inhalte unsichtbar zu machen. Genau das war der Zustand vor diesem Pass: ein `overflow-hidden` auf `main` hat auf der Startseite Inhalte bis zu 408 px breit abgeschnitten, ohne dass es als Fehler auffiel.

Erlaubt bleibt Clipping dort, wo es dem Bild dient:

- Karten und Sektionen mit Radius, die ihren eigenen Inhalt begrenzen
- bewusst über den Rand laufende **dekorative** Flächen (Glow, Verlauf). Diese werden mit `aria-hidden="true"` markiert, damit ihre Absicht erkennbar ist.

### 7.2 Grid- und Flex-Spuren müssen schrumpfen dürfen

Häufigste Ursache für zu breite Layouts: eine `auto`-Spur wächst auf die Mindestbreite ihres Inhalts und sprengt den Container.

- Grid-Spuren, die Inhalt tragen, als `minmax(0,…)` definieren, nicht als `1fr` oder `0.8fr`
- Grid- und Flex-Kinder mit Text, Eingabefeldern oder verschachtelten Layouts erhalten `min-w-0`
- horizontale Scroller (`overflow-x-auto`) funktionieren nur, wenn ihr Elternelement `min-w-0` hat; sonst wächst die Spur mit und der Scroller greift nie
- `<input>` in flexiblen Zeilen brauchen `w-full min-w-0`, sonst wirkt ihre intrinsische Standardbreite
- nutzergenerierte Texte (Reisetitel, Orte) mit `break-words` absichern

### 7.3 Feste Höhen sind Mindesthöhen und wachsen mit dem Breakpoint

Keine großen `min-h`-Werte pauschal für alle Breiten. Staffelung von der kleinen Breite nach oben, zum Beispiel Hero `min-h-[520px] sm:min-h-[600px] lg:min-h-[720px]`. So bleibt die Desktop-Wirkung unverändert und Landscape auf dem Telefon nutzbar.

### 7.4 Typografie auf kleinen Geräten

Große Schriftgrade werden unterhalb `sm` (640 px) reduziert, darüber bleiben sie unverändert:

- Hero-Headline `text-[clamp(34px,7vw,78px)]` – die Untergrenze greift nur unter 600 px
- Sektions-Headlines `text-3xl sm:text-5xl` statt `text-4xl` auf allen Breiten

### 7.5 Touch-Ziele

- Primäraktionen, Menüpunkte und Icon-Buttons mindestens 44 px hoch
- Icon-Buttons in Listen mindestens 40 px
- freistehende Textlinks dürfen kleiner sein, brauchen aber Abstand: bei Zielen unter 24 px darf sich der 24-px-Radius um zwei Ziele nicht überschneiden (WCAG 2.2, SC 2.5.8, Ausnahme „Spacing“)
- `Als gebucht markieren` / `Buchung korrigieren` sind Aktionen, keine Siegel: `min-h-11`, sichtbarer Fokusring in `brand-600`

### 7.5a Status nicht nur über Farbe

Buchungs- und Abdeckungsstatus im Trip Workspace tragen immer einen lesbaren Text (`Gebucht`, `Ausgewählt`, `Noch offen`, `Noch nicht vollständig bestimmbar`). Die Fläche darf den Status stützen, ersetzt die Worte aber nicht. Statusfarben kommen nur aus den `status`-Familien (2.2) und stützen das Wort, ersetzen es nie; auch `gewaehlt` (gestrichelt) und `gebucht` (gefüllt) unterscheiden sich in Form, nicht nur in Farbe. Siegel sind `span`, keine Buttons.

### 7.6 Eingabefelder

Felder tragen unterhalb `sm` mindestens **16 px** Schriftgröße (`text-base sm:text-sm`). Kleinere Werte lösen auf iOS beim Fokus einen automatischen Zoom aus, der das Layout verschiebt.

Jedes Feld hat genau ein Bedienelement pro Funktion. Das `Input`-Primitiv bringt für `type="password"` bereits einen Umschalter mit; Formulare bauen keinen zweiten daneben.

`Input` in Grösse `md` ist auf Touch 44 px hoch und mit Maus 40 px (`pointer-fine:h-10`), wie `Button`. Das Eingabeelement füllt die ganze Feldhöhe, damit jeder Tipp auf das Feld trifft; Anzeigen- und Leeren-Knopf sind auf Touch 44 × 44 px. In Weiss-Mint zeichnet der Feldrahmen Fläche und Fokus: Das innere Element bleibt durchsichtig und ohne eigenen Fokusrahmen (`data-eingabefeld` in `styles/white-mint.css`), sonst stehen zwei Rechtecke ineinander.

### 7.6a Feldfehler

Fehler sitzen am betroffenen Feld, nicht nur in einer Meldung unter dem Formular. Beim Absenden werden **alle** ungültigen Felder markiert. Anschließend scrollt die Ansicht zum ersten Fehler und setzt den Fokus dorthin, damit auf dem Telefon niemand unterhalb der Absenden-Taste hängen bleibt.

Sichtbare Signale sind immer mehrere: Rahmen in `danger-600`, ruhige Fläche `surface-50`, Marken-Icon und Text. Reines Rot allein ist kein Fehlersignal.

Jedes fehlerhafte Feld trägt `aria-invalid` und `aria-describedby` auf die eigene Meldung (`role="alert"`). Eine allgemeine Zeile „Bitte prüfe die markierten Angaben.“ darf ergänzen, ersetzt die Feldmeldung aber nicht. Korrigiert der Nutzer das Feld, verschwindet genau dieser Fehler.

Formulare, die eigene Prüfung brauchen, setzen `noValidate`, damit der native Browser-Hinweis die Feldmeldung nicht verdeckt.

### 7.7 Beschriftungen

Das `Label`-Primitiv kürzt einzeilige Feldnamen mit Ellipse. Satzlanger Text – etwa eine Einwilligung mit Links – bekommt `multiline` und bricht dann um. Ohne das erzwingt `truncate` eine Zeile, die die Seite verbreitert und Linktext unerreichbar macht.

Symbole gehören in die dafür vorgesehenen Eigenschaften: `leftIcon` bzw. `rightIcon` beim Button, `icon` bei der Beschriftung. Der Grund ist dieselbe Preflight-Regel in beiden Fällen: `svg { display: block }` macht ein Symbol im laufenden Text zu einer eigenen Zeile. Beim Button rutscht es dadurch unter die Aufschrift, bei der Beschriftung über den Feldnamen.

### 7.8 Waagrechte Scrollbereiche

Inhalte, die auf schmalen Geräten nicht sinnvoll umbrechen – Tabellen, Reiter, Chip-Reihen – bekommen die Komponente `ScrollRow` statt eines nackten `overflow-x-auto`. Sie löst drei Punkte, die sonst regelmäßig fehlen:

- der Bereich selbst trägt `min-w-0`, sonst wächst die umgebende Spur auf die volle Inhaltsbreite und es gibt nichts zu scrollen
- `overscroll-x-contain` verhindert, dass eine Wischbewegung am Rand die Zurück-Navigation des Browsers auslöst
- weiche Kanten zeigen an, dass seitlich weiterer Inhalt steht; sie erscheinen nur an der Seite, an der wirklich etwas liegt

Der Bereich ist über `tabIndex` auch mit der Tastatur bedienbar. Erste und letzte Kachel müssen vollständig erreichbar sein, und die Seite selbst darf dadurch kein waagrechtes Scrollen bekommen.

### 7.9 Untergrund des Dokuments

Die Fläche liegt auf `html`, nicht auf `body`. Sichtbar wird sie beim Überdehnen des Scrollbereichs auf iOS und unterhalb von Seiten, die kürzer sind als der Viewport. Sie muss deshalb dieselbe warme Fläche zeigen wie die Seiten; eine abweichende Farbe fällt genau in dem Moment auf, in dem der Nutzer die Seite anfasst.

### 7.10 Safe Area

`viewport-fit` bleibt bewusst auf `auto`. iOS begrenzt den Viewport damit selbst auf den sicheren Bereich, Inhalte geraten nicht unter Notch oder Home-Indikator. `cover` würde diesen Schutz abschalten und Randabstände in jeder Sektion nötig machen – ohne Gewinn, da die V2-Sektionen ohnehin mit Außenabstand als Karten liegen.

Randverankerte Elemente rechnen zusätzlich `env(safe-area-inset-*)` ein, weil die App per Manifest als `standalone` installierbar ist und in diesem Modus (Android edge-to-edge) echte Insets auftreten:

- Kopfzeile: `pt-`/`pl-`/`pr-[env(safe-area-inset-*)]`
- Footer: `pb-`/`pl-`/`pr-[env(safe-area-inset-*)]`
- fixierte Elemente wie „Nach oben“: `bottom-[calc(1.5rem+env(safe-area-inset-bottom))]`. «Nach oben» erscheint erst nach etwa einer Bildschirmhöhe Scrollweg (`nachObenSchwelle`), wo rechts kein freier Rand ist (Telefon, Arbeitsbereich unter 1024 px) nur beim Hochscrollen, tritt bei offenem Dialog zurück und hat eine 44-px-Trefferfläche mit 36-px-Sichtfläche, damit er Preise und Aktionen möglichst wenig deckt.

Im normalen Browser sind diese Werte 0, das Layout bleibt unverändert.

### 7.11 Navigation im Arbeitsbereich

- **Ab 80 rem:** beschriftete Seitenleiste (15 rem), dauerhaft offen. Gruppen: «Diese Reise» (nur in einer geöffneten Reise: Übersicht, Reiseplan, Organisieren, Vorbereitung, Einreise & Visum), «Mein Bereich», «Reise planen» und «Entdecken», unten die Darstellung.
- **64 bis 80 rem:** Symbolleiste (4,5 rem), die sich beim Zeigen oder mit der Tastatur über den Inhalt öffnet, ohne ihn zu verschieben.
- **Darunter:** untere Leiste mit den fünf Reisebereichen. Das Menü beginnt mit «Mein Bereich». Die Gruppe «Diese Reise» erscheint erst ab 64 rem.

Ein Link fehlt auf der Seite, zu der er führen würde: «Reise fortsetzen» gibt es nicht in der offenen Reise. Ohne Konto stehen nur Bereiche da, die sich öffnen lassen, dazu «Anmelden». «Reise planen» ist in jeder Kopfzeile eine Nebenaktion mit Umriss; die eine Hauptaktion steht im Inhalt, auf dem Telefon zusätzlich im geöffneten Menü.

### 7.12 Versteckte gemountete Bereiche

Besuchte Mobile-Bereiche im Trip Workspace bleiben eingehängt, damit ein Tabwechsel keine neue Suche auslöst. Sie tragen `hidden` und `inert`.

Die HTML-Eigenschaft `hidden` allein reicht nicht, wenn derselbe Knoten eine Tailwind-Display-Klasse trägt (`grid`, `flex`, `block`). Utilities überschreiben Preflight `[hidden] { display: none }`. Deshalb trägt ein verborgener Bereich nur `hidden`, niemals zusätzlich eine Display-Utility. Sichtbarkeit wird über `getComputedStyle` und Layoutbox geprüft, nicht nur über das Attribut.

### 7.13 Eine Kopfzeile, auf dem Handy einzeilig

Startseite, Reiseplanung, Meine Reisen, Reise und Konto teilen eine Kopfzeile. Sie ist ein gemeinsamer Baustein, nicht nur gemeinsame Klassen: `KopfLeiste` (`components/layout/KopfLeiste.tsx`, Varianten `oeffentlich` und `arbeitsbereich`, Plätze `mitte`, `aktionen`, `kontomenue` und `darunter`) rendert Menü-Knopf, Logo, Aktionsreihe und Profil; `PublicNavbar` und `WorkspaceShell` füllen nur die Plätze und eigene Menüinhalte. Die Auth- und Abmeldelogik bleibt in `WorkspaceAccountMenu` unverändert. Die `kopf-*`-Klassen: `[ ☰ ]  JETNITY   [ Begleiter ]  [ Profil ]`. Das Menü sind drei Linien ohne Rahmen und ohne sichtbaren Text, 44 × 44 px, `aria-label` «Menü», mit `aria-expanded` und `aria-controls`; Escape und Fokusrückgabe bleiben. Das Logo ist das vorhandene Originalbild, 48 px hoch (40 px unter 360 px), nie verzerrt oder beschnitten. «Begleiter» ist eine ruhige beschriftete Pille mit dem Compass-Symbol und erscheint nur, wo der Reisebegleiter wirklich verfügbar ist (Reise im Konto, Konto-Arbeitsbereich). «Reise ändern» steht nicht mehr in der Kopfzeile, sondern im Reisekopf neben dem Titel (6.2). Das Profil ist ein stilles Symbol rechts, 44 × 44 px, ohne grossen Rahmen. Hell/Dunkel steht im Arbeitsbereich in der Seitenleiste unter «Darstellung» (nur Hell und Dunkel, `aria-pressed`), auf öffentlichen Seiten im Kontomenü. Dort steht jedes Ziel nur einmal: Das Telefonmenü nennt die Seiten und «Reise planen», das Kontomenü Sitzung und Darstellung, der Fuss Rechtliches und Hilfe. Menü- und Profilziel sind fest 44 px, nicht in `rem`, damit grössere Schrift die Zeile nicht umbrechen lässt; die öffentliche Leiste bricht unter `md` nie um. Höhe 60–61 px plus Safe Area, ab 64 rem 72 px; gleich hoch auf der Startseite und im Arbeitsbereich. «Reise planen» steht ab 64 rem in der Kopfzeile, darunter nur im Menü. Nur bei `data-flow` (Schrift ab 150 %) darf der Arbeitsbereich umbrechen. Geprüft bei 320, 390, 430 und 1440 px in Chromium und WebKit.

---

### 7.14 Sehr schmal, quer und sehr breit

Die untere Leiste wechselt bei grosser Schrift (ab 24 px), unter 360 px Breite, unter 500 px Höhe und bei offener Tastatur in den Fluss. Ohne grosse Schrift ordnet sie sich dort als Raster (`data-flow-raster`): unter 544 px zwei Spalten (die fünfte Taste über die volle Breite), ab 544 px (Querformat) fünf Spalten mit Symbol über dem Wort. Bei grosser Schrift bleibt die gestapelte Liste.

Die Reiseaktionen der Kopfzeile schrumpfen unter 768 px nicht; unter 320 px mit zwei Reiseaktionen entfällt das Logo in der Kopfzeile (es steht im Menü und in der Fusszeile), damit nichts überlappt.

Ab 2400 px Breite wächst die Grundschrift auf 112,5 %, ab 3200 px auf 125 % (in Prozent, damit eine eigene Schriftgrösse im Browser erhalten bleibt). Alles in `rem` wächst mit, die Zeichen pro Zeile bleiben gleich; die Werte liegen unter der Schwelle für „grosse Schrift“ (24 px), damit die Leisten nicht in den Fluss wechseln. Geprüft bei 1920, 2560 und 3840 px.

---

## 8. Regeln für neue Komponenten

1. Keine Hex-Literale in `className`. Nur Tokens.
2. Keine neue Farbe einführen, ohne zu prüfen, ob ein Token perzeptuell schon passt.
3. Kein Blau, kein Violett, kein Gradient-AI-Look.
4. Neue Tokens brauchen einen Eintrag in dieser Datei und in [DECISIONS.md](DECISIONS.md).
5. Sichtbare Neugestaltung bestehender Oberflächen braucht vorher Freigabe.
6. Neue Komponenten werden vor dem Abschluss auf den Referenzbreiten aus Abschnitt 7 geprüft.
