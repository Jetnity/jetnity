# Official Truth Österreich V2 – kleinstmöglicher späterer Aktivierungspfad

Stand: 23.12.2026  
Status: **Dokumentation only / nicht ausgeführt / RESEARCH_ONLY**

Dieser Text beschreibt den späteren Weg. Er aktiviert nichts.

## Vorhandene Komponenten, die später genutzt werden

| Komponente | Rolle |
| --- | --- |
| `MethodAuthorityPanel` unter `/admin/official-truth/at-method` | Bestehende Owner+AAL2-Methodenfreigabe |
| `getAtHumanRelease()` und `JETNITY_OFFICIAL_AT_PRODUCTION_METHOD_OWNER_V2` | Bestehende Production-Methodenauswahl, derzeit Rev. 2 |
| `AT_CH_METHOD_V3_CANDIDATE` | Unapproved Nachfolger mit Dezember-Pins |
| `APPROVED_COPY` in `at-visitor-release-server.ts` | Bestehende Produktcopy-Schranke, derzeit `null` |
| `/api/readiness/at-visa` | Bestehender Besucherpfad mit Dev-/Production-, Copy- und V1-Sperre |
| `jetnity_source_bound_at_visa_v1` | Bestehende geschützte Besucher-RPC |
| `selectedAustriaProduction()` und `JETNITY_OFFICIAL_AT_PRODUCTION_VISITOR_V1` | Bestehendes Besucherflag |
| BG1 | Bestehender fünfminütiger Integritätsschutz |
| `/admin/official-truth/at-source-v3` | Bestehender Quellen-Owner-Pfad, getrennt von der Methode |

Es entsteht keine neue Freigabeplattform.

## Was dieser Slice nicht tut

- Keine DB-Installation.
- Keine ENV-Änderung.
- Keine Umstellung von `getAtHumanRelease()` auf Rev. 3.
- Keine Owner-Aktion.
- Keine Produktcopy.
- Keine Öffnung der V1- oder Production-Sperren.

## Ob noch eine DB-Installation erforderlich wäre

Ja, vor einer späteren Kundenauskunft.

Die bestehenden Production-Quellen-, Methoden- und Besucherobjekte sind historisch an November-Pins bzw. Rev. 2 gebunden. Die Dezember-Originale weichen davon ab. Deshalb reicht ein Code-Merge dieses Drafts nicht.

Vor einer späteren Aktivierung wäre ein frischer Production-Read-only-Inventar-Lauf nötig. Dieser Slice hat Production nicht gelesen. Unabhängig vom aktuellen Katalogstand gilt:

1. Die Dezember-Originale müssen append-only als neue Quellenfassung hinterlegt werden. Alte Originale bleiben unverändert.
2. Ein BG1-Nachfolger muss die neue Quellenfassung schützen.
3. Die Methode Rev. 3 darf erst nach gesonderter Owner+AAL2-Methodenfreigabe gelten.
4. Eine positive CH→AT-Faktversion darf erst nach aktuellem Quellen-, Methoden- und BG1-Nachweis entstehen.
5. `APPROVED_COPY` und das Besucherflag bleiben eigene, spätere Produktfreigaben.

Ob einzelne dieser Objekte in Production bereits teilweise installiert sind, muss der spätere Read-only-Lauf feststellen. Fehlende Objekte wären eine eigene, PO-gegatete Installation. Vorhandene Objekte dürfen nicht still auf Dezember-Pins umgeschrieben werden.

## Reihenfolge später, jeweils mit eigener Freigabe

1. Unabhängige Exact-Head-TL-Abnahme dieses Drafts.
2. Frischer amtlicher Quellenabruf gegen die hier gebundenen Dezember-Hashes.
3. Read-only Production-Inventar.
4. Falls nötig: gesonderte Production-Installation der Dezember-Quellenfassung und des BG1-Nachfolgers.
5. Owner+AAL2-Quellenentscheid für genau diese Originale.
6. Gesonderte Owner+AAL2-Methodenfreigabe Rev. 3 über den bestehenden `MethodAuthorityPanel`.
7. Gesonderte Produktfreigabe: `APPROVED_COPY`, danach Besucherflag.
8. Fail-closed-Nachweise: CH accepted nur im freigegebenen Scope; andere und gemischte Pässe unavailable.

Methodenfreigabe ist keine Produktfreigabe. Ein Flag allein veröffentlicht nichts.
