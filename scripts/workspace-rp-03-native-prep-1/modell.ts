import { tagKurz } from '@/lib/trips/datum-anzeige'
import { planStrecken, streckeVorgabe } from '@/lib/trips/reiseplan'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import { wegKandidatenLesen, type WegKandidat } from '@/lib/trips/rp-weg-1/modell'
import type { Trip, TripDay, TripItem } from '@/types/trips'

export const RP03_ZUSTAND = 'PREPARED_DISABLED' as const

export type Auftrag = {
  reiseId: string
  revision: number
  abschnittId: string
  datum: string
  vorgabe: EintragVorgabe & { kind: 'transfer' }
}

export type Abschnitt = {
  id: string
  kontext: string
  von: string
  nach: string
  stand: 'eingetragen' | 'offen' | 'pruefen' | 'gleich'
  hinweis: string
  original?: TripItem
  auftrag?: Auftrag
}

export type Gruppe = { titel: string; hinweis?: string; zeilen: Abschnitt[] }

const ortText = {
  moeglich: '',
  gleicher_ort: 'Start und Ziel haben denselben Ort. Ob du einen Weg brauchst, bleibt offen.',
  unklar: 'Die Ortsnamen allein reichen für eine eindeutige Zuordnung nicht aus.',
  mehrdeutig: 'Mehrere Orte kommen infrage. Prüfe Start und Ziel im Reiseplan.',
  ort_fehlt: 'Ortsangaben fehlen. Trage Start und Ziel selbst ein.',
} satisfies Record<WegKandidat['ortsstand'], string>

function eindeutig<T>(liste: T[]) {
  return liste.length === 1 ? liste[0] : undefined
}

function tagesbindung(reise: Trip, tag?: TripDay) {
  if (!tag?.id || !tag.dayDate || !tagKurz(tag.dayDate)) return null
  if (eindeutig(reise.days.filter(t => t.dayDate === tag.dayDate)) !== tag) return null
  return { tagId: tag.id, datum: tag.dayDate }
}

function verbindung(reise: Trip, kandidat: WegKandidat, kontext: string, tag?: TripDay): Abschnitt {
  const { id, ortsstand, von, nach } = kandidat
  const basis = { id, kontext, von: von.name || 'Start offen', nach: nach.name || 'Ziel offen' }
  const hinweis = ortText[ortsstand]
  if (ortsstand === 'gleicher_ort') return { ...basis, stand: 'gleich', hinweis }
  if (ortsstand === 'mehrdeutig') return { ...basis, stand: 'pruefen', hinweis }
  const ziel = tagesbindung(reise, tag)
  if (!ziel) return { ...basis, stand: 'pruefen', hinweis: 'Prüfe das Datum. Der Reisetag ist nicht eindeutig.' }

  // Der Editor erhält nur sichere Namen als Vorschlag. Eine Ortsbindung erzeugt er selbst nie.
  const namen = ortsstand === 'moeglich' && von.name && nach.name
    ? { von: { name: von.name, placeId: null }, nach: { name: nach.name, placeId: null } }
    : {}
  return {
    ...basis, stand: 'offen',
    hinweis: hinweis || 'Verkehrsmittel und Zeiten sind noch offen.',
    auftrag: {
      reiseId: reise.id, revision: reise.revision, abschnittId: id, datum: ziel.datum,
      vorgabe: { kind: 'transfer', tagId: ziel.tagId, ...namen },
    },
  }
}

function istVerkehr(item: TripItem) {
  return item.kind === 'transfer' || item.kind === 'flight' || item.kind === 'rental_car'
}

/** P1 bestimmt Reihenfolge, Ortsurteil und Beleg. Keine zweite Kantenbildung. */
export function abschnitteLesen(reise: Trip): Gruppe[] {
  const modell = wegKandidatenLesen(reise)
  if (!modell.chronologieGueltig) return [{
    titel: 'Reisetage prüfen', hinweis: 'Die Reihenfolge der Tage ist nicht eindeutig. Prüfe deinen Reiseplan.', zeilen: [],
  }]
  const strecken = planStrecken(reise)
  const haeufigkeit = new Map<string, number>()
  for (const id of modell.originalEintragIds) haeufigkeit.set(id, (haeufigkeit.get(id) ?? 0) + 1)
  const aufenthalte = modell.aufenthalte.map((weg): Abschnitt => {
    const strecke = eindeutig(strecken.filter(s => s.kante.id === weg.kanteId))
    const kontext = strecke?.art === 'outbound' ? 'Hinreise' : strecke?.art === 'return' ? 'Rückreise' : 'Weiterreise'
    const basis = { id: weg.id, kontext, von: weg.von.name || 'Start offen', nach: weg.nach.name || 'Ziel offen' }
    if (!strecke || !weg.kantenreferenzGueltig) return {
      ...basis, stand: 'pruefen', hinweis: weg.ortsstand === 'mehrdeutig' ? ortText.mehrdeutig : 'Die Aufenthalte lassen sich nicht eindeutig zuordnen.',
    }
    const original = strecke.eintrag
    if (weg.zuordnungBelegt && original && original.id && haeufigkeit.get(original.id) === 1) return {
      ...basis, stand: 'eingetragen', original, hinweis: ortText[weg.ortsstand],
    }
    if (weg.zuordnungStand !== 'offen' || original) return {
      ...basis, stand: 'pruefen',
      hinweis: original && !weg.belegt
        ? 'Nur das Datum passt. Prüfe, ob der Eintrag zu dieser Verbindung gehört.'
        : 'Die vorhandenen Einträge lassen sich nicht eindeutig zuordnen.',
    }
    const vorgabe = streckeVorgabe(reise, strecke)
    return verbindung(reise, weg, kontext, reise.days.find(t => t.id === vorgabe?.tagId))
  })

  const gruppen: Gruppe[] = []
  if (aufenthalte.length) gruppen.push({ titel: 'Reiseroute', zeilen: aufenthalte })
  for (const tag of modell.tage) {
    const original = reise.days.find(t => t.id === tag.tagId)!
    const gruppe: Gruppe = { titel: `Tag ${tag.dayIndex} · ${tagKurz(original.dayDate) ?? 'Datum offen'}`, zeilen: [] }
    gruppen.push(gruppe)
    if (tag.wegverlaufOffen) {
      gruppe.hinweis = 'Der Tagesplan ist länger als die Vorschau. Die Reihenfolge der Wege bleibt offen.'
      continue
    }
    if (tag.vorschauEintragIds.some(id => !id || haeufigkeit.get(id) !== 1)) {
      gruppe.hinweis = 'Einträge sind nicht eindeutig. Prüfe den Tag im Reiseplan.'
      continue
    }
    const punkte = tag.vorschauEintragIds.map(id => original.items.find(item => item.id === id)!)
    for (const [i, punkt] of punkte.entries()) {
      if (istVerkehr(punkt) && !aufenthalte.some(a => a.original === punkt)) gruppe.zeilen.push({
        id: `eintrag:${punkt.id}`, kontext: punkt.title, stand: 'eingetragen', original: punkt,
        von: punkt.originName || 'Start offen', nach: punkt.destinationName || 'Ziel offen', hinweis: '',
      })
      const weg = tag.kandidaten[i]
      const naechster = punkte[i + 1]
      if (!weg || !naechster || punkt.kind === 'note' || naechster.kind === 'note') continue
      // Eine Fahrt zwischen Aktivitäten ist bereits ein Eintrag. Die Aktivität
      // belegt keinen zusätzlichen Weg zum Einstieg oder ab dem Ausstieg.
      if (istVerkehr(punkt) !== istVerkehr(naechster)) continue
      const kontext = `${punkt.title} → ${naechster.title}`
      gruppe.zeilen.push(verbindung(reise, weg, kontext, original))
    }
    if (!gruppe.zeilen.length) gruppe.hinweis = tag.leer ? 'Noch keine Einträge.' : 'Keine weiteren Wege aus den Einträgen erkennbar.'
  }
  return gruppen
}
