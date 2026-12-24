import { offerInput, safeOfferUrl, type OfferInput, type SavedOffer } from './contract'

/**
 * Merkstand der Aktivitätskarten: ein gemeinsamer Stand für alle Karten einer Suche.
 *
 * Das Herz merkt nur und entfernt nie. `saveManualOffer` liefert für einen neuen und für einen schon
 * vorhandenen Eintrag dieselbe Antwort; auch Lesungen davor und danach beweisen nicht, wer ihn
 * angelegt hat, weil ein zweites Fenster dazwischen schreiben kann. Der Adapter kennt deshalb keine
 * Löschaktion. Entfernt wird unter `/account/merkliste`.
 */
type Antwort<T> = { ok: true; value: T } | { ok: false; message: string; anmeldung?: true }

export interface MerklisteAdapter {
  liste: () => Promise<Antwort<SavedOffer[]>>
  merken: (eingabe: OfferInput) => Promise<Antwort<SavedOffer>>
}

export type HerzMeldung = { text: string; anmeldung: boolean }
export type Merkstand = {
  laedt: boolean
  /** Gemerkte Adressen. `null`: nicht bekannt. Das ist etwas anderes als eine leere Merkliste. */
  gemerkt: ReadonlySet<string> | null
  fehler: HerzMeldung | null
  laufend: ReadonlySet<string>
}
export type HerzStand = 'laedt' | 'unbekannt' | 'frei' | 'gemerkt'

export const MERKSTAND_ANFANG: Merkstand = { laedt: true, gemerkt: null, fehler: null, laufend: new Set() }

const TEXT = {
  gemerkt: 'In deinem Konto gemerkt.',
  vorhanden: 'Liegt bereits in deiner Merkliste und bleibt unverändert. Entfernen kannst du den Eintrag dort.',
  ungelesen: 'Der Merkstand konnte nicht geladen werden.',
  unbestaetigt: 'Speichern konnte nicht bestätigt werden. Bitte prüfe deine Merkliste und versuche es bei Bedarf erneut.',
} as const
const meldung = (text: string, anmeldung = false): HerzMeldung => ({ text, anmeldung })

function ohneTermin(angebot: Pick<SavedOffer, 'starts_on' | 'ends_on' | 'starts_at' | 'ends_at'>) {
  return !angebot.starts_on && !angebot.ends_on && !angebot.starts_at && !angebot.ends_at
}

/** Adressen aller Einträge, die ein erneutes Merken treffen würde: selbst erfasst, ohne Termin, in jeder Kategorie. */
export function merkstandLesen(angebote: readonly SavedOffer[]): ReadonlySet<string> {
  const gemerkt = new Set<string>()
  for (const angebot of angebote) {
    const url = angebot.source === 'manual' && ohneTermin(angebot) ? safeOfferUrl(angebot.url) : null
    if (url) gemerkt.add(url)
  }
  return gemerkt
}

export function herzStand(stand: Merkstand, url: string): HerzStand {
  if (stand.laedt) return 'laedt'
  if (!stand.gemerkt) return 'unbekannt'
  return stand.gemerkt.has(url) ? 'gemerkt' : 'frei'
}

export function aktivitaetMerkliste(adapter: MerklisteAdapter) {
  let stand = MERKSTAND_ANFANG
  let letzteLesung = 0
  let bestaetigt = 0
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
      ? { laedt: false, gemerkt: merkstandLesen(antwort.value), fehler: null }
      : { laedt: false, gemerkt: null, fehler: meldung(antwort.message, Boolean(antwort.anmeldung)) })
    return antwort
  }

  const bestaetigen = (url: string) => {
    bestaetigt += 1
    if (!stand.gemerkt) return void lesen()
    setzen({ gemerkt: new Set([...stand.gemerkt, url]), fehler: null })
  }

  const speichern = async (eingabe: OfferInput): Promise<HerzMeldung> => {
    let absage: string | null = null
    try {
      const antwort = await adapter.merken(eingabe)
      if (antwort.ok) {
        bestaetigen(eingabe.url)
        return meldung(TEXT.gemerkt)
      }
      absage = antwort.message
    } catch { /* Unbestätigt: Was gilt, sagt nur eine neue Lesung. */ }
    const nachher = await lesen()
    if (!nachher.ok) return meldung(nachher.anmeldung ? nachher.message : absage ?? TEXT.unbestaetigt, Boolean(nachher.anmeldung))
    if (merkstandLesen(nachher.value).has(eingabe.url)) return meldung(TEXT.gemerkt)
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
    merken: async (angebot: { url: string; titel: string; ziel: string | null }): Promise<HerzMeldung | null> => {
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
        if (stand.gemerkt?.has(url)) return meldung(TEXT.vorhanden)
        const vorher = await lesen()
        if (!vorher.ok) return meldung(vorher.message, Boolean(vorher.anmeldung))
        if (merkstandLesen(vorher.value).has(url)) return meldung(TEXT.vorhanden)
        return await speichern(geprueft.data)
      } finally {
        const laufend = new Set(stand.laufend)
        laufend.delete(url)
        setzen({ laufend })
      }
    },
  }
}
