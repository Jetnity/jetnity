// Ideen von Jetnity für ein Reiseziel: Name, Thema und ein bis zwei eigene Sätze.
//
// Die Thailand-Ideen kommen unverändert aus dem Katalog von «Organisieren». Ziele hier gelten nur
// für Übersicht und Reiseplan: «Organisieren» und die Flughafen-Vorschläge kennen sie nicht.
//
// Zugeordnet wird über die gespeicherte Ortskennung, nie über den Namen. Jede Aussage hier ist an
// einer offiziellen Seite geprüft; Quelle und Prüfdatum stehen in docs/REISEIDEEN_QUELLEN.md und
// werden von reiseideen.test.ts gegen diese Texte gehalten. Keine Preise, Öffnungszeiten,
// Entfernungen, Bewertungen oder Koordinaten.

import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import type { Chronologie } from '@/lib/trips/n12-chronology-1/laeufe'
import { etappenZiel, type Ausflug } from '@/lib/trips/organisieren/katalog'
import type { Trip, TripItem, TripStage } from '@/types/trips'

export type Reiseidee = Pick<Ausflug, 'name' | 'thema' | 'text'>

const tokio: readonly Reiseidee[] = [
  {
    name: 'Senso-ji',
    thema: 'Kultur',
    text: 'Der älteste Tempel Tokios, im Stadtteil Asakusa. Vom Kaminarimon-Tor mit seiner riesigen roten Laterne führt die Ladenstrasse Nakamise auf ihn zu.',
  },
  {
    name: 'Meiji-Schrein',
    thema: 'Kultur',
    text: 'Der Schrein für Kaiser Meiji und Kaiserin Shoken liegt in einem Wald, den Freiwillige vor gut hundert Jahren angepflanzt haben.',
  },
  {
    name: 'Garten Hama-rikyu',
    thema: 'Wasser',
    text: 'Ein Garten aus der Edo-Zeit an der Bucht von Tokio. In seinem Teich steigt und fällt das Meerwasser mit den Gezeiten, mittendrin steht ein Teehaus.',
  },
  {
    name: 'Ueno-Park',
    thema: 'Kultur',
    text: 'Mehrere Museen, ein Teich mit Booten und der älteste Zoo Japans liegen hier in einem Park.',
  },
  {
    name: 'Spaziergang durch Yanaka',
    thema: 'Kultur',
    text: 'Schmale Gassen, alte Holzhäuser und die Ladenstrasse Yanaka Ginza: Hier ist ein Stück altes Tokio erhalten geblieben.',
  },
  {
    name: 'Wanderung auf den Takao',
    thema: 'Natur',
    text: 'Mehrere Wege führen auf den Berg westlich der Innenstadt. Der beliebteste kommt am Tempel Yakuo-in vorbei.',
  },
  {
    name: 'Garten Rikugien',
    thema: 'Natur',
    text: 'Ein Landschaftsgarten, der Szenen aus klassischen Gedichten nachbildet. Vom Hügel überblickst du die ganze Anlage.',
  },
  {
    name: 'Nezu-Schrein',
    thema: 'Kultur',
    text: 'Ein Weg unter vielen Torii führt zum Nebenschrein Otome Inari. Im Frühling blühen hier über hundert Sorten Azaleen.',
  },
  {
    name: 'Äusserer Markt von Tsukiji',
    thema: 'Kultur',
    text: 'Der Fischmarkt ist umgezogen, der äussere Markt ist geblieben. In seinen Gassen gibt es Zutaten, Küchenwerkzeug und frisches Sushi.',
  },
  {
    name: 'Kreuzung in Shibuya',
    thema: 'Kultur',
    text: 'Die berühmte Kreuzung vor dem Bahnhof Shibuya. Von oben, etwa aus einem der Cafés ringsum, lässt sie sich gut fotografieren.',
  },
]

const kyoto: readonly Reiseidee[] = [
  {
    name: 'Fushimi Inari-Taisha',
    thema: 'Kultur',
    text: 'Tausende orangerote Torii säumen den Weg auf den Berg Inari. Der Schrein ist der Hauptsitz aller Inari-Schreine Japans.',
  },
  {
    name: 'Burg Nijo',
    thema: 'Kultur',
    text: 'Im Ninomaru-Palast klingen die Dielen beim Gehen wie eine Nachtigall. Daneben liegt ein Teichgarten.',
  },
  {
    name: 'Philosophenweg',
    thema: 'Natur',
    text: 'Ein Spazierweg an einem Kanal am Fuss der östlichen Hügel, gesäumt von Kirschbäumen. Benannt ist er nach dem Philosophen Nishida Kitaro, der hier täglich ging.',
  },
  {
    name: 'Ginkaku-ji',
    thema: 'Kultur',
    text: 'Der «Silberne Pavillon» am nördlichen Ende des Philosophenwegs. Mit Silber überzogen war er nie.',
  },
  {
    name: 'Bambuswald von Arashiyama',
    thema: 'Natur',
    text: 'Ein kurzer Weg zwischen hohen Bambusstämmen im Westen der Stadt. Das Licht fällt gefiltert durch das Grün.',
  },
  {
    name: 'Togetsukyo-Brücke',
    thema: 'Wasser',
    text: 'Die Brücke über den Fluss am Fuss des Bergs Arashiyama. Ihr Name erzählt vom Mond, der sie zu überqueren schien.',
  },
  {
    name: 'Tenryu-ji',
    thema: 'Kultur',
    text: 'Ein Zen-Tempel, dessen Garten die Hügel von Arashiyama mit ins Bild nimmt. Durch das Seitentor geht es zum Bambuswald.',
  },
  {
    name: 'Nishiki-Markt',
    thema: 'Kultur',
    text: 'Eine schmale Ladenpassage mit mehr als hundert Händlern. Hier gibt es Eingelegtes, Süsses und Küchenwaren.',
  },
  {
    name: 'Von Kurama nach Kibune',
    thema: 'Natur',
    text: 'Ein Wanderweg verbindet den Tempel Kurama-dera mit dem Schrein Kifune-jinja. Unterwegs überziehen die Wurzeln der Zedern den Boden.',
  },
  {
    name: 'Nanzen-ji',
    thema: 'Kultur',
    text: 'Eine Zen-Tempelanlage mit einem mächtigen Eingangstor. Im Herbst färbt sich das Laub in ihren Gärten.',
  },
]

const IDEEN_JAPAN = new Map<string, readonly Reiseidee[]>([
  ['geonames:1850147', tokio],
  ['geonames:1857910', kyoto],
])

type Etappe = Pick<TripStage, 'name' | 'countryCode' | 'placeId'>

/** Alle Ideen für dieses Ziel. Leer heisst: Jetnity hat hier noch keine. */
export function reiseideen(etappe: Etappe | null | undefined): readonly Reiseidee[] {
  if (!etappe) return []
  const japan = IDEEN_JAPAN.get(etappe.placeId ?? '')
  if (japan) return !etappe.countryCode || etappe.countryCode === 'JP' ? japan : []
  return etappenZiel(etappe)?.aktivitaeten ?? []
}

const schluessel = (titel: string) => titel.trim().toLocaleLowerCase('de-CH')

/** Namen, die schon irgendwo in der Reise stehen, mit und ohne Tag. */
function geplanteTitel(reise: Pick<Trip, 'days'>, ohneTag: readonly TripItem[]): ReadonlySet<string> {
  return new Set([...reise.days.flatMap((tag) => tag.items), ...ohneTag].map((punkt) => schluessel(punkt.title)))
}

/** Was von den Ideen für dieses Ziel noch nicht in der Reise steht. */
export function offeneReiseideen(reise: Pick<Trip, 'days'>, ohneTag: readonly TripItem[], etappe: Etappe | null | undefined): Reiseidee[] {
  const geplant = geplanteTitel(reise, ohneTag)
  return reiseideen(etappe).filter((idee) => !geplant.has(schluessel(idee.name)))
}

export type IdeenZiel = {
  ort: string
  etappe: TripStage
  /** Alle Aufenthalte an diesem Ziel, in Reisefolge. */
  etappenIds: readonly string[]
  offen: readonly Reiseidee[]
}

/** Ein Eintrag je Ziel mit Ideen, auch wenn es mehrmals in der Reise steht; dazu die Ziele ohne Ideen. */
export function ideenZiele(reise: Pick<Trip, 'days' | 'stages'>, ohneTag: readonly TripItem[]): { ziele: IdeenZiel[]; ohne: string[] } {
  const gruppen = new Map<readonly Reiseidee[], IdeenZiel & { etappenIds: string[] }>()
  const ohne = new Set<string>()
  for (const etappe of [...reise.stages].sort((a, b) => a.position - b.position)) {
    const alle = reiseideen(etappe)
    const ort = gespeicherteEtappeAnzeigen(etappe)
    const bekannt = gruppen.get(alle)
    if (alle.length === 0) ohne.add(ort)
    else if (bekannt) bekannt.etappenIds.push(etappe.id)
    else gruppen.set(alle, { ort, etappe, etappenIds: [etappe.id], offen: offeneReiseideen(reise, ohneTag, etappe) })
  }
  return { ziele: [...gruppen.values()], ohne: [...ohne] }
}

/** Nur Tage dieses Ziels. Die Auswahl gilt auch bei einem späteren Aufenthalt. */
export function ideenTagId(chronologie: Chronologie, ziel: IdeenZiel, gewaehlt?: string): string | null {
  const tage = chronologie.laeufe.flatMap((lauf) =>
    lauf.stageId && ziel.etappenIds.includes(lauf.stageId) ? lauf.tage : [],
  )
  return tage.find((tag) => tag.id === gewaehlt)?.id ?? tage[0]?.id ?? null
}
