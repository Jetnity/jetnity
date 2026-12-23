import { offerInput, safeOfferUrl, type OfferInput, type SavedOffer } from './contract'

/**
 * Merkstand der Aktivitätskarten: ein gemeinsamer Stand für alle Karten einer Suche.
 *
 * Löschvertrag des Herzens: Entfernt wird nur ein Eintrag, dessen Entstehung durch dieses Herz in
 * dieser Ansicht nachgewiesen ist. Gleiche Adresse und fehlendes Datum beweisen das nicht: Ein von
 * Hand erfasster Link sieht genauso aus, und die eindeutige Kennung in der Datenbank kennt weder
 * Kategorie noch Herkunft. Alles nicht Nachgewiesene gilt als gemerkt, aber geschützt; entfernt wird
 * es in der Merkliste. Der Nachweis lebt nur im Speicher dieser Ansicht und wird nirgends abgelegt.
 */
type Antwort<T> = { ok: true; value: T } | { ok: false; message: string; anmeldung?: true }

export interface MerklisteAdapter {
  liste: () => Promise<Antwort<SavedOffer[]>>
  merken: (eingabe: OfferInput) => Promise<Antwort<SavedOffer>>
  entfernen: (id: string) => Promise<Antwort<null>>
}

export type HerzMeldung = { text: string; anmeldung: boolean }
type Eintrag = { id: string; eigen: boolean }
export type Merkstand = {
  laedt: boolean
  /** `null`: nicht bekannt. Das ist etwas anderes als eine leere Merkliste. */
  eintraege: Readonly<Record<string, Eintrag>> | null
  fehler: HerzMeldung | null
  laufend: ReadonlySet<string>
}
export type HerzStand = 'laedt' | 'unbekannt' | 'frei' | 'eigen' | 'geschuetzt'

export const MERKSTAND_ANFANG: Merkstand = { laedt: true, eintraege: null, fehler: null, laufend: new Set() }

const TEXT = {
  gemerkt: 'In deinem Konto gemerkt.',
  entfernt: 'Aus deiner Merkliste entfernt.',
  geschuetzt: 'Liegt bereits in deiner Merkliste und bleibt unverändert. Entfernen kannst du den Eintrag dort.',
  wiederBekannt: 'Der Merkstand ist wieder aktuell. Dieses Angebot ist gemerkt.',
  ungelesen: 'Der Merkstand konnte nicht geladen werden.',
  unbestaetigt: 'Speichern konnte nicht bestätigt werden. Bitte prüfe deine Merkliste und versuche es bei Bedarf erneut.',
  nochDa: 'Der Eintrag wurde nicht entfernt und ist weiterhin gemerkt. Bitte versuche es erneut.',
} as const
const meldung = (text: string, anmeldung = false): HerzMeldung => ({ text, anmeldung })

function ohneTermin(angebot: Pick<SavedOffer, 'starts_on' | 'ends_on' | 'starts_at' | 'ends_at'>) {
  return !angebot.starts_on && !angebot.ends_on && !angebot.starts_at && !angebot.ends_at
}

/**
 * Adresse → Eintrag, für alle Einträge, die ein erneutes Merken treffen würde: selbst erfasst, ohne
 * Termin, in jeder Kategorie. Mehrere gleichartige Einträge sind nicht eindeutig und damit geschützt.
 */
export function merkstandLesen(angebote: readonly SavedOffer[], eigene: ReadonlySet<string>): Record<string, Eintrag> {
  const eintraege: Record<string, Eintrag> = {}
  for (const angebot of angebote) {
    if (angebot.source !== 'manual' || !ohneTermin(angebot)) continue
    const url = safeOfferUrl(angebot.url)
    if (url) eintraege[url] = { id: angebot.id, eigen: !(url in eintraege) && eigene.has(angebot.id) }
  }
  return eintraege
}

/** Die Antwort auf `merken` kann auch ein älterer Eintrag sein; nur eine neue, inhaltsgleiche Zeile zählt als eigene. */
export function istNeuDurchHerz(vorher: readonly SavedOffer[], zeile: SavedOffer, eingabe: OfferInput): boolean {
  return !vorher.some(alt => alt.id === zeile.id)
    && zeile.source === 'manual' && ohneTermin(zeile) && !zeile.start_timezone && !zeile.end_timezone
    && zeile.category === eingabe.category && zeile.url === eingabe.url
    && zeile.title === eingabe.title && zeile.destination === eingabe.destination
}

export function herzStand(stand: Merkstand, url: string): HerzStand {
  if (stand.laedt) return 'laedt'
  if (!stand.eintraege) return 'unbekannt'
  const eintrag = stand.eintraege[url]
  return !eintrag ? 'frei' : eintrag.eigen ? 'eigen' : 'geschuetzt'
}

export function aktivitaetMerkliste(adapter: MerklisteAdapter) {
  let stand = MERKSTAND_ANFANG
  let letzteLesung = 0
  let bestaetigt = 0
  const eigene = new Set<string>()
  const zuhoerer = new Set<() => void>()
  const setzen = (teil: Partial<Merkstand>) => {
    stand = { ...stand, ...teil }
    for (const melden of zuhoerer) melden()
  }

  /**
   * Nur die jüngste Lesung gilt. Hat sich seit ihrem Beginn eine Änderung bestätigt, kennt sie diese
   * womöglich nicht und wird wiederholt statt angewendet.
   */
  const lesen = async (): Promise<Antwort<SavedOffer[]>> => {
    const lauf = ++letzteLesung
    const version = bestaetigt
    let antwort: Antwort<SavedOffer[]>
    try { antwort = await adapter.liste() }
    catch { antwort = { ok: false, message: TEXT.ungelesen } }
    if (lauf !== letzteLesung) return antwort
    if (version !== bestaetigt) return lesen()
    setzen(antwort.ok
      ? { laedt: false, eintraege: merkstandLesen(antwort.value, eigene), fehler: null }
      : { laedt: false, eintraege: null, fehler: meldung(antwort.message, Boolean(antwort.anmeldung)) })
    return antwort
  }

  const bestaetigen = (url: string, eintrag: Eintrag | null) => {
    bestaetigt += 1
    if (!stand.eintraege) return void lesen()
    const eintraege = { ...stand.eintraege }
    if (eintrag) eintraege[url] = eintrag
    else delete eintraege[url]
    setzen({ eintraege, fehler: null })
  }

  const entfernen = async (url: string, id: string): Promise<HerzMeldung> => {
    let absage: string | null = null
    try {
      const antwort = await adapter.entfernen(id)
      if (antwort.ok) {
        eigene.delete(id)
        bestaetigen(url, null)
        return meldung(TEXT.entfernt)
      }
      absage = antwort.message
    } catch { /* Unbestätigt: Was gilt, sagt nur eine neue Lesung. */ }
    const nachher = await lesen()
    if (!nachher.ok) return meldung(nachher.anmeldung ? nachher.message : absage ?? TEXT.unbestaetigt, Boolean(nachher.anmeldung))
    if (!nachher.value.some(zeile => zeile.id === id)) return meldung(TEXT.entfernt)
    return meldung(absage ?? TEXT.nochDa)
  }

  const merken = async (eingabe: OfferInput, vorher: readonly SavedOffer[]): Promise<HerzMeldung> => {
    let absage: string | null = null
    try {
      const antwort = await adapter.merken(eingabe)
      if (antwort.ok) {
        const eigen = istNeuDurchHerz(vorher, antwort.value, eingabe)
        if (eigen) eigene.add(antwort.value.id)
        bestaetigen(eingabe.url, { id: antwort.value.id, eigen })
        return meldung(eigen ? TEXT.gemerkt : TEXT.geschuetzt)
      }
      absage = antwort.message
    } catch { /* Unbestätigt: Was gilt, sagt nur eine neue Lesung. */ }
    const nachher = await lesen()
    if (!nachher.ok) return meldung(nachher.anmeldung ? nachher.message : absage ?? TEXT.unbestaetigt, Boolean(nachher.anmeldung))
    // Der Eintrag ist da, aber ohne Antwort nicht als eigener belegt; `merkstandLesen` führt ihn als geschützt.
    if (merkstandLesen(nachher.value, eigene)[eingabe.url]) return meldung(TEXT.gemerkt)
    return meldung(absage ?? TEXT.unbestaetigt)
  }

  return {
    lesen,
    stand: () => stand,
    abonnieren: (melden: () => void) => {
      zuhoerer.add(melden)
      return () => { zuhoerer.delete(melden) }
    },
    /** `null`: Für diese Adresse läuft bereits eine Aktion, gleich auf welcher Karte. */
    umschalten: async (angebot: { url: string; titel: string; ziel: string | null }): Promise<HerzMeldung | null> => {
      const geprueft = offerInput.safeParse({
        category: 'activity', title: angebot.titel.trim().slice(0, 200), url: angebot.url, destination: angebot.ziel,
        starts_on: null, ends_on: null, starts_at: null, ends_at: null, start_timezone: null, end_timezone: null,
      })
      if (!geprueft.success) return meldung(geprueft.error.issues[0]?.message ?? TEXT.unbestaetigt)
      const { url } = geprueft.data
      if (stand.laedt || stand.laufend.has(url)) return null
      // Gast: Die Antwort steht fest, bis die Seite nach der Anmeldung neu liest.
      if (stand.fehler?.anmeldung) return stand.fehler
      setzen({ laufend: new Set([...stand.laufend, url]) })
      try {
        const bekannt = stand.eintraege?.[url]
        if (bekannt?.eigen) return await entfernen(url, bekannt.id)
        if (bekannt) return meldung(TEXT.geschuetzt)
        const vorher = await lesen()
        if (!vorher.ok) return meldung(vorher.message, Boolean(vorher.anmeldung))
        const inzwischen = merkstandLesen(vorher.value, eigene)[url]
        if (inzwischen) return meldung(inzwischen.eigen ? TEXT.wiederBekannt : TEXT.geschuetzt)
        return await merken(geprueft.data, vorher.value)
      } finally {
        const laufend = new Set(stand.laufend)
        laufend.delete(url)
        setzen({ laufend })
      }
    },
  }
}
