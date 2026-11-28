// Zustand der Fotoanzeige im Browser: welche Bilddateien nicht geladen werden konnten.
//
// Ein Foto und sein ⓘ gehören zusammen: Lädt eine Bilddatei nicht (Ausfall des Bild-Netzwerks, Netz, gesperrt), zeigt jede
// Stelle, die diese Datei verwendet, das neutrale Jetnity-Motiv, und das ⓘ verschwindet, weil es nichts mehr zu nennen
// gibt. Weil Bild und ⓘ an verschiedenen Stellen im Baum stehen können, liegt dieser Zustand an einer gemeinsamen Stelle
// und nicht in einem einzelnen Bauteil. Bewusst ohne `server-only` und ohne React: nur Speicher und Abonnenten.

const fehlgeschlagen = new Set<string>()
const abonnenten = new Set<() => void>()
const MAX_EINTRAEGE = 200

/** Merkt eine Bilddatei als nicht ladbar; alle Abonnenten (Bild und ⓘ) werden benachrichtigt. */
export function bildFehlgeschlagen(src: string): void {
  if (!src || fehlgeschlagen.has(src)) return
  if (fehlgeschlagen.size >= MAX_EINTRAEGE) fehlgeschlagen.delete(fehlgeschlagen.values().next().value!)
  fehlgeschlagen.add(src)
  for (const abonnent of [...abonnenten]) abonnent()
}

export function bildIstFehlgeschlagen(src: string | null): boolean {
  return src !== null && fehlgeschlagen.has(src)
}

export function bildZustandAbonnieren(abonnent: () => void): () => void {
  abonnenten.add(abonnent)
  return () => void abonnenten.delete(abonnent)
}

/** Nur für Tests. */
export function bildZustandZuruecksetzen(): void {
  fehlgeschlagen.clear()
  abonnenten.clear()
}
