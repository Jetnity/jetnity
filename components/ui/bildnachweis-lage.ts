export type FeldRichtung = 'oben' | 'unten'

export type FeldMasse = {
  /** Oberkante und Unterkante der Hülle des ⓘ im Fenster (px). */
  huelleOben: number
  huelleUnten: number
  feldHoehe: number
  fensterHoehe: number
}

const RAND = 8
const ABSTAND = 2

/**
 * Auf welcher Seite des ⓘ das Feld mit der Nennung aufgeht. Der Wunsch (`unten` oder `oben`) gilt, solange das Feld im
 * Fenster Platz hat; fehlt dort der Platz und gibt es ihn auf der Gegenseite, wechselt das Feld die Seite. Hat keine
 * Seite genug Platz, bleibt es beim Wunsch (die Seite lässt sich dann scrollen).
 */
export function feldRichtungWaehlen(wunsch: FeldRichtung, masse: FeldMasse): FeldRichtung {
  const benoetigt = masse.feldHoehe + ABSTAND
  const passtUnten = masse.fensterHoehe - masse.huelleUnten - RAND >= benoetigt
  const passtOben = masse.huelleOben - RAND >= benoetigt
  if (wunsch === 'unten') return passtUnten || !passtOben ? 'unten' : 'oben'
  return passtOben || !passtUnten ? 'oben' : 'unten'
}
