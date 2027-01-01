import { autofahrtSchreibenPruefen } from '@/lib/trips/eigene-autofahrt'
import { ortsbindungPruefen } from '@/lib/trips/manuelle-reisedaten'
import { planpunktFormularSchema } from '@/lib/trips/schema'
import { manuellerInhaltSchema } from '@/lib/trips/trip-plan-integrated/manual'
import type { Trip } from '@/types/trips'

import { abschnitteLesen, type Auftrag } from './modell'

const eingabe = planpunktFormularSchema.pick({
  kind: true, title: true, note: true, startsOn: true, startsAt: true,
  endsOn: true, endsAt: true, reisedaten: true, clientRef: true,
}).strict()

/** Prüft den Rückweg von PlanpunktEditor.onAnlegen. Kein Schreibzugriff. */
export function entwurfPruefen(reise: Trip, auftrag: Auftrag, tagId: string, werte: unknown) {
  const treffer = abschnitteLesen(reise).flatMap(g => g.zeilen).filter(z => z.id === auftrag.abschnittId)
  const ziel = treffer.length === 1 ? treffer[0].auftrag : undefined
  if (!ziel || ziel.reiseId !== auftrag.reiseId || ziel.revision !== auftrag.revision ||
    ziel.datum !== auftrag.datum || ziel.vorgabe.tagId !== tagId || tagId !== auftrag.vorgabe.tagId ||
    ziel.vorgabe.von?.name !== auftrag.vorgabe.von?.name || ziel.vorgabe.nach?.name !== auftrag.vorgabe.nach?.name) {
    return { fehler: 'Der Abschnitt hat sich geändert. Öffne ihn erneut.' } as const
  }
  const parsed = eingabe.safeParse(werte)
  if (!parsed.success || parsed.data.kind !== 'transfer' || !parsed.data.reisedaten) {
    return { fehler: 'Für diesen Abschnitt kannst du eine Verbindung eintragen.' } as const
  }
  const { clientRef, ...inhalt } = parsed.data
  const pruefung = manuellerInhaltSchema.safeParse(inhalt)
  if (!pruefung.success) return { fehler: pruefung.error.issues[0].message } as const
  const daten = parsed.data.reisedaten
  if (!daten.originName || !daten.destinationName) return { fehler: 'Bitte gib Start und Ziel ein.' } as const
  if (inhalt.startsOn !== ziel.datum || (inhalt.endsAt && !inhalt.endsOn)) {
    return { fehler: 'Prüfe den Abfahrtstag und das Ankunftsdatum.' } as const
  }
  try {
    ortsbindungPruefen(daten)
    autofahrtSchreibenPruefen(daten.mobilityMode)
  } catch {
    return { fehler: 'Prüfe die Ortsangaben und das Verkehrsmittel.' } as const
  }
  return { entwurf: { auftrag: ziel, tagId, werte: { ...inhalt, kind: 'transfer', reisedaten: daten, clientRef } } } as const
}

export type Entwurf = NonNullable<ReturnType<typeof entwurfPruefen>['entwurf']>
