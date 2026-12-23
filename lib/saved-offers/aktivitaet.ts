import { safeOfferUrl, type SavedOffer } from './contract'

/**
 * Welche Aktivitätslinks das Herz als gemerkt zeigt: Adresse → Eintrag.
 * Nur Einträge ohne Datum und Zeit, wie das Herz sie selbst anlegt. Ein von Hand erfasster Eintrag
 * mit Termin ist eine eigene Angabe der Person; ein Klick auf das Herz darf ihn nicht löschen.
 */
export function gemerkteAktivitaeten(
  angebote: readonly Pick<SavedOffer, 'id' | 'source' | 'category' | 'url' | 'starts_on' | 'ends_on' | 'starts_at' | 'ends_at'>[],
): Record<string, string> {
  const ids: Record<string, string> = {}
  for (const angebot of angebote) {
    if (angebot.source !== 'manual' || angebot.category !== 'activity') continue
    if (angebot.starts_on || angebot.ends_on || angebot.starts_at || angebot.ends_at) continue
    const url = safeOfferUrl(angebot.url)
    if (url) ids[url] = angebot.id
  }
  return ids
}
