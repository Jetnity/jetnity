// Welche Spielart des neutralen Motivs (`.jet-motiv`) eine Karte zeigt: nur Abwechslung, nie eine Aussage über den Ort.
// Gleicher Schlüssel, gleiche Spielart; deshalb wechselt das Bild einer Karte beim Neuladen nicht.

const ANZAHL = 4

export function motivVariante(schluessel: string): string {
  let summe = 0
  for (const zeichen of schluessel) summe = (summe * 31 + zeichen.codePointAt(0)!) >>> 0
  return String(summe % ANZAHL)
}
