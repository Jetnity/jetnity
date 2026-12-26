import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { attentionAbleiten } from '@/lib/trips/attention'
import { aufenthalte } from '@/lib/trips/aufenthalt'
import { unterkunftAbdeckung } from '@/lib/trips/naechte-abdeckung'
import { buchungsstatusAnwenden } from '@/lib/trips/buchung'
import { gastCreateBelegungLesen, gastCreateGate } from '@/lib/trips/create-entry'
import { MOBILITY_MODES } from '@/types/trips'
import {
  GastreiseBestehtFehler,
  SCHLUESSEL,
  aktiveGastreiseVorpruefen,
  gastspeicherLaden,
  gastreiseAnlegen,
  gastreiseLadenNach,
  gastreiseSpeichern,
} from '@/lib/trips/gastspeicher'
import { kostenbild } from '@/lib/trips/kostenbild'
import { preisLesen } from '@/lib/trips/planpunkt-preis'
import { reiseschritteAbleiten } from '@/lib/trips/reiseschritte'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { routeHinweiseAusBericht } from '@/lib/trips/trip-audit-v1/route-hinweise'
import { tripZeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { inventar } from '@/lib/trips/trip-plan-integrated/day'
import { istCommercialLiveBehauptungErlaubt } from '@/lib/commercial-provenance'
import { bedeutung } from '@/lib/reiseaenderung/direct/bestaetigung'
import { manuellVorschau } from '@/lib/reiseaenderung/direct/speichern'
import { rueckgabePlanen, rueckgaengigSpeichern, RUECKNAHME_FRIST_MS } from '@/lib/reiseaenderung/direct/rueckgaengig'
import { varianteAusprobieren } from '@/lib/reiseaenderung/simulation/variante'
import type { Trip } from '@/types/trips'
import {
  AUDIT_SEED,
  HEUTE,
  UNDO_SEED,
  direkteReise,
  gastEingabe,
  kostenreise,
  n12Punkt,
  nachtfaehre,
  nachtfaehreMitAnconaNacht,
  rundflug,
  splitAufenthalt,
  zeitkonfliktAuswertbar,
  zeitkonfliktReise,
} from './fixtures'
import { speicherStellen } from './speicher'
import type { Produktbefund, Pruefstatus, SzenarioErgebnis, Tw9GruppeId } from './types'

const ROOT = process.cwd()

function json(wert: unknown): string {
  return JSON.stringify(wert)
}

function klon<T>(wert: T): T {
  return structuredClone(wert)
}

function schritteVon(reise: Trip) {
  const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
  return {
    bericht,
    schritte: reiseschritteAbleiten({
      reise,
      bericht,
      attention: attentionAbleiten({ reise }),
      reisendeBearbeitbar: true,
      heute: HEUTE,
    }),
  }
}

function alleIds(reise: Trip): string[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag].map((punkt) => punkt.id).sort()
}

type Fall = {
  id: string
  gruppe: SzenarioErgebnis['gruppe']
  titel: string
  umfang?: SzenarioErgebnis['umfang']
  erwartung: string
  funktionen: string[]
  datei?: string
  zeile?: number
  lauf: () => Promise<{ ok: boolean; beobachtung: string; status?: Pruefstatus }> | { ok: boolean; beobachtung: string; status?: Pruefstatus }
}

export async function alleSzenarien(): Promise<{ szenarien: SzenarioErgebnis[]; befunde: Produktbefund[] }> {
  const speicher = speicherStellen()
  const szenarien: SzenarioErgebnis[] = []
  const befunde: Produktbefund[] = []

  const faelle: Fall[] = [
    {
      id: 'S01-01',
      gruppe: 'TW9-01',
      titel: 'Gastreise anlegen erzeugt genau einen Graphen mit Formular-Kennung',
      erwartung: 'gastreiseAnlegen speichert eine Reise; clientRef bleibt die Kennung.',
      funktionen: ['gastreiseAnlegen', 'gastspeicherLaden'],
      datei: 'lib/trips/gastspeicher.ts',
      zeile: 865,
      lauf: () => {
        speicher.leeren()
        const eingabe = gastEingabe()
        const reise = gastreiseAnlegen(eingabe)
        const geladen = gastspeicherLaden().aktiv
        const ok = reise.id === eingabe.clientRef && geladen?.id === reise.id && reise.days.length === 6
        return { ok, beobachtung: `id=${reise.id} tage=${reise.days.length} geladen=${geladen?.id ?? 'null'}` }
      },
    },
    {
      id: 'S01-02',
      gruppe: 'TW9-01',
      titel: 'Zweite Gastreise wird abgelehnt',
      erwartung: 'Bestehende Gastreise bleibt; zweites Anlegen wirft GastreiseBestehtFehler.',
      funktionen: ['gastreiseAnlegen', 'gastCreateGate'],
      datei: 'lib/trips/gastspeicher.ts',
      zeile: 877,
      lauf: () => {
        speicher.leeren()
        const erste = gastreiseAnlegen(gastEingabe())
        let geworfen = false
        try {
          gastreiseAnlegen(gastEingabe({ clientRef: 'trip-wia-i1-zweite' }))
        } catch (fehler) {
          geworfen = fehler instanceof GastreiseBestehtFehler
        }
        const gate = gastCreateGate({ angemeldet: false, belegung: gastCreateBelegungLesen() })
        const ok = geworfen && gastspeicherLaden().aktiv?.id === erste.id && gate.erlaubt === false
        return { ok, beobachtung: `geworfen=${geworfen} aktiv=${gastspeicherLaden().aktiv?.id} gate=${json(gate)}` }
      },
    },
    {
      id: 'S01-03',
      gruppe: 'TW9-01',
      titel: 'Create-Gate ohne beobachteten Speicher bleibt geschlossen',
      erwartung: 'nicht_beobachtet erlaubt kein Anlegen.',
      funktionen: ['gastCreateGate'],
      datei: 'lib/trips/create-entry.ts',
      zeile: 111,
      lauf: () => {
        const gate = gastCreateGate({ angemeldet: false, belegung: { art: 'nicht_beobachtet' } })
        return { ok: gate.erlaubt === false && gate.grund === 'nicht_beobachtet', beobachtung: json(gate) }
      },
    },
    {
      id: 'S01-B1',
      gruppe: 'TW9-01',
      titel: 'Browser-/Geräte-Create-Sicht',
      umfang: 'ausserhalb',
      erwartung: 'Nicht Teil dieser Offline-Intelligence-Prüfung.',
      funktionen: [],
      lauf: () => ({ ok: true, status: 'BLOCKED', beobachtung: 'Safari, Gerät und Screenreader sind in diesem Offline-Auftrag nicht ausführbar.' }),
    },
    {
      id: 'S02-01',
      gruppe: 'TW9-02',
      titel: 'Reload erhält Original-IDs und Buchungsfelder',
      erwartung: 'Speichern und erneutes Laden liefern denselben Grapheninhalt.',
      funktionen: ['gastreiseSpeichern', 'gastreiseLadenNach'],
      datei: 'lib/trips/gastspeicher.ts',
      zeile: 767,
      lauf: () => {
        speicher.leeren()
        const angelegt = gastreiseAnlegen(gastEingabe())
        const transfer = n12Punkt({
          id: 'transfer-reload',
          kind: 'transfer',
          title: 'WORK TEST Zug',
          dayId: angelegt.days[0]!.id,
          stageId: angelegt.stages[0]!.id,
          startsOn: angelegt.startDate,
          startsAt: '09:00',
          endsOn: angelegt.startDate,
          endsAt: '12:00',
          mobilityMode: 'rail',
          mobilityEvidence: 'user',
          originName: 'Zürich',
          destinationName: 'Split',
          priceAmount: 0,
          priceCurrency: 'CHF',
          bookingStatus: 'booked',
          bookingSource: 'user',
          bookingConfirmedAt: '2026-12-01T00:00:00.000Z',
          connectionRef: 'TEST-BOOK-1',
        })
        const mitPunkt = {
          ...angelegt,
          days: angelegt.days.map((tag, index) => (index === 0 ? { ...tag, items: [transfer] } : tag)),
        }
        gastreiseSpeichern(mitPunkt)
        const geladen = gastreiseLadenNach(angelegt.id)
        const punkt = geladen?.days[0]?.items[0]
        const ok = !!geladen && punkt?.id === 'transfer-reload' && punkt.connectionRef === 'TEST-BOOK-1'
          && punkt.bookingSource === 'user' && punkt.priceAmount === 0 && geladen.revision === mitPunkt.revision
        return { ok, beobachtung: json({ id: punkt?.id, ref: punkt?.connectionRef, preis: punkt?.priceAmount, revision: geladen?.revision }) }
      },
    },
    {
      id: 'S02-02',
      gruppe: 'TW9-02',
      titel: 'Ungültiger Speicher ist kein leerer Bestand',
      erwartung: 'Leerer Bestand ist fehlend; unlesbarer Eintrag ist ungueltig. Beide liefern aktiv=null, bleiben aber unterscheidbar.',
      funktionen: ['aktiveGastreiseVorpruefen', 'gastspeicherLaden'],
      datei: 'lib/trips/gastspeicher.ts',
      zeile: 727,
      lauf: () => {
        speicher.leeren()
        const leerVor = aktiveGastreiseVorpruefen()
        const leerStand = gastspeicherLaden()
        speicher.setzen(SCHLUESSEL.aktiv, '{kein JSON')
        const ungueltigVor = aktiveGastreiseVorpruefen()
        const ungueltigStand = gastspeicherLaden()
        const ok = leerVor.art === 'fehlend' && leerStand.aktiv === null
          && ungueltigVor.art === 'ungueltig' && ungueltigStand.aktiv === null
          && leerVor.art !== ungueltigVor.art
        return { ok, beobachtung: json({ leer: leerVor, ungueltig: ungueltigVor, leerAktiv: leerStand.aktiv, ungueltigAktiv: ungueltigStand.aktiv }) }
      },
    },
    {
      id: 'S02-B1',
      gruppe: 'TW9-02',
      titel: 'Safari-Speicherbeleg',
      umfang: 'ausserhalb',
      erwartung: 'Nicht Teil dieser Offline-Intelligence-Prüfung.',
      funktionen: [],
      lauf: () => ({ ok: true, status: 'BLOCKED', beobachtung: 'Nativer Safari-Speicher ist offline nicht prüfbar.' }),
    },
    {
      id: 'S03-01',
      gruppe: 'TW9-03',
      titel: 'Routenhinweise sind eine Projektion desselben Auditberichts',
      erwartung: 'routeHinweiseAusBericht liefert genau die vier Routenbereiche und dieselben Finding-IDs wie der Audit.',
      funktionen: ['tripAuditV1', 'routeHinweiseAusBericht'],
      datei: 'lib/trips/trip-audit-v1/route-hinweise.ts',
      zeile: 9,
      lauf: () => {
        const reise = nachtfaehre()
        const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const route = routeHinweiseAusBericht(bericht)
        const erwartetFindings = bericht.findings.filter((fund) => ['stays', 'mobility', 'flights', 'time'].includes(fund.domain))
        const erwartetSections = bericht.sections.filter((section) => ['stays', 'mobility', 'flights', 'time'].includes(section.domain))
        const ok = route.bericht === bericht
          && route.fehlendeBereiche.length === 0
          && json(route.findings.map((fund) => fund.id)) === json(erwartetFindings.map((fund) => fund.id))
          && json(route.sections.map((section) => section.domain)) === json(erwartetSections.map((section) => section.domain))
          && erwartetFindings.length > 0
          && erwartetSections.length === 4
        return { ok, beobachtung: json({ routeFindings: route.findings.map((f) => f.id), erwartetFindings: erwartetFindings.map((f) => f.id), sections: route.sections.map((s) => s.domain), fehlendeBereiche: route.fehlendeBereiche }) }
      },
    },
    {
      id: 'S03-02',
      gruppe: 'TW9-03',
      titel: 'Kosten im Audit stammen aus demselben Kostenbild',
      erwartung: 'Übergebenes kostenbild und internes kostenbild erzeugen denselben Kostenbereich.',
      funktionen: ['kostenbild', 'tripAuditV1'],
      datei: 'lib/trips/trip-audit-v1/workspace-befunde.ts',
      zeile: 225,
      lauf: () => {
        const reise = nachtfaehre()
        const bild = kostenbild(reise)
        const ohne = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const mit = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true, kosten: bild })
        const a = ohne.sections.find((s) => s.domain === 'costs')
        const b = mit.sections.find((s) => s.domain === 'costs')
        return { ok: json(a) === json(b), beobachtung: json({ ohne: a?.detail, mit: b?.detail }) }
      },
    },
    {
      id: 'S03-B1',
      gruppe: 'TW9-03',
      titel: 'Gehostete Workspace-Navigation',
      umfang: 'ausserhalb',
      erwartung: 'Nicht Teil dieser Offline-Intelligence-Prüfung.',
      funktionen: [],
      lauf: () => ({ ok: true, status: 'BLOCKED', beobachtung: 'UI-Navigation und gehostete Preview sind ausserhalb des Offline-Scopes.' }),
    },
    {
      id: 'S04-01',
      gruppe: 'TW9-04',
      titel: 'Original-IDs bleiben über Audit, Kosten und Schritte erhalten',
      erwartung: 'Befund-, Kosten- und nichtleere Schrittziele zeigen auf gespeicherte Original-, Tages- oder Etappen-IDs.',
      funktionen: ['tripAuditV1', 'kostenbild', 'reiseschritteAbleiten'],
      datei: 'lib/trips/trip-audit-v1/audit.ts',
      zeile: 154,
      lauf: () => {
        const reise = splitAufenthalt()
        reise.days[0]!.items[0]!.endsOn = '2026-12-12'
        const ids = new Set(alleIds(reise))
        const { bericht, schritte } = schritteVon(reise)
        const bild = kostenbild(reise)
        const fundIds = bericht.findings.flatMap((fund) => fund.refs.itemIds ?? [])
        const kostenIds = [...bild.posten, ...bild.ohnePreis].map((posten) => posten.id)
        const zieleVon = (ziel: NonNullable<(typeof schritte.schritte)[number]['haupt']>['ziel'] | undefined) => {
          if (!ziel) return []
          if (ziel.art === 'eintragen') return [ziel.vorgabe.tagId]
          if (ziel.art === 'oeffnen' && ziel.aktion.planZiel) return [ziel.aktion.planZiel.id]
          if (ziel.art === 'suchen') return [ziel.etappeId, ziel.kanteId].filter((id): id is string => !!id)
          return []
        }
        const schrittZiele = schritte.schritte.flatMap((schritt) => [...zieleVon(schritt.haupt?.ziel), ...zieleVon(schritt.neben?.ziel)])
        const tagIds = new Set(reise.days.map((tag) => tag.id))
        const stageIds = new Set(reise.stages.map((stage) => stage.id))
        const ok = fundIds.every((id) => ids.has(id)) && kostenIds.every((id) => ids.has(id))
          && schrittZiele.length > 0
          && schrittZiele.every((id) => ids.has(id) || tagIds.has(id) || stageIds.has(id))
        return { ok, beobachtung: json({ fundIds, kostenIds, schrittZiele }) }
      },
    },
    {
      id: 'S04-02',
      gruppe: 'TW9-04',
      titel: 'Tagesverschiebung behält die Original-ID',
      erwartung: 'punktAendern verschiebt das Original nach day-6; der Eingabegraph bleibt unverändert.',
      funktionen: ['punktAendern'],
      datei: 'lib/trips/trip-plan-integrated/manual.ts',
      zeile: 45,
      lauf: () => {
        const reise = nachtfaehre()
        const original = json(reise)
        const stay = reise.days[1]!.items[0]!
        const nachher = punktAendern(reise, stay, { art: 'platzierung', dayId: 'day-6' })
        const verschoben = nachher.days.find((tag) => tag.id === 'day-6')?.items.find((punkt) => punkt.id === stay.id)
        const nochAmUrsprung = nachher.days[1]!.items.some((punkt) => punkt.id === stay.id)
        const ok = verschoben?.id === 'stay' && verschoben.dayId === 'day-6' && !nochAmUrsprung
          && json(reise) === original && stay.dayId === 'day-2'
        return { ok, beobachtung: json({ id: verschoben?.id, dayId: verschoben?.dayId, nochAmUrsprung, originalUnveraendert: json(reise) === original }) }
      },
    },
    {
      id: 'S04-03',
      gruppe: 'TW9-04',
      titel: 'Widersprüchliche Doppelidentität bleibt unvollständig',
      erwartung: 'Dieselbe ID mit anderem Inhalt macht den Audit incomplete.',
      funktionen: ['inventar', 'tripAuditV1'],
      datei: 'lib/trips/trip-plan-integrated/day.ts',
      zeile: 10,
      lauf: () => {
        const reise = nachtfaehre()
        reise.ohneTag = [n12Punkt({ id: reise.days[1]!.items[0]!.id, kind: 'note', title: 'Andere Identität' })]
        const bestand = inventar(reise)
        const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const ok = bestand.ambiguous.includes('stay') && bericht.evaluation === 'incomplete'
        return { ok, beobachtung: json({ ambiguous: bestand.ambiguous, evaluation: bericht.evaluation }) }
      },
    },
    {
      id: 'S05-01',
      gruppe: 'TW9-05',
      titel: 'Nachtfähre und Aufenthalt bleiben fachlich getrennt',
      erwartung: 'aufenthalte liefert die drei Etappen; die Fähre deckt die Reisenacht.',
      funktionen: ['aufenthalte', 'tripAuditV1'],
      datei: 'lib/trips/aufenthalt.ts',
      zeile: 30,
      lauf: () => {
        const reise = nachtfaehre()
        const besuche = aufenthalte(reise)
        const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const lodging = bericht.findings.filter((fund) => fund.domain === 'lodging' && fund.state === 'known_gap')
        const abdeckung = unterkunftAbdeckung(reise, reise.ohneTag)
        const lodgingSection = bericht.sections.find((section) => section.domain === 'lodging')
        const ok = besuche.map((besuch) => besuch.stage.name).join('>') === 'Ancona>Split>Zagreb'
          && !lodging.some((fund) => 'start' in fund.evidence && fund.evidence.start === '2026-12-09' && fund.evidence.end === '2026-12-10')
          && abdeckung.bekannt === false
          && lodgingSection?.coverage === 'partial'
        return { ok, beobachtung: json({ besuche: besuche.map((b) => b.stage.name), bekannt: abdeckung.bekannt, lodging: lodging.map((f) => f.title), coverage: lodgingSection?.coverage }) }
      },
    },
    {
      id: 'S05-02',
      gruppe: 'TW9-05',
      titel: 'Fehlende Verbindung Split → Zagreb bleibt offen',
      erwartung: 'Ohne gespeicherten Zug meldet der Audit die offene Verbindung.',
      funktionen: ['tripAuditV1'],
      datei: 'lib/trips/trip-audit-v1/audit.ts',
      zeile: 154,
      lauf: () => {
        const reise = nachtfaehre()
        reise.days[4]!.items = []
        const fund = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true }).findings
          .find((eintrag) => eintrag.title === 'Verbindung offen: Split → Zagreb')
        return { ok: !!fund && fund.refs.dayIds?.includes('day-5') === true, beobachtung: json(fund ?? null) }
      },
    },
    {
      id: 'S05-03',
      gruppe: 'TW9-05',
      titel: 'Produktvertrag kennt weiter nur vier Mobilitätsmodi',
      erwartung: 'MOBILITY_MODES bleibt rail/bus/ferry/transfer; eigene Autofahrt ist nicht aktiv.',
      funktionen: ['MOBILITY_MODES'],
      datei: 'types/trips.ts',
      zeile: 68,
      lauf: () => {
        const ok = json(MOBILITY_MODES) === json(['rail', 'bus', 'ferry', 'transfer'])
        return { ok, beobachtung: json(MOBILITY_MODES) }
      },
    },
    {
      id: 'S05-04',
      gruppe: 'TW9-05',
      titel: 'Überlappende Unterkünfte behalten beide Originale',
      erwartung: 'Beide IDs erscheinen im möglichen Konflikt.',
      funktionen: ['tripAuditV1'],
      datei: 'lib/trips/trip-audit-v1/workspace.test.ts',
      zeile: 73,
      lauf: () => {
        const reise = nachtfaehre()
        const erster = reise.days[1]!.items[0]!
        reise.days[1]!.items.push({ ...erster, id: 'zweites-haus', title: 'Zweites Haus' })
        const konflikt = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true }).findings
          .find((fund) => fund.title === 'Zwei Unterkünfte überschneiden sich')
        const ids = new Set(konflikt?.refs.itemIds ?? [])
        return { ok: ids.has(erster.id) && ids.has('zweites-haus'), beobachtung: json(konflikt?.refs.itemIds ?? []) }
      },
    },
    {
      id: 'S05-05',
      gruppe: 'TW9-05',
      titel: 'Same-Day-Etappe lässt die Nachtzuordnung unbekannt, ohne Lücken zu erfinden',
      erwartung: 'Ancona 9.–9. Dez. ergibt bekannt=false; keine erfundene Unterkunftslücke.',
      funktionen: ['unterkunftAbdeckung', 'tripAuditV1'],
      datei: 'lib/trips/naechte-abdeckung.ts',
      zeile: 98,
      lauf: () => {
        const reise = nachtfaehre()
        reise.days[1]!.items[0]!.endsOn = '2026-12-12'
        const abdeckung = unterkunftAbdeckung(reise, reise.ohneTag)
        const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const luecken = bericht.findings.filter((fund) => fund.domain === 'lodging' && fund.state === 'known_gap')
        const ok = abdeckung.bekannt === false && abdeckung.luecken.length === 0 && luecken.length === 0
        return { ok, beobachtung: json({ bekannt: abdeckung.bekannt, luecken: abdeckung.luecken, funde: luecken.map((f) => f.title), lodging: bericht.sections.find((s) => s.domain === 'lodging')?.detail }) }
      },
    },
    {
      id: 'S05-06',
      gruppe: 'TW9-05',
      titel: 'Mit vollständigen Etappenintervallen wird die verkürzte Split-Nacht sichtbar',
      erwartung: 'Ancona mit Nacht 8.–9. Dez. macht die fehlende Split-Nacht zur known_gap.',
      funktionen: ['unterkunftAbdeckung', 'tripAuditV1'],
      datei: 'lib/trips/naechte-abdeckung.ts',
      zeile: 189,
      lauf: () => {
        const reise = nachtfaehreMitAnconaNacht()
        const stay = reise.days.flatMap((tag) => tag.items).find((punkt) => punkt.id === 'stay')!
        stay.endsOn = '2026-12-12'
        const abdeckung = unterkunftAbdeckung(reise, reise.ohneTag)
        const fund = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true }).findings
          .find((eintrag) => eintrag.domain === 'lodging' && eintrag.state === 'known_gap' && eintrag.title.includes('Split'))
        const ok = abdeckung.bekannt === true && !!fund
        return { ok, beobachtung: json({ bekannt: abdeckung.bekannt, luecken: abdeckung.luecken, fund: fund?.title }) }
      },
    },
    {
      id: 'S06-01',
      gruppe: 'TW9-06',
      titel: 'Unbekannter Preis ist nicht Null',
      erwartung: 'Ohne Preis: ohnePreis; Nullpreis zählt als gespeicherter Betrag 0.',
      funktionen: ['preisLesen', 'kostenbild'],
      datei: 'lib/trips/planpunkt-preis.ts',
      zeile: 29,
      lauf: () => {
        const ohne = kostenbild(kostenreise([
          n12Punkt({ id: 's', kind: 'stay', title: 'Hotel' }),
        ]))
        const nullpreis = kostenbild(kostenreise([
          n12Punkt({ id: 's', kind: 'stay', title: 'Hotel', priceAmount: 0, priceCurrency: 'CHF' }),
        ]))
        const ok = ohne.ohnePreis.length === 1 && ohne.summen.length === 0
          && nullpreis.ohnePreis.length === 0 && nullpreis.summen[0]?.gesamt === 0
          && preisLesen({ priceAmount: null, priceCurrency: null }).art === 'ohne'
          && preisLesen({ priceAmount: 0, priceCurrency: 'CHF' }).art === 'preis'
        return { ok, beobachtung: json({ ohne: ohne.ohnePreis, nullpreis: nullpreis.summen }) }
      },
    },
    {
      id: 'S06-02',
      gruppe: 'TW9-06',
      titel: 'Währungen werden nicht umgerechnet',
      erwartung: 'CHF und EUR bleiben getrennte Summen; Budgetvergleich entfällt.',
      funktionen: ['kostenbild'],
      datei: 'lib/trips/kostenbild.ts',
      zeile: 90,
      lauf: () => {
        const bild = kostenbild(kostenreise([
          n12Punkt({ id: 'f', kind: 'flight', title: 'Flug', priceAmount: 100, priceCurrency: 'CHF' }),
          n12Punkt({ id: 'a', kind: 'activity', title: 'Tour', priceAmount: 40, priceCurrency: 'EUR' }),
        ], { budgetAmount: 4200 }))
        const ok = bild.summen.map((s) => s.waehrung).join(',') === 'CHF,EUR'
          && bild.budget?.vergleich === null
        return { ok, beobachtung: json({ summen: bild.summen, budget: bild.budget }) }
      },
    },
    {
      id: 'S06-03',
      gruppe: 'TW9-06',
      titel: 'Gleiche Original-ID zählt einmal; Widerspruch zählt nicht',
      erwartung: 'Identische Doppelung einmal; abweichende Doppelung mehrdeutig.',
      funktionen: ['kostenbild', 'inventar'],
      datei: 'lib/trips/kostenbild.ts',
      zeile: 90,
      lauf: () => {
        const hotel = n12Punkt({ id: 's', kind: 'stay', title: 'Hotel', priceAmount: 500, priceCurrency: 'CHF' })
        const gleich = kostenreise([hotel])
        gleich.days[1] = { ...gleich.days[1]!, items: [hotel] }
        const widerspruch = kostenreise([hotel])
        widerspruch.days[1] = { ...widerspruch.days[1]!, items: [{ ...hotel, priceAmount: 700 }] }
        const a = kostenbild(gleich)
        const b = kostenbild(widerspruch)
        const ok = a.summen[0]?.gesamt === 500 && b.mehrdeutig === 1 && b.summen.length === 0
        return { ok, beobachtung: json({ gleich: a.summen, widerspruch: { mehrdeutig: b.mehrdeutig, summen: b.summen } }) }
      },
    },
    {
      id: 'S06-04',
      gruppe: 'TW9-06',
      titel: 'Audit-Kostenbefund folgt dem Kostenbild',
      erwartung: 'Fehlender Transferpreis erscheint als missing_data mit Original-ID; Null nicht.',
      funktionen: ['kostenbild', 'tripAuditV1'],
      datei: 'lib/trips/trip-audit-v1/workspace-befunde.ts',
      zeile: 229,
      lauf: () => {
        const reise = nachtfaehre()
        const zug = reise.days[4]!.items[0]!
        zug.priceAmount = null
        zug.priceCurrency = null
        const fehlend = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true }).findings
          .find((fund) => fund.domain === 'costs')
        zug.priceAmount = 0
        zug.priceCurrency = 'EUR'
        const danach = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true }).findings
          .some((fund) => fund.domain === 'costs')
        const ok = fehlend?.state === 'missing_data' && fehlend.refs.itemIds?.includes(zug.id) === true && danach === false
        return { ok, beobachtung: json({ fehlend: fehlend?.refs.itemIds, danach }) }
      },
    },
    {
      id: 'S06-05',
      gruppe: 'TW9-06',
      titel: 'Nutzermarkierung bleibt user; Commercial-Live bleibt verboten',
      erwartung: 'buchungsstatusAnwenden setzt bookingSource user; Live-Behauptung ist false.',
      funktionen: ['buchungsstatusAnwenden', 'istCommercialLiveBehauptungErlaubt'],
      datei: 'lib/trips/buchung.ts',
      zeile: 73,
      lauf: () => {
        const punkt = n12Punkt({ id: 'stay', kind: 'stay', title: 'Hotel' })
        const gebucht = buchungsstatusAnwenden(punkt, true, '2026-12-01T00:00:00.000Z')
        const live = istCommercialLiveBehauptungErlaubt({} as never)
        const ok = gebucht.ok && gebucht.punkt.bookingSource === 'user' && live === false
        return { ok, beobachtung: json({ quelle: gebucht.ok ? gebucht.punkt.bookingSource : gebucht, live }) }
      },
    },
    {
      id: 'S06-B1',
      gruppe: 'TW8',
      titel: 'TW8 Commercial Surfaces',
      umfang: 'intelligence',
      erwartung: 'TW8 bleibt BLOCKED: kein Provider-Writer, keine Live-Commercial-Wahrheit.',
      funktionen: ['istCommercialLiveBehauptungErlaubt'],
      datei: 'lib/commercial-provenance/pruefen.ts',
      zeile: 260,
      lauf: () => ({
        ok: true,
        status: 'BLOCKED',
        beobachtung: 'TW8 bleibt BLOCKED. Kein realer Provider-Pfad, kein Workspace-Provenance-Lesen, istCommercialLiveBehauptungErlaubt() === false.',
      }),
    },
    {
      id: 'S07-01',
      gruppe: 'TW9-07',
      titel: 'Leerer Plan erhält keine Machbarkeitsgarantie',
      erwartung: 'evaluation ist nicht complete; kein positives Gesamturteil.',
      funktionen: ['tripAuditV1'],
      datei: 'lib/trips/trip-audit-v1/audit.ts',
      zeile: 154,
      lauf: () => {
        const reise = nachtfaehre()
        reise.stages = []
        reise.days = []
        reise.startDate = null
        reise.endDate = null
        const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const text = json(bericht)
        const ok = bericht.evaluation !== 'complete'
          && !/Alles bereit|Reise ist sicher|Reise machbar/.test(text)
          && bericht.notChecked.some((grenze) => /als Ganzes klappt/.test(grenze))
        return { ok, beobachtung: json({ evaluation: bericht.evaluation, notChecked: bericht.notChecked }) }
      },
    },
    {
      id: 'S07-02',
      gruppe: 'TW9-07',
      titel: 'Auswertbare zeitliche Überschneidung erscheint im Audit',
      erwartung: 'Gemeinsamer Flughafenkontext ergibt evaluatedPairs > 0 und denselben kanonischen Zeitbefund.',
      funktionen: ['tripZeitpruefung', 'tripAuditV1'],
      datei: 'lib/trips/trip-timeline-temporal-review-1.ts',
      zeile: 315,
      lauf: () => {
        const reise = zeitkonfliktAuswertbar()
        const zeit = tripZeitpruefung(reise)
        const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const konflikt = zeit.pairs.find((paar) => paar.state === 'possible_conflict' || paar.state === 'proven_conflict')
        const fund = bericht.findings.find((eintrag) => eintrag.domain === 'time' && (eintrag.state === 'possible_conflict' || eintrag.state === 'proven_conflict'))
        const ok = zeit.coverage.evaluatedPairs > 0 && !!konflikt && !!fund
          && fund.source === 'tripZeitpruefung'
          && json([...(fund.refs.itemIds ?? [])].sort()) === json([...konflikt.itemIds].sort())
        return { ok, beobachtung: json({ coverage: zeit.coverage, paar: konflikt ?? null, fund: fund ? { state: fund.state, itemIds: fund.refs.itemIds } : null }) }
      },
    },
    {
      id: 'S07-06',
      gruppe: 'TW9-07',
      titel: 'Fehlender Zeitkontext bleibt ausdrücklich nicht auswertbar',
      erwartung: 'Ohne Uhrkontext: missing_clock_context, evaluatedPairs 0, kein erfundener Konflikt.',
      funktionen: ['tripZeitpruefung', 'tripAuditV1'],
      datei: 'lib/trips/trip-timeline-temporal-review-1.ts',
      zeile: 288,
      lauf: () => {
        const reise = zeitkonfliktReise()
        const zeit = tripZeitpruefung(reise)
        const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const zeitfunde = bericht.findings.filter((fund) => fund.domain === 'time')
        const ok = zeit.coverage.evaluatedPairs === 0
          && zeit.coverage.reasons.includes('missing_clock_context')
          && zeit.pairs.length > 0
          && zeit.pairs.every((paar) => paar.state === 'not_evaluable')
          && zeitfunde.length > 0
          && zeitfunde.every((fund) => fund.state === 'not_evaluable' && fund.source === 'tripZeitpruefung')
        return { ok, beobachtung: json({ coverage: zeit.coverage, paare: zeit.pairs.map((p) => p.state), funde: zeitfunde.map((f) => f.state) }) }
      },
    },
    {
      id: 'S07-03',
      gruppe: 'TW9-07',
      titel: 'Sieben Auditbereiche und keine erfundene Einreise',
      erwartung: 'Mit Kontext erscheinen lodging/time/flights/mobility/stays/costs/entry.',
      funktionen: ['tripAuditV1'],
      datei: 'lib/trips/trip-audit-v1/audit.ts',
      zeile: 160,
      lauf: () => {
        const bericht = tripAuditV1(nachtfaehre(), [], {
          reisendeBearbeitbar: true,
          einreise: [{ countryCode: 'HR', land: 'Kroatien', ampel: 'neutral', ampelText: 'Derzeit nicht verfügbar' }],
        })
        const domains = bericht.sections.map((s) => s.domain)
        const entry = bericht.sections.find((s) => s.domain === 'entry')
        const ok = ['lodging', 'time', 'flights', 'mobility', 'stays', 'costs', 'entry'].every((d) => domains.includes(d as typeof domains[number]))
          && entry?.coverage === 'unavailable'
        return { ok, beobachtung: json({ domains, entry }) }
      },
    },
    {
      id: 'S07-04',
      gruppe: 'TW9-07',
      titel: 'Unvollständiger Betrag bleibt sichtbar offen',
      erwartung: 'Preis ohne Währung erzeugt einen ungültigen Kostenbefund.',
      funktionen: ['tripAuditV1', 'preisLesen'],
      datei: 'lib/trips/planpunkt-preis.ts',
      zeile: 30,
      lauf: () => {
        const reise = nachtfaehre()
        reise.days[1]!.items[0]!.priceCurrency = null
        const fund = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true }).findings
          .find((eintrag) => eintrag.evidence && 'status' in eintrag.evidence && eintrag.evidence.status === 'ungueltig')
        return { ok: !!fund, beobachtung: json(fund ?? null) }
      },
    },
    {
      id: 'S08-01',
      gruppe: 'TW9-08',
      titel: 'Fehlende Nacht wird zum nächsten Unterkunftsschritt',
      erwartung: 'reiseschritteAbleiten folgt dem kanonischen lodging-Befund.',
      funktionen: ['tripAuditV1', 'reiseschritteAbleiten'],
      datei: 'lib/trips/reiseschritte.ts',
      zeile: 247,
      lauf: () => {
        const reise = splitAufenthalt()
        reise.days[0]!.items[0]!.endsOn = '2026-12-12'
        const { bericht, schritte } = schritteVon(reise)
        const fund = bericht.findings.find((eintrag) => eintrag.domain === 'lodging' && eintrag.state === 'known_gap')
        const schritt = schritte.schritte.find((eintrag) => eintrag.id === 'schritt:unterkunft')
        const ok = !!fund && !!schritt && schritt.zeilen.some((zeile) => /Nacht/.test(zeile))
        return { ok, beobachtung: json({ fund: fund?.title, schritt: schritt?.zeilen }) }
      },
    },
    {
      id: 'S08-02',
      gruppe: 'TW9-08',
      titel: 'Offene Verbindung wird zum Weiterreise-Schritt',
      erwartung: 'Derselbe Auditbefund speist «Als Nächstes».',
      funktionen: ['reiseschritteAbleiten'],
      datei: 'lib/trips/reiseschritte.ts',
      zeile: 247,
      lauf: () => {
        const reise = nachtfaehre()
        reise.days[4]!.items = []
        const { schritte } = schritteVon(reise)
        const schritt = schritte.schritte.find((eintrag) => eintrag.id === 'schritt:weiterreise')
        return { ok: !!schritt && schritt.zeilen.some((zeile) => /Split/.test(zeile) && /Zagreb/.test(zeile)), beobachtung: json(schritt ?? null) }
      },
    },
    {
      id: 'S08-03',
      gruppe: 'TW9-08',
      titel: 'Kostenbefunde werden unter «Als Nächstes» nicht wiederholt',
      erwartung: 'Ein fehlender Preis bleibt im Audit, nicht als eigener Planungsschritt.',
      funktionen: ['reiseschritteAbleiten', 'tripAuditV1'],
      datei: 'lib/trips/trip-audit-v1/workspace.test.ts',
      zeile: 181,
      lauf: () => {
        const reise = nachtfaehre()
        const zug = reise.days[4]!.items[0]!
        zug.priceAmount = null
        zug.priceCurrency = null
        const { bericht, schritte } = schritteVon(reise)
        const kosten = bericht.findings.find((fund) => fund.domain === 'costs')
        const wiederholt = kosten ? schritte.schritte.some((schritt) => schritt.id === kosten.id) : true
        return { ok: !!kosten && !wiederholt, beobachtung: json({ kosten: kosten?.id, wiederholt }) }
      },
    },
    {
      id: 'S08-04',
      gruppe: 'TW9-08',
      titel: 'Ort-/Tag-Widerspruch steht als dringender erster Schritt',
      erwartung: 'Kanonischer Auditbefund wird priorisiert; Ableitung mutiert die Reise nicht.',
      funktionen: ['punktAendern', 'reiseschritteAbleiten'],
      datei: 'lib/trips/reiseschritte.ts',
      zeile: 247,
      lauf: () => {
        const reise = nachtfaehre()
        const stay = reise.days[1]!.items[0]!
        const moved = punktAendern(reise, stay, { art: 'platzierung', dayId: 'day-6' })
        const vorher = json(moved)
        const { bericht, schritte } = schritteVon(moved)
        const fund = bericht.findings.find((eintrag) => eintrag.title === 'Ort und Reisetag passen nicht zusammen')
        const ok = !!fund && schritte.schritte[0]?.id === fund.id && schritte.schritte[0]?.dringend === true && json(moved) === vorher
        return { ok, beobachtung: json({ erster: schritte.schritte[0]?.id, fund: fund?.id, unveraendert: json(moved) === vorher }) }
      },
    },
    {
      id: 'S08-05',
      gruppe: 'TW9-08',
      titel: 'Nächste Schritte sind wiederholbar',
      erwartung: 'Zweimal dieselbe Ableitung auf demselben Graphen.',
      funktionen: ['reiseschritteAbleiten'],
      datei: 'lib/trips/reiseschritte.ts',
      zeile: 247,
      lauf: () => {
        const reise = nachtfaehre()
        const a = schritteVon(reise).schritte
        const b = schritteVon(klon(reise)).schritte
        return { ok: json(a) === json(b), beobachtung: `schritte=${a.schritte.length}` }
      },
    },
    {
      id: 'S08-06',
      gruppe: 'TW9-08',
      titel: 'Unbekannte Nachtzuordnung erzeugt keinen erfundenen Unterkunftsschritt',
      erwartung: 'Same-Day-Ancona: Audit ohne lodging known_gap, «Als Nächstes» ohne schritt:unterkunft.',
      funktionen: ['tripAuditV1', 'reiseschritteAbleiten'],
      datei: 'lib/trips/reiseschritte.ts',
      zeile: 351,
      lauf: () => {
        const reise = nachtfaehre()
        reise.days[1]!.items[0]!.endsOn = '2026-12-12'
        const { bericht, schritte } = schritteVon(reise)
        const fund = bericht.findings.some((eintrag) => eintrag.domain === 'lodging' && eintrag.state === 'known_gap')
        const schritt = schritte.schritte.some((eintrag) => eintrag.id === 'schritt:unterkunft')
        return { ok: !fund && !schritt, beobachtung: json({ fund, schritt, ids: schritte.schritte.map((s) => s.id) }) }
      },
    },
    {
      id: 'S09-01',
      gruppe: 'TW9-09',
      titel: 'Vorschau verändert die Originalreise nicht',
      erwartung: 'manuellVorschau lässt den Eingabegraphen bytegleich.',
      funktionen: ['manuellVorschau'],
      datei: 'lib/reiseaenderung/direct/speichern.ts',
      zeile: 31,
      lauf: async () => {
        const vorher = direkteReise()
        const original = json(vorher)
        const vorschau = await manuellVorschau(vorher, { title: 'WORK TEST Vorschau' }, UNDO_SEED, 'guest')
        const ok = vorschau.ok && json(vorher) === original && vorschau.vorschau.nachher.title === 'WORK TEST Vorschau'
          && vorschau.vorschau.nachher.revision === vorher.revision
        return { ok, beobachtung: json({ ok: vorschau.ok, originalGleich: json(vorher) === original, revision: vorschau.ok ? vorschau.vorschau.nachher.revision : null }) }
      },
    },
    {
      id: 'S09-02',
      gruppe: 'TW9-09',
      titel: 'Dauer unter einem Tag wird abgelehnt',
      erwartung: 'duration 0 ist ungültig.',
      funktionen: ['manuellVorschau'],
      datei: 'lib/reiseaenderung/direct/entwurf.ts',
      zeile: 39,
      lauf: async () => {
        const vorschau = await manuellVorschau(direkteReise(), { duration: 0 }, UNDO_SEED, 'guest')
        return { ok: vorschau.ok === false, beobachtung: json(vorschau) }
      },
    },
    {
      id: 'S09-03',
      gruppe: 'TW9-09',
      titel: 'Titeländerung erhält geschützte Buchungsfelder und Original-IDs',
      erwartung: 'Preis, Buchungsquelle und Item-IDs bleiben.',
      funktionen: ['manuellVorschau'],
      datei: 'lib/reiseaenderung/direct/speichern.ts',
      zeile: 31,
      lauf: async () => {
        const vorher = direkteReise()
        const geschuetzt = vorher.days[3]!.items[0]!
        const vorschau = await manuellVorschau(vorher, { title: 'WORK TEST Schutz' }, UNDO_SEED, 'guest')
        if (!vorschau.ok) return { ok: false, beobachtung: vorschau.meldung }
        const nachher = vorschau.vorschau.nachher.days[3]!.items[0]!
        const ok = nachher.id === geschuetzt.id && nachher.priceAmount === 0 && nachher.bookingSource === 'user'
          && json(alleIds(vorschau.vorschau.nachher)) === json(alleIds(vorher))
        return { ok, beobachtung: json({ id: nachher.id, preis: nachher.priceAmount, quelle: nachher.bookingSource }) }
      },
    },
    {
      id: 'S10-01',
      gruppe: 'TW9-10',
      titel: 'What-if lässt die Originalreise unverändert',
      erwartung: 'varianteAusprobieren mutiert die Basis nicht; Variantenrevision bleibt.',
      funktionen: ['varianteAusprobieren'],
      datei: 'lib/reiseaenderung/simulation/variante.ts',
      zeile: 37,
      lauf: async () => {
        const basis = nachtfaehre()
        const original = json(basis)
        const result = await varianteAusprobieren(basis, { budgetAmount: 800 }, AUDIT_SEED, 'guest')
        const ok = result.ok && json(basis) === original && result.vorschau.nachher.revision === basis.revision
          && result.vorschau.nachher.budgetAmount === 800
        return { ok, beobachtung: json({ ok: result.ok, originalGleich: json(basis) === original, budget: result.ok ? result.vorschau.nachher.budgetAmount : null }) }
      },
    },
    {
      id: 'S10-02',
      gruppe: 'TW9-10',
      titel: 'What-if ist mit demselben Seed wiederholbar',
      erwartung: 'Zwei Läufe liefern denselben Bericht.',
      funktionen: ['varianteAusprobieren'],
      datei: 'lib/reiseaenderung/simulation/variante.ts',
      zeile: 37,
      lauf: async () => {
        const a = await varianteAusprobieren(nachtfaehre(), { duration: 8 }, AUDIT_SEED, 'guest')
        const b = await varianteAusprobieren(nachtfaehre(), { duration: 8 }, AUDIT_SEED, 'guest')
        const ok = a.ok && b.ok && json(a.bericht) === json(b.bericht)
        return { ok, beobachtung: json({ a: a.ok, b: b.ok, gleich: a.ok && b.ok ? json(a.bericht) === json(b.bericht) : false }) }
      },
    },
    {
      id: 'S10-03',
      gruppe: 'TW9-10',
      titel: 'Ungültige What-if-Kombination wird abgewiesen',
      erwartung: 'dauer und Verteilung zugleich sind unzulässig; Original bleibt.',
      funktionen: ['varianteAusprobieren'],
      datei: 'lib/reiseaenderung/simulation/variante.ts',
      zeile: 37,
      lauf: async () => {
        const basis = nachtfaehre()
        const original = json(basis)
        const result = await varianteAusprobieren(basis, { duration: 8, verteilung: [{ id: 'stage-a', days: 2 }] }, AUDIT_SEED, 'guest')
        return { ok: result.ok === false && json(basis) === original, beobachtung: json(result) }
      },
    },
    {
      id: 'S10-04',
      gruppe: 'TW9-10',
      titel: 'What-if erfindet keine Preise',
      erwartung: 'Budgetänderung lässt gespeicherte Item-Preise unverändert.',
      funktionen: ['varianteAusprobieren', 'kostenbild'],
      datei: 'lib/reiseaenderung/simulation/variante.ts',
      zeile: 37,
      lauf: async () => {
        const basis = nachtfaehre()
        const vorher = kostenbild(basis)
        const result = await varianteAusprobieren(basis, { budgetAmount: 800 }, AUDIT_SEED, 'guest')
        if (!result.ok) return { ok: false, beobachtung: result.meldung }
        const nachher = kostenbild(result.vorschau.nachher)
        const ok = json(vorher.posten) === json(nachher.posten) && json(vorher.summen) === json(nachher.summen)
        return { ok, beobachtung: json({ vorher: vorher.summen, nachher: nachher.summen }) }
      },
    },
    {
      id: 'S11-01',
      gruppe: 'TW9-11',
      titel: 'Rücknahme stellt die Originalbedeutung wieder her',
      erwartung: 'rueckgaengigSpeichern schreibt den vorherigen Titel zurück; Buchung bleibt.',
      funktionen: ['manuellVorschau', 'rueckgabePlanen', 'rueckgaengigSpeichern'],
      datei: 'lib/reiseaenderung/direct/rueckgaengig.ts',
      zeile: 139,
      lauf: async () => {
        const vorher = direkteReise()
        const vorschau = await manuellVorschau(vorher, { title: 'WORK TEST Undo' }, UNDO_SEED, 'guest')
        if (!vorschau.ok) return { ok: false, beobachtung: vorschau.meldung }
        const nachher = {
          ...vorschau.vorschau.nachher,
          revision: vorher.revision + 1,
          lastMutationId: 'wia-i1-mutation',
          updatedAt: '2026-12-26T10:01:00.000Z',
        }
        let current: Trip = klon(nachher)
        const jetzt = Date.parse(nachher.updatedAt) + 5_000
        const ports = {
          quelle: 'guest' as const,
          jetzt: () => jetzt,
          lesen: async () => current,
          schreiben: async (graph: Trip, mutation: string, revision: number) => {
            current = { ...graph, revision: revision + 1, lastMutationId: mutation, updatedAt: '2026-12-26T10:01:03.000Z' }
            return { konflikt: false }
          },
        }
        const plan = rueckgabePlanen(vorher, nachher, 'guest', UNDO_SEED)
        const erste = await rueckgaengigSpeichern({ vorher, nachher, seed: UNDO_SEED }, ports)
        const zweite = await rueckgaengigSpeichern({ vorher, nachher, seed: UNDO_SEED }, ports)
        const ok = plan.ok && erste.ok && zweite.ok
          && bedeutung(erste.reise) === bedeutung(vorher)
          && erste.reise.days[3]!.items[0]!.bookingSource === 'user'
          && zweite.reise.revision === erste.reise.revision
        return { ok, beobachtung: json({ plan: plan.ok, erste: erste.ok, zweite: zweite.ok, titel: erste.ok ? erste.reise.title : null }) }
      },
    },
    {
      id: 'S11-02',
      gruppe: 'TW9-11',
      titel: 'Veraltete Revision verhindert die Rücknahme',
      erwartung: 'Wenn der aktuelle Stand nicht mehr nachher ist, gibt es einen Konflikt und keinen Schreibvorgang.',
      funktionen: ['rueckgaengigSpeichern'],
      datei: 'lib/reiseaenderung/direct/rueckgaengig.ts',
      zeile: 168,
      lauf: async () => {
        const vorher = direkteReise()
        const vorschau = await manuellVorschau(vorher, { title: 'WORK TEST Stale' }, UNDO_SEED, 'guest')
        if (!vorschau.ok) return { ok: false, beobachtung: vorschau.meldung }
        const nachher = {
          ...vorschau.vorschau.nachher,
          revision: vorher.revision + 1,
          lastMutationId: 'wia-i1-stale',
          updatedAt: '2026-12-26T10:01:00.000Z',
        }
        const fremd = { ...nachher, revision: nachher.revision + 1, lastMutationId: 'andere-mutation', title: 'Fremd' }
        let writes = 0
        const result = await rueckgaengigSpeichern({ vorher, nachher, seed: UNDO_SEED }, {
          quelle: 'guest',
          jetzt: () => Date.parse(nachher.updatedAt) + 5_000,
          lesen: async () => fremd,
          schreiben: async () => {
            writes += 1
            return { konflikt: false }
          },
        })
        return { ok: result.ok === false && result.art === 'konflikt' && writes === 0 && fremd.title === 'Fremd', beobachtung: json({ result, writes, titel: fremd.title }) }
      },
    },
    {
      id: 'S11-03',
      gruppe: 'TW9-11',
      titel: 'Abgelaufene Rücknahmefrist schreibt nicht',
      erwartung: 'Nach RUECKNAHME_FRIST_MS bleibt der gespeicherte Stand.',
      funktionen: ['rueckgaengigSpeichern'],
      datei: 'lib/reiseaenderung/direct/rueckgaengig.ts',
      zeile: 13,
      lauf: async () => {
        const vorher = direkteReise()
        const vorschau = await manuellVorschau(vorher, { title: 'WORK TEST Frist' }, UNDO_SEED, 'guest')
        if (!vorschau.ok) return { ok: false, beobachtung: vorschau.meldung }
        const nachher = {
          ...vorschau.vorschau.nachher,
          revision: vorher.revision + 1,
          lastMutationId: 'wia-i1-frist',
          updatedAt: '2026-12-26T10:01:00.000Z',
        }
        let writes = 0
        const result = await rueckgaengigSpeichern({ vorher, nachher, seed: UNDO_SEED }, {
          quelle: 'guest',
          jetzt: () => Date.parse(nachher.updatedAt) + RUECKNAHME_FRIST_MS + 1,
          lesen: async () => nachher,
          schreiben: async () => {
            writes += 1
            return { konflikt: false }
          },
        })
        return { ok: result.ok === false && writes === 0, beobachtung: json({ result, writes }) }
      },
    },
    {
      id: 'S11-B1',
      gruppe: 'TW9-11',
      titel: 'Physisches Gerät Rücknahme',
      umfang: 'ausserhalb',
      erwartung: 'Nicht Teil dieser Offline-Intelligence-Prüfung.',
      funktionen: [],
      lauf: () => ({ ok: true, status: 'BLOCKED', beobachtung: 'Geräte-Nachweis der Rücknahme ist offline nicht ausführbar.' }),
    },
    {
      id: 'S12-01',
      gruppe: 'TW9-12',
      titel: 'Gastspeicher bleibt die einzige Offline-Authority',
      erwartung: 'Laden nach fremder ID liefert null; aktive Reise bleibt die angelegte.',
      funktionen: ['gastreiseAnlegen', 'gastreiseLadenNach'],
      datei: 'lib/trips/gastspeicher.ts',
      zeile: 751,
      lauf: () => {
        speicher.leeren()
        const reise = gastreiseAnlegen(gastEingabe())
        const fremd = gastreiseLadenNach('trip-fremd')
        const eigen = gastreiseLadenNach(reise.id)
        return { ok: fremd === null && eigen?.id === reise.id, beobachtung: json({ fremd, eigen: eigen?.id }) }
      },
    },
    {
      id: 'S12-02',
      gruppe: 'TW9-12',
      titel: 'Gast und Konto nutzen denselben What-if-Bericht',
      erwartung: 'varianteAusprobieren liefert für guest und account denselben Bericht.',
      funktionen: ['varianteAusprobieren'],
      datei: 'lib/reiseaenderung/simulation/variante.ts',
      zeile: 37,
      lauf: async () => {
        const gast = await varianteAusprobieren(nachtfaehre(), { budgetAmount: 800 }, AUDIT_SEED, 'guest')
        const konto = await varianteAusprobieren(nachtfaehre(), { budgetAmount: 800 }, AUDIT_SEED, 'account')
        const ok = gast.ok && konto.ok && json(gast.bericht) === json(konto.bericht)
        return { ok, beobachtung: json({ gast: gast.ok, konto: konto.ok }) }
      },
    },
    {
      id: 'S12-B1',
      gruppe: 'TW9-12',
      titel: 'Angemeldeter Konto-Schreibweg bis DB-Readback',
      umfang: 'ausserhalb',
      erwartung: 'Ohne Datenbank und Anmeldung nicht prüfbar.',
      funktionen: [],
      lauf: () => ({ ok: true, status: 'BLOCKED', beobachtung: 'Konto-DB-Readback und RLS-Liveprüfung sind in diesem Offline-Auftrag BLOCKED.' }),
    },
    {
      id: 'S07-05',
      gruppe: 'TW9-07',
      titel: 'Rundflug bleibt ein Original mit Route-Hinweisen aus dem Audit',
      erwartung: 'Flugteile erzeugen keine zweite Routenwahrheit.',
      funktionen: ['tripAuditV1', 'routeHinweiseAusBericht', 'aufenthalte'],
      datei: 'lib/trips/trip-audit-v1/route-hinweise.ts',
      zeile: 9,
      lauf: () => {
        const reise = rundflug()
        const bericht = tripAuditV1(reise, reise.ohneTag, { reisendeBearbeitbar: true })
        const route = routeHinweiseAusBericht(bericht)
        const flug = reise.days[0]!.items[0]!
        const ok = flug.id === 'roundtrip' && route.findings.every((fund) => bericht.findings.includes(fund) || bericht.findings.some((original) => original.id === fund.id))
        return { ok, beobachtung: json({ flug: flug.id, routeFindings: route.findings.length }) }
      },
    },
  ]

  for (const fall of faelle) {
    try {
      const result = await fall.lauf()
      const status: Pruefstatus = result.status ?? (result.ok ? 'PASS' : 'FAIL')
      const eintrag: SzenarioErgebnis = {
        id: fall.id,
        gruppe: fall.gruppe,
        titel: fall.titel,
        umfang: fall.umfang ?? 'intelligence',
        status,
        erwartung: fall.erwartung,
        beobachtung: result.beobachtung,
        funktionen: fall.funktionen,
        datei: fall.datei,
        zeile: fall.zeile,
        reproduktion: `node --import ./scripts/server-only-test-register.mjs --import tsx scripts/workspace-intelligence-audit-1/run.ts  # ${fall.id}`,
      }
      szenarien.push(eintrag)
      if (status === 'FAIL') {
        befunde.push({
          id: `BEF-${fall.id}`,
          gruppe: fall.gruppe,
          szenario: fall.id,
          schwere: 'hoch',
          titel: fall.titel,
          erwartung: fall.erwartung,
          beobachtung: result.beobachtung,
          datei: fall.datei ?? 'scripts/workspace-intelligence-audit-1/pruefen.ts',
          zeile: fall.zeile ?? 1,
          reproduktion: eintrag.reproduktion ?? fall.id,
        })
      }
    } catch (fehler) {
      const beobachtung = fehler instanceof Error ? fehler.message : String(fehler)
      szenarien.push({
        id: fall.id,
        gruppe: fall.gruppe,
        titel: fall.titel,
        umfang: fall.umfang ?? 'intelligence',
        status: 'FAIL',
        erwartung: fall.erwartung,
        beobachtung,
        funktionen: fall.funktionen,
        datei: fall.datei,
        zeile: fall.zeile,
        reproduktion: `node --import ./scripts/server-only-test-register.mjs --import tsx scripts/workspace-intelligence-audit-1/run.ts  # ${fall.id}`,
      })
      befunde.push({
        id: `BEF-${fall.id}`,
        gruppe: fall.gruppe,
        szenario: fall.id,
        schwere: 'hoch',
        titel: fall.titel,
        erwartung: fall.erwartung,
        beobachtung,
        datei: fall.datei ?? 'scripts/workspace-intelligence-audit-1/pruefen.ts',
        zeile: fall.zeile ?? 1,
        reproduktion: fall.id,
      })
    }
  }

  return { szenarien, befunde }
}

export function paketePruefen(): { id: string; status: 'PREPARED_DISABLED' | 'FAIL'; nachweis: string }[] {
  const produkt = [
    'components/trips/TripWorkspace.tsx',
    'components/trips/TripWorkspacePlan.tsx',
    'components/trips/GastArbeitsbereich.tsx',
    'components/trips/PlanpunktEditor.tsx',
    'components/trips/FlugBestand.tsx',
  ]
  const quellen = Object.fromEntries(produkt.map((pfad) => [pfad, readFileSync(join(ROOT, pfad), 'utf8')]))
  const plan = quellen['components/trips/TripWorkspacePlan.tsx'] ?? ''
  const workspace = quellen['components/trips/TripWorkspace.tsx'] ?? ''
  const editorAufruf = plan.includes('<PlanpunktEditor') && !/preisvertrag=|autofahrtvertrag=|zeitzonenvertrag=|preiszeitpunktvertrag=|weitereNutzerpreiseVertrag=/.test(plan)
  const flugAufruf = workspace.includes('<FlugBestand') && !/zeitzonenvertrag=|flugnummernvertrag=|weitereNutzerpreiseVertrag=|preiszeitpunktvertrag=/.test(workspace)
  const symbole = [
    ['#1348', 'vorbereiteterPreisvertrag', 'lib/trips/unterkunft-nutzerpreis.ts'],
    ['#1360', 'vorbereiteterAutofahrtvertrag', 'lib/trips/eigene-autofahrt.ts'],
    ['#1361', 'vorbereiteterEndpunktzeitzonenvertrag', 'lib/trips/endpunkt-zeitzonen.ts'],
    ['#1362', 'vorbereiteterFlugnummernvertrag', 'lib/trips/flugnummer-segment.ts'],
    ['#1364', 'vorbereiteterPreiszeitpunktvertrag', 'lib/trips/preiszeitpunkt-herkunft.ts'],
    ['#1365', 'vorbereiteterWeitereNutzerpreiseVertrag', 'lib/trips/weitere-nutzerpreise.ts'],
    ['#1370', 'vorbereiteterAbschnittsunterlagenVertrag', 'lib/trips/abschnittsunterlagen.ts'],
  ] as const
  return symbole.map(([id, symbol, datei]) => {
    const quelle = readFileSync(join(ROOT, datei), 'utf8')
    const produktUebergabe = produkt.some((pfad) => {
      if (pfad.endsWith('PlanpunktEditor.tsx') || pfad.endsWith('FlugBestand.tsx')) return false
      return (quellen[pfad] ?? '').includes(symbol)
    })
    const ok = quelle.includes(`export const ${symbol}`) && editorAufruf && flugAufruf && !produktUebergabe
    return {
      id,
      status: ok ? 'PREPARED_DISABLED' : 'FAIL',
      nachweis: `${datei} exportiert ${symbol}; Produkt-Shells übergeben den Vertrag nicht (PlanpunktEditor=${editorAufruf}, FlugBestand=${flugAufruf}).`,
    }
  })
}

export const GRUPPEN: { id: Tw9GruppeId; name: string }[] = [
  { id: 'TW9-01', name: 'Gast-Einstieg' },
  { id: 'TW9-02', name: 'Öffnen/Reload' },
  { id: 'TW9-03', name: 'Übersicht/Navigation' },
  { id: 'TW9-04', name: 'Etappen/Tage/Originale' },
  { id: 'TW9-05', name: 'Aufenthalte/Abschnitte' },
  { id: 'TW9-06', name: 'Kosten/Buchung' },
  { id: 'TW9-07', name: 'Trip Audit V2' },
  { id: 'TW9-08', name: 'Nächste Aktionen' },
  { id: 'TW9-09', name: 'Direkte Bearbeitung' },
  { id: 'TW9-10', name: 'What-if' },
  { id: 'TW9-11', name: 'Übernahme/Retry/Rücknahme' },
  { id: 'TW9-12', name: 'Gast/Konto' },
]
