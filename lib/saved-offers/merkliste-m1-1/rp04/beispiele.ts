// Nur für die lokale Vorschau. Identität und Prüfung bleiben vollständig bei M1A.
import {
  ausdruecklich, bookingFlugsucheZrhBkk, flugsucheZrhBkk, konkreteAktivitaet,
  konkreterMietwagen, konkretesHotel, omioRegister, omioZug, twelveGoBus, unterkunftssucheZuerich,
} from '../fixture'
import { listeAufnehmen, merkEintragPruefen, merklisteM1aZustand, type MerkEintrag } from '../vertrag'

export function beispiele(eingaben: readonly unknown[] = [
  bookingFlugsucheZrhBkk,
  konkretesHotel,
  omioZug,
  unterkunftssucheZuerich,
  { ...unterkunftssucheZuerich, waehrung: 'EUR', zimmer: 2, preisdarstellung: 'nightly' },
  twelveGoBus,
  { ...flugsucheZrhBkk, kabine: 'premium_economy' },
  konkreteAktivitaet,
  konkreterMietwagen,
].map(ausdruecklich)) {
  if (merklisteM1aZustand() !== 'PREPARED_DISABLED') throw new Error('Vorschau gesperrt')
  const kontext = { omioRegister }
  let liste: MerkEintrag[] = []
  for (const eingabe of eingaben) {
    const aufnahme = listeAufnehmen(liste, eingabe, kontext)
    if (!aufnahme.ok) throw new Error(aufnahme.grund)
    liste = aufnahme.liste
  }
  return liste.map(eintrag => {
    const pruefung = merkEintragPruefen(eintrag, kontext)
    if (!pruefung.ok) throw new Error(pruefung.grund)
    return pruefung
  })
}
